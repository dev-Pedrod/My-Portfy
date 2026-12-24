package com.myportfy.portfolio.application;

import com.myportfy.account.domain.User;
import com.myportfy.account.infrastructure.UserRepository;
import com.myportfy.platform.infrastructure.cache.DistributedCache;
import com.myportfy.portfolio.api.response.PortfolioResponse;
import com.myportfy.portfolio.infrastructure.PortfolioQueryRepository;
import com.myportfy.shared.domain.ObjectNotFoundException;
import java.time.Duration;
import java.util.Locale;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Leitura pública do portfólio (/{username}): cache compartilhado
 * do payload (que não carrega contadores sociais nem estado de
 * quem olha — eles vivem na resposta do perfil) e cache negativo
 * curto para username inexistente. O salvamento do dono fica no
 * TemplateService.
 */
@Component
public class PublicPortfolioReader {

    private final DistributedCache cache;
    private final PortfolioQueryRepository queries;
    private final UserRepository userRepository;
    private final PortfolioTemplates templates;
    private final PortfolioTemplateMapper templateMapper;

    public PublicPortfolioReader(
            DistributedCache cache,
            PortfolioQueryRepository queries,
            UserRepository userRepository,
            PortfolioTemplates templates,
            PortfolioTemplateMapper templateMapper) {
        this.cache = cache;
        this.queries = queries;
        this.userRepository = userRepository;
        this.templates = templates;
        this.templateMapper = templateMapper;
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
            return cached;
        }
        if (cache.get(key + ":missing", MissingPortfolio.class).isPresent()) {
            throw new ObjectNotFoundException("Portfólio não encontrado.");
        }
        try {
            PortfolioResponse loaded = loadByUsername(canonical);
            cache.put(key, loaded, Duration.ofMinutes(10));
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
        PortfolioQueryRepository.Result result = queries.byUsername(username);
        if (!result.userExists()) {
            throw new ObjectNotFoundException("Portfólio não encontrado.");
        }
        if (result.response() != null) {
            return result.response();
        }
        User owner = userRepository.findByUsernameIgnoreCase(username);
        return templateMapper.toResponse(templates.loadForRead(owner));
    }
}
