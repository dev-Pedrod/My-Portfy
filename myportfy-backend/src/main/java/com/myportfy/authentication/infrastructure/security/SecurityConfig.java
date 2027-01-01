package com.myportfy.authentication.infrastructure.security;

import com.myportfy.account.application.UserService;
import com.myportfy.authentication.application.CaptchaGate;
import com.myportfy.authentication.application.RefreshTokenService;
import com.myportfy.authentication.application.TokenVersionRegistry;
import com.myportfy.platform.application.ratelimit.ClientIpResolver;
import com.myportfy.platform.application.ratelimit.RateLimitProperties;
import com.myportfy.platform.application.ratelimit.RateLimiter;
import io.micrometer.core.instrument.MeterRegistry;
import java.util.Arrays;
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

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final Environment environment;
    private final UserService userService;
    private final JwtTokenService jwtTokenService;
    private final RefreshTokenService refreshTokens;
    private final RateLimiter rateLimiter;
    private final ClientIpResolver clientIp;
    private final RateLimitProperties rateLimitProperties;
    private final TokenVersionRegistry tokenVersions;
    private final MeterRegistry meters;
    private final CaptchaGate captchaGate;

    public SecurityConfig(
            Environment environment,
            @Lazy UserService userService, // circular dependency
            JwtTokenService jwtTokenService,
            RefreshTokenService refreshTokens,
            RateLimiter rateLimiter,
            ClientIpResolver clientIp,
            RateLimitProperties rateLimitProperties,
            TokenVersionRegistry tokenVersions,
            MeterRegistry meters,
            CaptchaGate captchaGate) {
        this.meters = meters;
        this.environment = environment;
        this.userService = userService;
        this.jwtTokenService = jwtTokenService;
        this.refreshTokens = refreshTokens;
        this.rateLimiter = rateLimiter;
        this.clientIp = clientIp;
        this.rateLimitProperties = rateLimitProperties;
        this.tokenVersions = tokenVersions;
        this.captchaGate = captchaGate;
    }

    private static final String[] PUBLIC_MATCHERS_GET = {
        "/health",
        // Actuator mínimo: health sem detalhes e info vazia.
        // Métricas saem por push OTLP, nunca por endpoint.
        "/actuator/health",
        "/actuator/info",
        // Disponibilidade de username do cadastro (#588): pública
        // por desenho (o cadastro é pré-login), só devolve booleano
        // e tem rate limit próprio apertado por IP no filtro.
        "/users/username-availability",
        // Configuração pública das telas de entrada (#905): se o
        // desafio anti-robô está exigido no servidor. Pública pelo
        // mesmo desenho da disponibilidade — pré-login, só devolve
        // booleano e cai no teto genérico de leitura por IP.
        "/auth/config",
        // Públicos por decisão de produto (#598): o portfólio por
        // username e o detalhe de uma publicação (link compartilhável).
        // Todo o resto do conteúdo — feed, comentários, reações,
        // categorias e o perfil social — exige login desde a #598:
        // sem sessão, o scan anônimo varria a base inteira por cursor.
        "/templates/by-username/**",
        "/posts/{id}",
        // Login social: início e callback são navegação vinda do
        // provedor, sem sessão prévia; quem protege o fluxo é o
        // state + PKCE no cookie assinado, com rate limit próprio.
        // O vínculo confere a sessão por dentro (intenção no cookie).
        "/auth/oauth/**",
        // Provedor falso dos testes/E2E (só existe nos perfis
        // test/e2e; fora deles o caminho não tem handler).
        "/auth/fake-provider/**"
    };

    private static final String[] PUBLIC_MATCHERS_POST = {
        "/users",
        "/auth/forgot-password",
        // Pedido de reativacao (#763): publico como o forgot; quem
        // autentica e a posse do e-mail, com tetos no caso de uso.
        "/auth/reactivate",
        // Confirmações por link de e-mail (#1225): a mutação é POST
        // explícito a partir da página de confirmação — GET com
        // token não muda estado, para scanner de e-mail e antivírus
        // não consumirem o token ao pré-abrir o link. Públicos como
        // a confirmação sempre foi: quem autentica é o token de
        // uso único de cada finalidade (#763, #1057).
        "/users/confirm-account",
        "/users/reactivate-user",
        "/users/email-change/release",
        "/users/email-change/confirm",
        // Renovacao de sessao: o access token pode ja ter expirado;
        // quem autentica e o refresh token (cookie restrito + CSRF
        // header + rate limit no controller).
        "/auth/refresh-token",
        // Beacon de visualização do portfólio público (#879):
        // autenticação opcional — com sessão válida registra por
        // conta, sem ela pelo cookie de visitante; o bucket próprio
        // portfolio-view no filtro de rate limit é o teto.
        "/templates/*/views",
        // Logout idempotente: sempre 204 limpando o cookie, mesmo sem
        // cookie, com sessão expirada ou token inválido.
        "/auth/logout"
    };

    private static final String[] PUBLIC_MATCHERS_PUT = {"/users/reset-password"};

    @Bean
    public AuthenticationManager authenticationManager(BCryptPasswordEncoder passwordEncoder) {
        DaoAuthenticationProvider provider = new DaoAuthenticationProvider();
        provider.setUserDetailsService(userService);
        provider.setPasswordEncoder(passwordEncoder);
        return new ProviderManager(provider);
    }

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http, AuthenticationManager authenticationManager, CorsConfig corsConfig) throws Exception {
        boolean testProfile = Arrays.asList(environment.getActiveProfiles()).contains("test");

        http.cors(cors -> cors.configurationSource(corsConfig.corsConfigurationSource()))
                .csrf(csrf -> csrf.disable())
                // Sem sessao valida e 401 SESSION_EXPIRED (front tenta
                // refresh e, se falhar, volta ao login com mensagem);
                // logado sem permissao continua 403 FORBIDDEN.
                .exceptionHandling(ex -> ex.authenticationEntryPoint((request, response, e) -> writeError(
                                response,
                                401,
                                "SESSION_EXPIRED",
                                "Sua sessão expirou. Faça login novamente.",
                                request.getRequestURI()))
                        .accessDeniedHandler((request, response, e) -> writeError(
                                response,
                                403,
                                "FORBIDDEN",
                                "Você não tem permissão para esta ação.",
                                request.getRequestURI())))
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> {
                    // Antes dos públicos: "/posts/{id}" também casaria
                    // "/posts/mine", que é do usuário logado (#598).
                    auth.requestMatchers(HttpMethod.GET, "/posts/mine")
                            .authenticated()
                            .requestMatchers(HttpMethod.GET, "/posts/favorites")
                            .authenticated()
                            .requestMatchers(HttpMethod.POST, PUBLIC_MATCHERS_POST)
                            .permitAll()
                            .requestMatchers(HttpMethod.PUT, PUBLIC_MATCHERS_PUT)
                            .permitAll()
                            .requestMatchers(HttpMethod.GET, PUBLIC_MATCHERS_GET)
                            .permitAll();
                    // Console do H2 só existe (e só é público) no perfil test.
                    if (testProfile) {
                        auth.requestMatchers("/h2-console/**").permitAll();
                    }
                    auth.anyRequest().authenticated();
                })
                .addFilterBefore(
                        new JWTAuthorizationFilter(jwtTokenService, userService, tokenVersions),
                        UsernamePasswordAuthenticationFilter.class)
                // Rate limit geral depois da autenticação JWT (chave por
                // conta na escrita) e antes dos controllers; o login tem
                // o limite dele, por e-mail+IP, no filtro abaixo.
                .addFilterAfter(
                        new RateLimitFilter(rateLimiter, clientIp, rateLimitProperties, meters),
                        JWTAuthorizationFilter.class)
                // Leitura NÃO exige mais e-mail confirmado (#1057,
                // que revoga o gate de leitura da #600): a exigência
                // ficou só nas escritas, aplicada pelos casos de uso
                // via ConfirmedUser — sem filtro de leitura.
                .addFilter(new JWTAuthenticationFilter(
                        authenticationManager,
                        jwtTokenService,
                        refreshTokens,
                        userService,
                        tokenVersions,
                        new LoginAttemptGate(rateLimiter, clientIp, rateLimitProperties),
                        new LoginMetrics(meters),
                        captchaGate));

        if (testProfile) {
            // O console do H2 usa frames.
            http.headers(headers -> headers.frameOptions(frame -> frame.sameOrigin()));
        }
        return http.build();
    }

    private static void writeError(
            jakarta.servlet.http.HttpServletResponse response, int status, String code, String message, String path)
            throws java.io.IOException {
        response.setStatus(status);
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        response.getWriter()
                .write("{\"timeStamp\":\"" + java.time.LocalDateTime.now()
                        + "\",\"status\":\"" + (status == 401 ? "UNAUTHORIZED" : "FORBIDDEN")
                        + "\",\"statusCode\":" + status
                        + ",\"code\":\"" + code
                        + "\",\"message\":\"" + message
                        + "\",\"path\":\"" + path.replace("\\", "").replace("\"", "") + "\"}");
    }

    /** BCrypt atrás do bulkhead de hashes simultâneos (login/cadastro). */
    @Bean
    public BCryptPasswordEncoder bCryptPasswordEncoder(PasswordHashBulkhead bulkhead) {
        return new BulkheadBCryptPasswordEncoder(bulkhead);
    }
}
