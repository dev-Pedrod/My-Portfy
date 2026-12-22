package com.myportfy.identity.infrastructure.security;

import com.myportfy.identity.infrastructure.security.JWTAuthenticationFilter;
import com.myportfy.identity.infrastructure.security.JWTAuthorizationFilter;
import com.myportfy.identity.application.JwtUtil;
import com.myportfy.shared.application.ratelimit.ClientIpResolver;
import com.myportfy.shared.application.ratelimit.RateLimitProperties;
import com.myportfy.shared.application.ratelimit.RateLimiter;
import com.myportfy.identity.application.RefreshTokenService;
import com.myportfy.identity.application.TokenVersionRegistry;
import com.myportfy.identity.application.UserService;
import com.myportfy.shared.infrastructure.config.AppProperties;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Lazy;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final Environment environment;
    private final UserService userService;
    private final JwtUtil jwtUtil;
    private final RefreshTokenService refreshTokens;
    private final RateLimiter rateLimiter;
    private final ClientIpResolver clientIp;
    private final RateLimitProperties rateLimitProperties;
    private final TokenVersionRegistry tokenVersions;
    private final String allowedOrigin;
    private final MeterRegistry meters;

    public SecurityConfig(Environment environment,
                          @Lazy UserService userService, // circular dependency
                          JwtUtil jwtUtil,
                          RefreshTokenService refreshTokens,
                          RateLimiter rateLimiter,
                          ClientIpResolver clientIp,
                          RateLimitProperties rateLimitProperties,
                          TokenVersionRegistry tokenVersions,
                          AppProperties appProperties,
                          MeterRegistry meters) {
        this.meters = meters;
        this.environment = environment;
        this.userService = userService;
        this.jwtUtil = jwtUtil;
        this.refreshTokens = refreshTokens;
        this.rateLimiter = rateLimiter;
        this.clientIp = clientIp;
        this.rateLimitProperties = rateLimitProperties;
        this.tokenVersions = tokenVersions;
        this.allowedOrigin = appProperties.frontBaseUrl();
    }

    private static final String[] PUBLIC_MATCHERS_GET = {
            "/health",
            // Actuator mínimo: health sem detalhes e info vazia.
            // Métricas saem por push OTLP, nunca por endpoint.
            "/actuator/health",
            "/actuator/info",
            "/users/confirm-account",
            "/users/reactivate-user",
            // Portfólio público por username (somente leitura).
            "/templates/by-username/**",
            // Feed público (somente leitura): lista, detalhe, comentários,
            // quem reagiu e categorias. Interações (reagir, comentar,
            // publicar) são escrita e continuam exigindo login.
            "/posts",
            "/posts/{id}",
            "/posts/top-comments",
            "/posts/{id}/comments",
            "/posts/{id}/comments/{commentId}/replies",
            "/posts/{id}/reactions",
            "/categories",
            "/categories/{id}",
            "/categories/by-name/{name}",
            // Listas públicas de seguidores/seguindo (somente leitura;
            // seguir/deixar de seguir é escrita autenticada).
            "/users/{username}/followers",
            "/users/{username}/following",
            "/users/{username}/profile",
            "/users/{username}/posts",
            "/users/{username}/activity"
    };

    private static final String[] PUBLIC_MATCHERS_POST = {
            "/users",
            "/auth/forgot-password",
            // Público com teto próprio no controller (e-mail+IP e IP).
            "/emails/send-reactivate-user",
            // Renovacao de sessao: o access token pode ja ter expirado;
            // quem autentica e o refresh token (cookie restrito + CSRF
            // header + rate limit no controller).
            "/auth/refresh-token",
            // Logout idempotente: sempre 204 limpando o cookie, mesmo sem
            // cookie, com sessão expirada ou token inválido.
            "/auth/logout"
    };

    private static final String[] PUBLIC_MATCHERS_PUT = {
            "/users/reset-password"
    };

    @Bean
    public AuthenticationManager authenticationManager(
            BCryptPasswordEncoder passwordEncoder) {
        DaoAuthenticationProvider provider = new DaoAuthenticationProvider();
        provider.setUserDetailsService(userService);
        provider.setPasswordEncoder(passwordEncoder);
        return new ProviderManager(provider);
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http,
                                                   AuthenticationManager authenticationManager) throws Exception {
        boolean testProfile = Arrays.asList(environment.getActiveProfiles()).contains("test");

        http.cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .csrf(csrf -> csrf.disable())
                // Sem sessao valida e 401 SESSION_EXPIRED (front tenta
                // refresh e, se falhar, volta ao login com mensagem);
                // logado sem permissao continua 403 FORBIDDEN.
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint((request, response, e) ->
                                writeError(response, 401, "SESSION_EXPIRED",
                                        "Sua sessão expirou. Faça login novamente.",
                                        request.getRequestURI()))
                        .accessDeniedHandler((request, response, e) ->
                                writeError(response, 403, "FORBIDDEN",
                                        "Você não tem permissão para esta ação.",
                                        request.getRequestURI())))
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> {
                    // Antes dos públicos: "/posts/{id}" também casaria
                    // "/posts/mine", que é do usuário logado.
                    auth.requestMatchers(HttpMethod.GET, "/posts/mine").authenticated()
                            .requestMatchers(HttpMethod.GET, "/posts/favorites").authenticated()
                            .requestMatchers(HttpMethod.POST, PUBLIC_MATCHERS_POST).permitAll()
                            .requestMatchers(HttpMethod.PUT, PUBLIC_MATCHERS_PUT).permitAll()
                            .requestMatchers(HttpMethod.GET, PUBLIC_MATCHERS_GET).permitAll();
                    // Console do H2 só existe (e só é público) no perfil test.
                    if (testProfile) {
                        auth.requestMatchers("/h2-console/**").permitAll();
                    }
                    auth.anyRequest().authenticated();
                })
                .addFilterBefore(new JWTAuthorizationFilter(jwtUtil, userService, tokenVersions),
                        UsernamePasswordAuthenticationFilter.class)
                // Rate limit geral depois da autenticação JWT (chave por
                // conta na escrita) e antes dos controllers; o login tem
                // o limite dele, por e-mail+IP, no filtro abaixo.
                .addFilterAfter(new RateLimitFilter(rateLimiter, clientIp,
                                rateLimitProperties, meters),
                        JWTAuthorizationFilter.class)
                .addFilter(new JWTAuthenticationFilter(authenticationManager, jwtUtil, refreshTokens, userService, rateLimiter, clientIp, rateLimitProperties, tokenVersions, meters));

        if (testProfile) {
            // O console do H2 usa frames.
            http.headers(headers -> headers.frameOptions(frame -> frame.sameOrigin()));
        }
        return http.build();
    }

    private static void writeError(jakarta.servlet.http.HttpServletResponse response,
                                   int status, String code, String message, String path)
            throws java.io.IOException {
        response.setStatus(status);
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write(
                "{\"timeStamp\":\"" + java.time.LocalDateTime.now()
                        + "\",\"status\":\"" + (status == 401 ? "UNAUTHORIZED" : "FORBIDDEN")
                        + "\",\"statusCode\":" + status
                        + ",\"code\":\"" + code
                        + "\",\"message\":\"" + message
                        + "\",\"path\":\"" + path.replace("\\", "").replace("\"", "") + "\"}");
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        // Origem única do front; allowCredentials é necessário para o
        // cookie httpOnly de autenticação trafegar nas requisições.
        configuration.setAllowedOrigins(List.of(allowedOrigin));
        configuration.setAllowedMethods(Arrays.asList("GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("*"));
        configuration.setExposedHeaders(Arrays.asList("Authorization", "user_id", "Retry-After"));
        configuration.setAllowCredentials(true);
        final UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }

    /** BCrypt atrás do bulkhead de hashes simultâneos (login/cadastro). */
    @Bean
    public BCryptPasswordEncoder bCryptPasswordEncoder(
            PasswordHashBulkhead bulkhead) {
        return new BulkheadBCryptPasswordEncoder(bulkhead);
    }
}
