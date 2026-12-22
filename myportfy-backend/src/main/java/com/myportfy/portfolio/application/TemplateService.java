package com.myportfy.portfolio.application;

import static java.time.LocalDateTime.now;

import com.myportfy.account.application.UserService;
import com.myportfy.account.domain.User;
import com.myportfy.account.infrastructure.UserRepository;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.media.application.ImageCleanupService;
import com.myportfy.media.application.ImageStorageService;
import com.myportfy.platform.infrastructure.cache.DistributedCache;
import com.myportfy.platform.infrastructure.config.ContentQuotaProperties;
import com.myportfy.portfolio.api.request.NavbarRequest;
import com.myportfy.portfolio.api.response.PortfolioPayloadMapper;
import com.myportfy.portfolio.api.response.PortfolioResponse;
import com.myportfy.portfolio.domain.PortfolioItem;
import com.myportfy.portfolio.domain.PortfolioSection;
import com.myportfy.portfolio.domain.Template;
import com.myportfy.portfolio.infrastructure.PortfolioQueryRepository;
import com.myportfy.portfolio.infrastructure.TemplateRepository;
import com.myportfy.shared.domain.AuthorizationException;
import com.myportfy.shared.domain.ContentQuotaExceededException;
import com.myportfy.shared.domain.ObjectNotFoundException;
import com.myportfy.social.infrastructure.FollowRepository;
import java.time.Duration;
import java.util.Locale;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Slf4j
public class TemplateService {

    private final TemplateRepository templateRepository;
    private final UserService userService;
    private final UserRepository userRepository;

    private final CurrentUserProvider currentUser;
    private final DistributedCache cache;
    private final ImageStorageService imageStorageService;
    private final ImageCleanupService imageCleanup;
    private final PostRepository postRepository;
    private final PortfolioQueryRepository queries;
    private final ContentQuotaProperties quotas;
    private final FollowRepository follows;
    private final PortfolioContentApplier contentApplier;
    private final PortfolioTemplateMapper templateMapper;
    private final PortfolioTemplates templates;

    public TemplateService(
            TemplateRepository templateRepository,
            UserService userService,
            UserRepository userRepository,
            CurrentUserProvider currentUser,
            DistributedCache cache,
            ImageStorageService imageStorageService,
            ImageCleanupService imageCleanup,
            PostRepository postRepository,
            PortfolioQueryRepository queries,
            ContentQuotaProperties quotas,
            FollowRepository follows,
            PortfolioContentApplier contentApplier,
            PortfolioTemplateMapper templateMapper,
            PortfolioTemplates templates) {
        this.follows = follows;
        this.contentApplier = contentApplier;
        this.templateMapper = templateMapper;
        this.templates = templates;
        this.queries = queries;
        this.quotas = quotas;
        this.postRepository = postRepository;
        this.imageStorageService = imageStorageService;
        this.imageCleanup = imageCleanup;
        this.cache = cache;
        this.currentUser = currentUser;
        this.templateRepository = templateRepository;
        this.userService = userService;
        this.userRepository = userRepository;
    }

    @Transactional
    public void saveNavbar(NavbarRequest navbar) {
        Template template = templates.getOrCreateTemplate(currentUser());
        template.setNavbar(PortfolioPayloadMapper.toNavbar(navbar));
        template.setUpdatedAt(now());
        templateRepository.save(template);
    }

    @Transactional
    public PortfolioResponse getOrCreateMine() {
        if (currentUser.principal() == null) {
            throw new AuthorizationException("Usuário não autenticado.");
        }
        // Editor em 2 queries de projecao, sem reler o usuario da
        // sessao: o principal ja traz o id. So cai para a entidade
        // quando o portfolio ainda precisa ser criado/completado.
        PortfolioResponse projected = queries.byOwnerId(currentUser.id()).response();
        if (projected != null) {
            return projected;
        }
        return templateMapper.toResponse(templates.loadForRead(currentUser()));
    }

    @Transactional
    public PortfolioResponse saveMine(PortfolioResponse portfolio) {
        // O dono vem sempre da sessão: o corpo da requisição nunca escolhe
        // de quem é o portfólio, então um usuário não altera o de outro.
        long chars = PortfolioSize.portfolioChars(portfolio);
        if (chars > quotas.portfolioMaxChars())
            throw new ContentQuotaExceededException("Portfólio excede o tamanho máximo permitido.");
        Template template = templates.getOrCreateTemplate(currentUser());
        java.util.Set<String> previousImages = portfolioImageUrls(template);
        contentApplier.applyContent(template, portfolio);
        template.setUpdatedAt(now());
        PortfolioResponse saved = templateMapper.toResponse(templateRepository.saveAndFlush(template));
        // Foto/logo/imagem de item que saiu do portfólio sai do
        // provedor depois do commit, se ninguém mais referenciar.
        previousImages.removeAll(portfolioImageUrls(template));
        imageCleanup.deleteIfUnreferenced(previousImages);
        cache.evict(publicKey(saved.getUsername()), publicKey(saved.getUsername()) + ":missing");
        return saved;
    }

