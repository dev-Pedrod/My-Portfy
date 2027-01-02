package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.domain.ConfirmationToken;
import com.myportfy.account.domain.TokenPurpose;
import com.myportfy.account.domain.User;
import com.myportfy.account.infrastructure.ConfirmationTokenRepository;
import com.myportfy.account.infrastructure.UserRepository;
import com.myportfy.authentication.infrastructure.security.JwtTokenService;
import com.myportfy.email.application.EmailService;
import com.myportfy.media.application.ImageStorageService;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.servlet.http.Cookie;
import java.time.LocalDateTime;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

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

    protected static final String PASSWORD = "Senha@123";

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

    protected record LoginResult(String token, Cookie cookie, String userId, Cookie refreshCookie) {}

    protected void registerUser(String username, String email) throws Exception {
        String body =
                """
                {
                  "email": "%s",
                  "fullName": "Maria Silva",
                  "username": "%s",
                  "password": {"password": "%s", "confirmPassword": "%s"},
                  "gender": "FEMALE"
                }
                """
                        .formatted(email, username, PASSWORD, PASSWORD);
        mockMvc.perform(post("/users").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated());
    }

    /** Confirma a conta sem e-mail: cria o token direto no banco e chama o endpoint público. */
    protected void confirmAccount(String username) throws Exception {
        User user = userRepository.findByUsernameIgnoreCase(username);
        String token = UUID.randomUUID().toString();
        confirmationTokenRepository.saveAndFlush(new ConfirmationToken(
                token, LocalDateTime.now().plusMinutes(20), user, TokenPurpose.ACCOUNT_CONFIRMATION));
        mockMvc.perform(post("/users/confirm-account").param("token", token)).andExpect(status().isOk());
        // enableEmail é um UPDATE em massa; limpa o contexto para reler o estado.
        entityManager.flush();
        entityManager.clear();
    }

    protected LoginResult login(String username) throws Exception {
        String body = """
                {"username": "%s", "password": "%s"}
                """
                .formatted(username, PASSWORD);
        MvcResult result = mockMvc.perform(
                        post("/login").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andReturn();
        // O token vem do cookie httpOnly (#926): o login não emite
        // mais o cabeçalho Authorization com o token cru.
        Cookie authCookie = result.getResponse().getCookie(JwtTokenService.COOKIE_NAME);
        return new LoginResult(
                authCookie == null ? null : authCookie.getValue(),
                authCookie,
                result.getResponse().getHeader("user_public_id"),
                result.getResponse().getCookie(JwtTokenService.REFRESH_COOKIE_NAME));
    }

    protected LoginResult registerConfirmAndLogin(String username, String email) throws Exception {
        registerUser(username, email);
        confirmAccount(username);
        return login(username);
    }

    private static final java.util.concurrent.atomic.AtomicLong REACTION_BATCH_AT =
            new java.util.concurrent.atomic.AtomicLong(System.currentTimeMillis());

    /**
     * Reage (ou desreage, com {@code type} nulo) a um post pelo lote
     * de reações — desde a #789 o lote é o único caminho de escrita
     * de reação. O {@code at} cresce a cada chamada para o
     * anti-ressurreição não descartar gestos seguidos do mesmo
     * teste como velhos (carimbo igual com estado diferente é STALE).
     */
    protected ResultActions reactToPostViaBatch(LoginResult user, String postPublicId, String type) throws Exception {
        return mockMvc.perform(post("/posts/reactions/batch")
                .cookie(user.cookie())
                .contentType(MediaType.APPLICATION_JSON)
                .content(reactionBatchBody("POST", postPublicId, type)));
    }

    /** O mesmo gesto do lote para um comentário. */
    protected ResultActions reactToCommentViaBatch(LoginResult user, String commentPublicId, String type)
            throws Exception {
        return mockMvc.perform(post("/posts/reactions/batch")
                .cookie(user.cookie())
                .contentType(MediaType.APPLICATION_JSON)
                .content(reactionBatchBody("COMMENT", commentPublicId, type)));
    }

    private String reactionBatchBody(String target, String publicId, String type) {
        long at = REACTION_BATCH_AT.incrementAndGet();
        return "{\"items\":[{\"target\":\"" + target + "\",\"id\":\"" + publicId + "\",\"type\":"
                + (type == null ? "null" : "\"" + type + "\"")
                + ",\"at\":" + at + "}]}";
    }

    private static final java.util.concurrent.atomic.AtomicLong FOLLOW_BATCH_AT =
            new java.util.concurrent.atomic.AtomicLong(System.currentTimeMillis());

    /**
     * Segue (ou dessegue) pelo lote de seguir — desde a #793 o lote
     * é o único caminho de escrita de seguir. Resolve o publicId do
     * alvo pelo perfil (o lote endereça por publicId, nunca por
     * username) e espera o item aplicado. O {@code at} cresce a
     * cada chamada pelo mesmo motivo do lote de reações.
     */
    protected void followViaBatch(LoginResult user, String username, boolean following) throws Exception {
        MvcResult profile = mockMvc.perform(
                        get("/users/" + username + "/profile").cookie(user.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        String targetPublicId =
                com.jayway.jsonpath.JsonPath.read(profile.getResponse().getContentAsString(), "$.publicId");
        followBatchCall(user, targetPublicId, following)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
    }

    /** O gesto cru do lote de seguir, sem asserção — para o teste montar as suas sobre o item. */
    protected ResultActions followBatchCall(LoginResult user, String targetPublicId, boolean following)
            throws Exception {
        long at = FOLLOW_BATCH_AT.incrementAndGet();
        return mockMvc.perform(post("/users/follows/batch")
                .cookie(user.cookie())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"items\":[{\"userId\":\"" + targetPublicId + "\",\"following\":" + following + ",\"at\":"
                        + at + "}]}"));
    }
}
