package com.myportfy.authentication.infrastructure.security;

import com.myportfy.authentication.application.UserPrincipal;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.util.AntPathMatcher;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Leitura de conteúdo exige e-mail confirmado (#600): o gate que o
 * {@code ConfirmedUser} aplica às escritas, aplicado às leituras
 * compartilhadas para a conta logada ainda não confirmada. A flag vem
 * da claim {@code ec} do access token — sem consulta por requisição,
 * no mesmo modelo do {@code token_version}: confirmação posterior só
 * reflete no próximo refresh/login. Fora do gate: o detalhe público
 * da publicação e o portfólio (públicos até para anônimo), os dados
 * da própria conta ({@code /users/me}, notificações, meus posts e
 * favoritos), a leitura de um usuário pelo publicId (é o bootstrap
 * da sessão no front, logo após o login) e tudo que não é GET/HEAD.
 */
class EmailConfirmationGateFilter extends OncePerRequestFilter {

    private static final AntPathMatcher MATCHER = new AntPathMatcher();

    private static final List<String> GATED_READS = List.of(
            "/posts",
            "/posts/top-comments",
            "/posts/*/comments",
            "/posts/*/comments/*/replies",
            "/posts/*/reactions",
            "/categories",
            "/search",
            "/users/*/*");

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (isGatedRead(request) && authenticatedUserIsUnconfirmed()) {
            writeForbidden(response, request.getRequestURI());
            return;
        }
        chain.doFilter(request, response);
    }

    private boolean isGatedRead(HttpServletRequest request) {
        String method = request.getMethod();
        if (!"GET".equals(method) && !"HEAD".equals(method)) {
            return false;
        }
        String path = request.getRequestURI();
        // A própria conta e a confirmação pelo link do e-mail (que pode
        // ser clicado com a sessão aberta) nunca são barradas.
        if ("/users/me".equals(path) || "/users/confirm-account".equals(path)) {
            return false;
        }
        return GATED_READS.stream().anyMatch(pattern -> MATCHER.match(pattern, path));
    }

    private boolean authenticatedUserIsUnconfirmed() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication != null
                && authentication.getPrincipal() instanceof UserPrincipal principal
                && !principal.isEmailConfirmed();
    }

    /** Mesmo corpo de erro do entry point da SecurityConfig. */
    private void writeForbidden(HttpServletResponse response, String path) throws IOException {
        response.setStatus(403);
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        response.getWriter()
                .write("{\"timeStamp\":\"" + java.time.LocalDateTime.now()
                        + "\",\"status\":\"FORBIDDEN\",\"statusCode\":403"
                        + ",\"code\":\"EMAIL_NOT_CONFIRMED\""
                        + ",\"message\":\"Você precisa confirmar seu e-mail para continuar.\""
                        + ",\"path\":\"" + path.replace("\\", "").replace("\"", "") + "\"}");
    }
}
