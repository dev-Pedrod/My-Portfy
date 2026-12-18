package com.myportfy.config.jwt;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.myportfy.dto.CredentialsDto;
import com.myportfy.dto.UserPrincipal;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import java.io.IOException;
import java.util.ArrayList;

/**
 * Login em POST /login (padrão do UsernamePasswordAuthenticationFilter).
 * Em caso de sucesso emite o JWT no cookie httpOnly {@code myportfy_token}
 * e também no header Authorization, por compatibilidade com o front atual.
 */
public class JWTAuthenticationFilter extends UsernamePasswordAuthenticationFilter {

    private final JwtUtil jwtUtil;
    private final AuthenticationManager authenticationManager;

    public JWTAuthenticationFilter(AuthenticationManager authenticationManager, JwtUtil jwtUtil) {
        this.authenticationManager = authenticationManager;
        this.jwtUtil = jwtUtil;
    }

    @Override
    public Authentication attemptAuthentication(HttpServletRequest req, HttpServletResponse res)
            throws AuthenticationException {
        try {
            CredentialsDto cred = new ObjectMapper().readValue(req.getInputStream(), CredentialsDto.class);
            UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(cred.getUsername(),
                    cred.getPassword(), new ArrayList<>());
            return authenticationManager.authenticate(authToken);
        } catch (IOException e) {
            throw new RuntimeException(e);
        }
    }

    @Override
    protected void successfulAuthentication(HttpServletRequest req, HttpServletResponse res, FilterChain chain,
                                            Authentication auth) throws IOException, ServletException {
        String username = ((UserPrincipal) auth.getPrincipal()).getUsername();
        String token = jwtUtil.generateToken(username);
        Long id = ((UserPrincipal) auth.getPrincipal()).getId();

        jwtUtil.addAuthCookie(res, token);
        res.addHeader("Authorization", token);
        res.addHeader("user_id", id.toString());
        res.addHeader("access-control-expose-headers", "Authorization, user_id");
    }
}
