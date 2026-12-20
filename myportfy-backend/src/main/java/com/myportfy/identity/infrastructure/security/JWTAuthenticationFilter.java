package com.myportfy.identity.infrastructure.security;
import com.myportfy.identity.application.JwtUtil;
import com.myportfy.identity.application.RefreshTokenService;
import com.myportfy.identity.application.TokenVersionRegistry;
import com.myportfy.identity.domain.User;
import com.myportfy.identity.application.UserService;
import com.myportfy.shared.api.ControllerExceptionHandler;
import com.myportfy.shared.api.Response;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.myportfy.identity.api.CredentialsDto;
import com.myportfy.identity.api.UserPrincipal;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Login em POST /login (padrão do UsernamePasswordAuthenticationFilter).
 * O identificador pode ser o nome de usuário ou o e-mail (ver
 * UserService.loadUserByUsername). Em caso de sucesso emite o JWT no
 * cookie httpOnly {@code myportfy_token} e também no header Authorization,
 * por compatibilidade com o front atual.
 *
 * <p>Credencial inválida (usuário inexistente, senha errada, corpo
 * malformado ou campos em branco) retorna sempre 401 com o corpo de erro
 * padronizado da API e a mesma mensagem genérica, sem vazar qual campo
 * está incorreto.</p>
 */
public class JWTAuthenticationFilter extends UsernamePasswordAuthenticationFilter {

    static final String INVALID_CREDENTIALS_CODE = "INVALID_CREDENTIALS";
    static final String INVALID_CREDENTIALS_MESSAGE = "Usuário ou senha incorretos.";

    private final JwtUtil jwtUtil;
    private final AuthenticationManager authenticationManager;
    private final RefreshTokenService refreshTokens;
    private final UserService userService;
    private final TokenVersionRegistry tokenVersions;

    public JWTAuthenticationFilter(AuthenticationManager authenticationManager, JwtUtil jwtUtil,
                                   RefreshTokenService refreshTokens, UserService userService,
                                   TokenVersionRegistry tokenVersions) {
        this.authenticationManager = authenticationManager;
        this.jwtUtil = jwtUtil;
        this.refreshTokens = refreshTokens;
        this.userService = userService;
        this.tokenVersions = tokenVersions;
    }

    @Override
    public Authentication attemptAuthentication(HttpServletRequest req, HttpServletResponse res)
            throws AuthenticationException {
        CredentialsDto cred;
        try {
            cred = new ObjectMapper().readValue(req.getInputStream(), CredentialsDto.class);
        } catch (IOException e) {
            throw new BadCredentialsException(INVALID_CREDENTIALS_MESSAGE, e);
        }
        if (cred == null
                || cred.getUsername() == null || cred.getUsername().isBlank()
                || cred.getPassword() == null || cred.getPassword().isBlank()) {
            throw new BadCredentialsException(INVALID_CREDENTIALS_MESSAGE);
        }
        UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(cred.getUsername(),
                cred.getPassword(), new ArrayList<>());
        return authenticationManager.authenticate(authToken);
    }

    @Override
    protected void successfulAuthentication(HttpServletRequest req, HttpServletResponse res, FilterChain chain,
                                            Authentication auth) throws IOException, ServletException {
        UserPrincipal principal = (UserPrincipal) auth.getPrincipal();
        tokenVersions.recordCurrent(principal.getId(), principal.getTokenVersion());
        String token = jwtUtil.generateToken(principal);
        Long id = principal.getId();

        jwtUtil.addAuthCookie(res, token);
        // Sessao longa: refresh token rotativo em cookie de caminho
        // restrito; o access acima e curto e renova sem novo login.
        User user = userService.findById(id);
        jwtUtil.addRefreshCookie(res,
                refreshTokens.issue(user, req.getHeader("User-Agent")));
        res.addHeader("Authorization", token);
        res.addHeader("user_id", id.toString());
        res.addHeader("access-control-expose-headers", "Authorization, user_id");
    }

    @Override
    protected void unsuccessfulAuthentication(HttpServletRequest req, HttpServletResponse res,
                                              AuthenticationException failed) throws IOException {
        // Mesmo formato do ControllerExceptionHandler (timeStamp/status/
        // statusCode/code/message/path). Mapa em vez do DTO Response para
        // não depender de módulos Jackson fora do contexto Spring aqui.
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("timeStamp", LocalDateTime.now().toString());
        body.put("status", HttpStatus.UNAUTHORIZED.name());
        body.put("statusCode", HttpStatus.UNAUTHORIZED.value());
        body.put("code", INVALID_CREDENTIALS_CODE);
        body.put("message", INVALID_CREDENTIALS_MESSAGE);
        body.put("path", req.getRequestURI());

        res.setStatus(HttpStatus.UNAUTHORIZED.value());
        res.setContentType(MediaType.APPLICATION_JSON_VALUE);
        res.setCharacterEncoding(StandardCharsets.UTF_8.name());
        new ObjectMapper().writeValue(res.getWriter(), body);
    }
}
