package com.myportfy.portfolio.application;

import static java.time.LocalDateTime.now;

import com.myportfy.account.application.UserService;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.media.application.ImageCleanupService;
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
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Slf4j
public class TemplateService {

    private final TemplateRepository templateRepository;
    private final UserService userService;
    private final CurrentUserProvider currentUser;
    private final DistributedCache cache;
    private final ImageCleanupService imageCleanup;
    private final PortfolioQueryRepository queries;
    private final ContentQuotaProperties quotas;
    private final PortfolioContentApplier contentApplier;
    private final PortfolioTemplateMapper templateMapper;
    private final PortfolioTemplates templates;
    private final PublicPortfolioReader publicReader;

    public TemplateService(
            TemplateRepository templateRepository,
            UserService userService,
            CurrentUserProvider currentUser,
            DistributedCache cache,
            ImageCleanupService imageCleanup,
            PortfolioQueryRepository queries,
            ContentQuotaProperties quotas,
            PortfolioContentApplier contentApplier,
            PortfolioTemplateMapper templateMapper,
            PortfolioTemplates templates,
            PublicPortfolioReader publicReader) {
        this.contentApplier = contentApplier;
        this.templateMapper = templateMapper;
        this.templates = templates;
        this.queries = queries;
        this.quotas = quotas;
        this.imageCleanup = imageCleanup;
        this.cache = cache;
        this.currentUser = currentUser;
        this.templateRepository = templateRepository;
        this.userService = userService;
        this.publicReader = publicReader;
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
        cache.evict(PublicPortfolioReader.publicKey(saved.getUsername()), PublicPortfolioReader.publicKey(saved.getUsername()) + ":missing");
        return saved;
    }

    @Transactional
    public PortfolioResponse getByUsername(String username) {
        return publicReader.getByUsername(username);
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
