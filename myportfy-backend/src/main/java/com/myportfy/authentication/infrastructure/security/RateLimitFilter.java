package com.myportfy.authentication.infrastructure.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.myportfy.authentication.application.UserPrincipal;
import com.myportfy.platform.application.ratelimit.ClientIpResolver;
import com.myportfy.platform.application.ratelimit.RateLimitProperties;
import com.myportfy.platform.application.ratelimit.RateLimiter;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Rate limit geral, depois da autenticação JWT (para enxergar a conta)
 * e antes dos controllers:
 *
 * <ul>
 *   <li>por IP: cadastro e reset de senha (avaliados antes dos
 *       limites genéricos, com ou sem autenticação), leitura anônima
 *       e escrita anônima (que tomaria 401, mas não precisa
 *       martelar);</li>
 *   <li>pós-auth por conta: escrita em geral e, mais apertados,
 *       criação de conteúdo (post, comentário, favorito) e upload de
 *       imagem (comentário, post, foto do portfólio/perfil e logo),
 *       que consome banda e storage a cada requisição; leitura
 *       endereçada por id numérico, contra enumeração sequencial
 *       da base por uma conta qualquer; e leitura de lista
 *       paginável, contra a varredura página a página (#596).</li>
 * </ul>
 *
 * Login tem limite próprio no {@link JWTAuthenticationFilter} (chave
 * e-mail+IP, antes do hash) e refresh/forgot têm os deles
 * nos controllers; aqui eles são pulados para não duplicar teto.
 * Excedente: 429 {@code TOO_MANY_REQUESTS} + {@code Retry-After}, no
 * mesmo corpo de erro do restante da API.
 */
public class RateLimitFilter extends OncePerRequestFilter {

    private static final Set<String> SKIPPED_PATHS = Set.of(
            "/health", "/login", "/auth/refresh-token", "/auth/forgot-password", "/auth/reactivate", "/auth/logout");
    // Segmento de publicId (UUID) das rotas de conteúdo: os padrões
    // de bucket foram escritos para id sequencial e as rotas migraram
    // para publicId — com \d+ nada casava e tudo caía no bucket
    // genérico de escrita (#753).
    private static final String PUBLIC_ID =
            "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";

    // Segmento de post/comentário nos buckets de escrita: publicId
    // (UUID) nas rotas vigentes e id sequencial nas tentativas que o
    // controller responde 404 — o bucket é consumido no filtro, antes
    // do controller, e martelar id numérico também conta (#753).
    private static final String POST_SEGMENT = "(?:\\d+|" + PUBLIC_ID + ")";

    private static final Pattern CONTENT_CREATE =
            Pattern.compile("^(/posts(/" + POST_SEGMENT + "/(comments|favorite))?|/reports)$");
    // Qualquer segmento de caminho só de dígitos é um id endereçável:
    // /users/42, /posts/7/comments/9/replies, /moderation/cases/3/log.
    // Só sequencial de propósito: o bucket é anti-enumeração, e
    // publicId (UUID) não é enumerável — leitura de detalhe por
    // publicId é barata/cacheada e segue sem teto (#753).
    private static final Pattern ID_SEGMENT = Pattern.compile(".*/\\d+(/.*)?$");
    // Leituras de lista autenticadas e pagináveis (#596): feed,
    // comentários/respostas/quem reagiu, posts e atividade do
    // perfil, seguidores/seguindo e busca.
    private static final Pattern READ_LIST =
            Pattern.compile("^(/posts|/posts/[^/]+/(comments(/[^/]+/replies)?|reactions)|/search"
                    + "|/users/[^/]+/(posts|activity|followers|following))$");
    // Seguir gera notificação; bloquear/silenciar é escrita social
    // sensível: mesmo bucket apertado por conta da criação de
    // conteúdo, não só o genérico de escrita.
    private static final Pattern FOLLOW = Pattern.compile("^/users/[^/]+/(mute|block)$");
    // Todas as rotas que sobem bytes de imagem para o storage, num
    // bucket só por conta: trocar de rota não multiplica a cota. A
    // galeria (/posts/{publicId}/images) entrou no padrão na #753 —
    // antes nem constava. A rota legada /posts/upload-image/{id} saiu
    // do padrão e foi removida na #755.
    private static final Pattern IMAGE_UPLOAD =
            Pattern.compile("^(/posts/" + POST_SEGMENT + "/(comments/upload-image|images)"
                    + "|/templates/me/(photo|logo)"
                    + "|/users/picture)$");
    // Beacon de visualização do portfólio público (#879): POST
    // público de autenticação opcional, um disparo por exibição.
    private static final Pattern PORTFOLIO_VIEW = Pattern.compile("^/templates/[^/]+/views$");

    private final RateLimiter rateLimiter;
    private final ClientIpResolver clientIp;
    private final RateLimitProperties properties;
    private final MeterRegistry meters;

    public RateLimitFilter(
            RateLimiter rateLimiter, ClientIpResolver clientIp, RateLimitProperties properties, MeterRegistry meters) {
        this.rateLimiter = rateLimiter;
        this.clientIp = clientIp;
        this.properties = properties;
        this.meters = meters;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String method = request.getMethod();
        String path = request.getRequestURI();
        if ("OPTIONS".equals(method) || SKIPPED_PATHS.contains(path) || path.startsWith("/actuator/")) {
            chain.doFilter(request, response);
            return;
        }

        Long accountId = authenticatedAccountId();
        boolean write =
                switch (method) {
                    case "POST", "PUT", "PATCH", "DELETE" -> true;
                    default -> false;
                };

        RateLimiter.Decision decision;
        String scope;
        // Rotas sensíveis primeiro, com chave por IP, exista ou não
        // autenticação: um JWT válido qualquer (ou inválido/expirado,
        // que nem autentica) não pode trocar o teto estrito de
        // cadastro/reset pelo genérico de escrita autenticada.
        if ("POST".equals(method) && "/users".equals(path)) {
            scope = "signup";
            decision = rateLimiter.tryAcquire(
                    "signup:ip:" + clientIp.resolve(request), properties.signupPerIpPerHour(), Duration.ofHours(1));
        } else if ("PUT".equals(method) && "/users/reset-password".equals(path)) {
            scope = "password-reset";
            decision = rateLimiter.tryAcquire(
                    "password-reset:ip:" + clientIp.resolve(request),
                    properties.passwordResetPerIpPerHour(),
                    Duration.ofHours(1));
        } else if ("POST".equals(method) && PORTFOLIO_VIEW.matcher(path).matches()) {
            // Beacon de visualização (#879): teto próprio por IP,
            // exista ou não autenticação — o visitante anônimo não
            // tem conta e a sessão válida não pode trocar o teto
            // pelo genérico de escrita. Antes dos buckets de escrita.
            scope = "portfolio-view";
            decision = rateLimiter.tryAcquire(
                    "portfolio-view:ip:" + clientIp.resolve(request),
                    properties.portfolioViewPerIpPerMinute(),
                    Duration.ofMinutes(1));
        } else if ("GET".equals(method) && "/users/username-availability".equals(path)) {
            // Consulta pública de disponibilidade de username (#588):
            // barata de chamar em laço, então teto curto por IP,
            // exista ou não autenticação — antes dos buckets de
            // leitura, que são mais folgados.
            scope = "username-availability";
            decision = rateLimiter.tryAcquire(
                    "username-availability:ip:" + clientIp.resolve(request),
                    properties.usernameAvailabilityPerIpPerMinute(),
                    Duration.ofMinutes(1));
        } else if (accountId != null && write) {
            scope = "write";
            decision = rateLimiter.tryAcquire(
                    "write:account:" + accountId, properties.writePerAccountPerMinute(), Duration.ofMinutes(1));
            if (decision.allowed() && isImageUpload(method, path)) {
                scope = "upload";
                decision = rateLimiter.tryAcquire(
                        "upload:account:" + accountId, properties.uploadPerAccountPerMinute(), Duration.ofMinutes(1));
            } else if (decision.allowed() && isContentCreate(method, path)) {
                scope = "content";
                decision = rateLimiter.tryAcquire(
                        "content:account:" + accountId, properties.contentPerAccountPerMinute(), Duration.ofMinutes(1));
            } else if (decision.allowed() && isImpressions(method, path)) {
                scope = "impressions";
                decision = rateLimiter.tryAcquire(
                        "impressions:account:" + accountId,
                        properties.impressionsPerAccountPerMinute(),
                        Duration.ofMinutes(1));
            } else if (decision.allowed() && isReactionsBatch(method, path)) {
                scope = "reactions-batch";
                decision = rateLimiter.tryAcquire(
                        "reactions-batch:account:" + accountId,
                        properties.reactionsBatchPerAccountPerMinute(),
                        Duration.ofMinutes(1));
            } else if (decision.allowed() && isFollowsBatch(method, path)) {
                scope = "follows-batch";
                decision = rateLimiter.tryAcquire(
                        "follows-batch:account:" + accountId,
                        properties.followsBatchPerAccountPerMinute(),
                        Duration.ofMinutes(1));
            }
        } else if (accountId == null && write) {
            scope = "anon-write";
            decision = rateLimiter.tryAcquire(
                    "anon-write:ip:" + clientIp.resolve(request),
                    properties.anonWritePerIpPerMinute(),
                    Duration.ofMinutes(1));
        } else if (accountId == null) {
            scope = "anon-read";
            decision = rateLimiter.tryAcquire(
                    "anon-read:ip:" + clientIp.resolve(request),
                    properties.anonReadPerIpPerMinute(),
                    Duration.ofMinutes(1));
        } else if (("GET".equals(method) || "HEAD".equals(method))
                && ID_SEGMENT.matcher(path).matches()) {
            // Leitura autenticada endereçada por id numérico: teto por
            // conta contra enumeração sequencial (varrer /users/1,
            // /users/2, ...). HEAD entra junto: o Spring responde HEAD
            // em todo @GetMapping, e 200/404 no HEAD enumera igual ao
            // GET (#508). Listas, buscas e rotas por username não
            // têm segmento de id e seguem sem teto; a rejeição sai na
            // métrica com o escopo read-id, o sinal de varredura.
            scope = "read-id";
            decision = rateLimiter.tryAcquire(
                    "read-id:account:" + accountId, properties.readByIdPerAccountPerMinute(), Duration.ofMinutes(1));
        } else if (("GET".equals(method) || "HEAD".equals(method))
                && READ_LIST.matcher(path).matches()) {
            // Leitura de lista autenticada (#596): paginável por
            // cursor/username, é a superfície de varredura que sobra
            // com as rotas públicas fechadas. Teto por conta no mesmo
            // patamar do read-id; HEAD entra junto (#508).
            scope = "read-list";
            decision = rateLimiter.tryAcquire(
                    "read-list:account:" + accountId, properties.readListPerAccountPerMinute(), Duration.ofMinutes(1));
        } else {
            // Leitura autenticada fora das listas (detalhe, perfil,
            // dados da própria conta): barata e cacheada, sem teto.
            chain.doFilter(request, response);
            return;
        }

        if (!decision.allowed()) {
            // Só o escopo vira label: nunca IP, conta ou rota crua.
            Counter.builder("myportfy.rate_limit.rejected")
                    .description("Requisições recusadas pelo rate limit")
                    .tag("scope", scope)
                    .register(meters)
                    .increment();
            writeTooManyRequests(request, response, decision.retryAfterSeconds());
            return;
        }
        chain.doFilter(request, response);
    }

    private static boolean isImageUpload(String method, String path) {
        return "POST".equals(method) && IMAGE_UPLOAD.matcher(path).matches();
    }

    private static boolean isContentCreate(String method, String path) {
        return ("POST".equals(method) || "PUT".equals(method) || "DELETE".equals(method))
                && (CONTENT_CREATE.matcher(path).matches()
                        || FOLLOW.matcher(path).matches());
    }

    /** Lote de impressões de visualização (#621): bucket próprio por conta. */
    private static boolean isImpressions(String method, String path) {
        return "POST".equals(method) && "/posts/impressions".equals(path);
    }

    /** Lote de reações (#787): bucket próprio por conta, no mesmo esquema do lote de impressões. */
    private static boolean isReactionsBatch(String method, String path) {
        return "POST".equals(method) && "/posts/reactions/batch".equals(path);
    }

    /** Lote de seguir (#791): bucket próprio por conta, no mesmo esquema do lote de reações. */
    private static boolean isFollowsBatch(String method, String path) {
        return "POST".equals(method) && "/users/follows/batch".equals(path);
    }

    private static Long authenticatedAccountId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated() && auth.getPrincipal() instanceof UserPrincipal principal) {
            return principal.getId();
        }
        return null;
    }

    private static void writeTooManyRequests(
            HttpServletRequest request, HttpServletResponse response, long retryAfterSeconds) throws IOException {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("code", "TOO_MANY_REQUESTS");
        body.put("message", "Muitas requisições. Aguarde um pouco e tente de novo.");
        response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
        response.setHeader("Retry-After", String.valueOf(retryAfterSeconds));
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        new ObjectMapper().writeValue(response.getWriter(), body);
    }
}
