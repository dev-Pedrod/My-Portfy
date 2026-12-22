package com.myportfy.portfolio.application;

import com.myportfy.account.domain.User;
import com.myportfy.account.infrastructure.UserRepository;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.platform.infrastructure.cache.DistributedCache;
import com.myportfy.portfolio.api.response.PortfolioResponse;
import com.myportfy.portfolio.infrastructure.PortfolioQueryRepository;
import com.myportfy.shared.domain.ObjectNotFoundException;
import com.myportfy.social.infrastructure.FollowRepository;
import java.time.Duration;
import java.util.Locale;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Leitura pública do portfólio (/{username}): cache compartilhado
 * sem dado social, mescla de contadores/follow do visitante e
 * cache negativo curto para username inexistente. O salvamento do
 * dono fica no TemplateService.
 */
@Component
public class PublicPortfolioReader {

    private final DistributedCache cache;
    private final PortfolioQueryRepository queries;
    private final FollowRepository follows;
    private final UserRepository userRepository;
    private final PortfolioTemplates templates;
    private final PortfolioTemplateMapper templateMapper;
    private final CurrentUserProvider currentUser;

    public PublicPortfolioReader(
            DistributedCache cache,
            PortfolioQueryRepository queries,
            FollowRepository follows,
            UserRepository userRepository,
            PortfolioTemplates templates,
            PortfolioTemplateMapper templateMapper,
            CurrentUserProvider currentUser) {
        this.cache = cache;
        this.queries = queries;
        this.follows = follows;
        this.userRepository = userRepository;
        this.templates = templates;
        this.templateMapper = templateMapper;
        this.currentUser = currentUser;
    }

    static String publicKey(String username) {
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
}