    private static String publicKey(String username) {
        return "portfolio:public:" + username.toLowerCase();
    }

    private record MissingPortfolio(boolean missing) {}

    @Transactional
    public PortfolioResponse getByUsername(String username) {
        String canonical = username == null ? "" : username.trim().toLowerCase(Locale.ROOT);
        // Slug fora do formato nem toca cache/banco: chave livre poluiria
        // o Redis e acordaria o Neon à toa (proteção de cota).
        if (!canonical.matches("[a-z0-9][a-z0-9._-]{0,63}")) {
            throw new ObjectNotFoundException("Portfólio não encontrado.");
        }
        String key = publicKey(canonical);
        PortfolioResponse cached = cache.get(key, PortfolioResponse.class).orElse(null);
        if (cached != null) {
            // Contadores/followedByMe nunca vêm do cache compartilhado:
            // 1 query indexada mescla o estado atual de quem olha.
            mergeFollowStats(cached, canonical);
            return cached;
        }
        if (cache.get(key + ":missing", MissingPortfolio.class).isPresent()) {
            throw new ObjectNotFoundException("Portfólio não encontrado.");
        }
        try {
            PortfolioResponse loaded = loadByUsername(canonical);
            if (loaded.getFollowerCount() == null) {
                // Caminho de entidade (template recém-criado): a
                // projeção não rodou, então mescla as estatísticas.
                mergeFollowStats(loaded, canonical);
            }
            // Só a cópia sem dado social/pessoal vai ao cache.
            Long followerCount = loaded.getFollowerCount();
            Long followingCount = loaded.getFollowingCount();
            Boolean followedByMe = loaded.getFollowedByMe();
            Boolean mutedByMe = loaded.getMutedByMe();
            Boolean blockedByMe = loaded.getBlockedByMe();
            loaded.setFollowerCount(null);
            loaded.setFollowingCount(null);
            loaded.setFollowedByMe(null);
            loaded.setMutedByMe(null);
            loaded.setBlockedByMe(null);
            cache.put(key, loaded, Duration.ofMinutes(10));
            loaded.setFollowerCount(followerCount);
            loaded.setFollowingCount(followingCount);
            loaded.setFollowedByMe(followedByMe);
            loaded.setMutedByMe(mutedByMe);
            loaded.setBlockedByMe(blockedByMe);
            return loaded;
        } catch (ObjectNotFoundException e) {
            cache.put(key + ":missing", new MissingPortfolio(true), Duration.ofSeconds(60));
            throw e;
        }
    }

    private PortfolioResponse loadByUsername(String username) {
        // Publico em 2 queries de projecao. Usuario existente sempre
        // tem portfolio publico: quem nunca abriu o editor recebe o
        // padrao (criado nesta primeira leitura, caminho de entidade).
        // 404 apenas para username inexistente.
        long viewerId = currentUser.id() == null ? -1L : currentUser.id();
        PortfolioQueryRepository.Result result = queries.byUsername(username, viewerId);
        if (!result.userExists()) {
            throw new ObjectNotFoundException("Portfólio não encontrado.");
        }
        if (result.response() != null) {
            return result.response();
        }
        User owner = userRepository.findByUsernameIgnoreCase(username);
        return templateMapper.toResponse(templates.loadForRead(owner));
    }

    private void mergeFollowStats(PortfolioResponse dto, String username) {
        long viewerId = currentUser.id() == null ? -1L : currentUser.id();
        follows.stats(username, viewerId).ifPresent(stats -> {
            dto.setFollowerCount(stats.followerCount());
            dto.setFollowingCount(stats.followingCount());
            dto.setFollowedByMe(stats.followedByMe());
            dto.setMutedByMe(stats.mutedByMe());
            dto.setBlockedByMe(stats.blockedByMe());
        });
    }

    private User currentUser() {
        if (currentUser.principal() == null) {
            throw new AuthorizationException("Usuário não autenticado.");
        }
        return userService.findById(currentUser.id());
    }

    private java.util.Set<String> portfolioImageUrls(Template template) {
        java.util.Set<String> urls = new java.util.HashSet<>();
        if (template.getPhotoUrl() != null) urls.add(template.getPhotoUrl());
        if (template.getLogoImageUrl() != null) urls.add(template.getLogoImageUrl());
        for (PortfolioSection section : template.getSections()) {
            for (PortfolioItem item : section.getItems()) {
                if (item.getImageUrl() != null) urls.add(item.getImageUrl());
            }
        }
        return urls;
    }
}
