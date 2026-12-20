package com.myportfy.integration;

import com.myportfy.identity.application.JwtUtil;
import com.myportfy.identity.domain.ConfirmationToken;
import com.myportfy.identity.domain.TokenPurpose;
import com.myportfy.identity.domain.User;
import com.myportfy.identity.infrastructure.ConfirmationTokenRepository;
import com.myportfy.identity.infrastructure.UserRepository;
import com.myportfy.media.application.EmailService;
import com.myportfy.media.application.ImageStorageService;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.servlet.http.Cookie;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Base dos testes de integração: contexto completo com H2 (perfil test),
 * e-mail e armazenamento de imagens mockados (nenhum serviço externo
 * é chamado) e rollback ao
 * final de cada teste.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
public abstract class IntegrationTestSupport {

    protected static final String PASSWORD = "Senha123";

    @Autowired
    protected MockMvc mockMvc;
    @Autowired
    protected UserRepository userRepository;
    @Autowired
    protected ConfirmationTokenRepository confirmationTokenRepository;

    @MockitoBean
    protected EmailService emailService;
    @MockitoBean
    protected ImageStorageService imageStorageService;

    @PersistenceContext
    protected EntityManager entityManager;

    protected record LoginResult(String token, Cookie cookie, String userId, Cookie refreshCookie) {
    }

    protected void registerUser(String username, String email) throws Exception {
        String body = """
                {
                  "email": "%s",
                  "fullName": "Maria Silva",
                  "username": "%s",
                  "password": {"password": "%s", "confirmPassword": "%s"},
                  "gender": "FEMALE"
                }
                """.formatted(email, username, PASSWORD, PASSWORD);
        mockMvc.perform(post("/users")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated());
    }

    /** Confirma a conta sem e-mail: cria o token direto no banco e chama o endpoint público. */
    protected void confirmAccount(String username) throws Exception {
        User user = userRepository.findByUsernameIgnoreCase(username);
        String token = UUID.randomUUID().toString();
        confirmationTokenRepository.saveAndFlush(
                new ConfirmationToken(token, LocalDateTime.now().plusMinutes(20), user,
                        TokenPurpose.ACCOUNT_CONFIRMATION));
        mockMvc.perform(get("/users/confirm-account").param("token", token))
                .andExpect(status().isOk());
        // enableEmail é um UPDATE em massa; limpa o contexto para reler o estado.
        entityManager.flush();
        entityManager.clear();
    }

    protected LoginResult login(String username) throws Exception {
        String body = """
                {"username": "%s", "password": "%s"}
                """.formatted(username, PASSWORD);
        MvcResult result = mockMvc.perform(post("/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andReturn();
        return new LoginResult(
                result.getResponse().getHeader("Authorization"),
                result.getResponse().getCookie(JwtUtil.COOKIE_NAME),
                result.getResponse().getHeader("user_id"),
                result.getResponse().getCookie(JwtUtil.REFRESH_COOKIE_NAME));
    }

    protected LoginResult registerConfirmAndLogin(String username, String email) throws Exception {
        registerUser(username, email);
        confirmAccount(username);
        return login(username);
    }
}
