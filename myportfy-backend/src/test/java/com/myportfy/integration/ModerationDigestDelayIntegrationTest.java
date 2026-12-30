package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.myportfy.account.domain.Role;
import com.myportfy.account.domain.User;
import com.myportfy.notification.domain.Notification;
import com.myportfy.notification.domain.NotificationType;
import com.myportfy.notification.infrastructure.NotificationRepository;
import java.time.Duration;
import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MvcResult;

/**
 * #903: a notificação de moderação carimba o email_due_at com o
 * atraso configurado do digest (#862: notifications.email.delay),
 * não com os 3600s fixos que o ModerationNotifier manteve. Com
 * delay=15m, o vencimento cai ~15 min após a criação — longe da 1h
 * antiga.
 */
@TestPropertySource(properties = "notifications.email.delay=15m")
class ModerationDigestDelayIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private NotificationRepository notificationRepository;

    private final ObjectMapper json = new ObjectMapper();

    @Test
    void notificacaoDeModeracaoCarimbaVencimentoComODelayConfigurado() throws Exception {
        LoginResult author = registerConfirmAndLogin("moddelayautor", "moddelayautor@example.com");
        LoginResult reporter = registerConfirmAndLogin("moddelaydenuncia", "moddelaydenuncia@example.com");
        registerUser("moddelayadmin", "moddelayadmin@example.com");
        confirmAccount("moddelayadmin");
        User adminUser = userRepository.findByUsernameIgnoreCase("moddelayadmin");
        adminUser.setRoles(new HashSet<>(Set.of(Role.USER, Role.ADMIN)));
        userRepository.saveAndFlush(adminUser);
        entityManager.flush();
        entityManager.clear();
        LoginResult admin = login("moddelayadmin");

        String postId = createPost(author);
        reportPost(reporter, postId);
        String casePublicId = onlyCasePublicId(admin);
        mockMvc.perform(post("/moderation/cases/" + casePublicId + "/hide")
                        .cookie(admin.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"grave\"}"))
                .andExpect(status().isNoContent());

        var notifications = notificationRepository.findAll().stream()
                .filter(n -> n.getType() == NotificationType.MODERATION)
                .toList();
        assertThat(notifications).hasSize(1);
        Notification notification = notifications.get(0);
        Duration stamped = Duration.between(notification.getCreatedAt(), notification.getEmailDueAt());
        assertThat(stamped).isBetween(Duration.ofMinutes(14), Duration.ofMinutes(16));
    }

    private String createPost(LoginResult who) throws Exception {
        MvcResult result = mockMvc.perform(post("/posts")
                        .cookie(who.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post do teste de delay\",\"content\":\"Conteudo do post\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return result.getResponse().getContentAsString();
    }

    private void reportPost(LoginResult who, String postPublicId) throws Exception {
        MvcResult result = mockMvc.perform(post("/reports")
                        .cookie(who.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetType\":\"POST\",\"targetPublicId\":\"" + postPublicId
                                + "\",\"reason\":\"VIOLENCE\",\"details\":\"detalhe\"}"))
                .andReturn();
        assertThat(result.getResponse().getStatus()).isEqualTo(204);
    }

    private String onlyCasePublicId(LoginResult admin) throws Exception {
        MvcResult result = mockMvc.perform(get("/moderation/cases").cookie(admin.cookie()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode items =
                json.readTree(result.getResponse().getContentAsString()).get("items");
        assertThat(items.size()).isEqualTo(1);
        return items.get(0).get("publicId").asText();
    }
}
