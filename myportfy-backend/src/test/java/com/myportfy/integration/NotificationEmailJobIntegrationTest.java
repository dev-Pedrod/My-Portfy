package com.myportfy.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.account.infrastructure.UserRepository;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.email.application.DigestRecipient;
import com.myportfy.email.application.EmailService;
import com.myportfy.engagement.infrastructure.PostCommentRepository;
import com.myportfy.notification.application.NotificationEmailJob;
import com.myportfy.notification.domain.Notification;
import com.myportfy.notification.domain.NotificationType;
import com.myportfy.notification.infrastructure.NotificationRepository;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;

/**
 * #619: o job do digest lê o lote em projeção enxuta e monta o mesmo
 * e-mail de antes — destinatário certo, linha com o nome do ator, deep
 * link pelos publicIds e marcação de envio ao final. A notificação é
 * inserida direto no banco: a criação pela API é pós-commit
 * (listener transacional) e não é o que esta issue muda.
 */
class NotificationEmailJobIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private NotificationEmailJob job;

    @Autowired
    private NotificationRepository notificationRepository;

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private PostCommentRepository commentRepository;

    @Autowired
    private UserRepository users;

    @Test
    void digestUsaProjecaoEMarcaComoEnviado() throws Exception {
        var recipient = registerConfirmAndLogin("dona", "dona@example.com");
        var actor = registerConfirmAndLogin("ator", "ator@example.com");

        String postPublicId = createPost(recipient);
        String commentPublicId = createComment(actor, postPublicId);

        Notification notification = new Notification();
        notification.setRecipient(users.findByUsernameIgnoreCase("dona"));
        notification.setActor(users.findByUsernameIgnoreCase("ator"));
        notification.setType(NotificationType.POST_COMMENT);
        notification.setPost(
                postRepository.findByPublicId(UUID.fromString(postPublicId)).orElseThrow());
        notification.setComment(commentRepository
                .findByPublicId(UUID.fromString(commentPublicId))
                .orElseThrow());
        notification.setGroupKey("POST_COMMENT:test");
        notification.setActorCount(1);
        notification.setCreatedAt(Instant.now().minusSeconds(7200));
        notification.setEmailDueAt(Instant.now().minusSeconds(60));
        notification = notificationRepository.saveAndFlush(notification);

        when(emailService.sendNotificationDigestItems(any(), any())).thenReturn(true);
        job.sendDueDigests();

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<EmailService.NotificationDigestItem>> itemsCaptor = ArgumentCaptor.forClass(List.class);
        ArgumentCaptor<DigestRecipient> recipientCaptor = ArgumentCaptor.forClass(DigestRecipient.class);
        verify(emailService, times(1)).sendNotificationDigestItems(recipientCaptor.capture(), itemsCaptor.capture());

        assertThat(recipientCaptor.getValue().email()).isEqualTo("dona@example.com");
        assertThat(recipientCaptor.getValue().username()).isEqualTo("dona");
        assertThat(recipientCaptor.getValue().fullName()).isEqualTo("Maria Silva");
        assertThat(itemsCaptor.getValue()).hasSize(1);
        EmailService.NotificationDigestItem item = itemsCaptor.getValue().get(0);
        assertThat(item.text()).isEqualTo("Maria Silva comentou na sua publicação.");
        assertThat(item.postPublicId()).isEqualTo(UUID.fromString(postPublicId));
        assertThat(item.commentPublicId()).isEqualTo(UUID.fromString(commentPublicId));

        assertThat(notificationRepository
                        .findById(notification.getId())
                        .orElseThrow()
                        .getEmailSentAt())
                .isNotNull();

        // Segunda rodada: nada mais vencido, nenhum envio novo.
        job.sendDueDigests();
        verify(emailService, times(1)).sendNotificationDigestItems(any(), any());
    }

    // #1223: a linha de moderação do digest nomeia o desfecho real
    // do groupKey; antes era sempre "ocultado ou restaurado",
    // inclusive quando o conteúdo tinha sido removido.
    @Test
    void digestDeModeracaoNomeiaODesfecho() throws Exception {
        registerConfirmAndLogin("alvo", "alvo@example.com");

        moderationNotification("alvo", "MODERATION:1:HIDDEN", 3600);
        moderationNotification("alvo", "MODERATION:2:RESTORED", 3500);
        moderationNotification("alvo", "MODERATION:3:REMOVED", 3400);

        when(emailService.sendNotificationDigestItems(any(), any())).thenReturn(true);
        job.sendDueDigests();

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<EmailService.NotificationDigestItem>> itemsCaptor = ArgumentCaptor.forClass(List.class);
        verify(emailService, times(1)).sendNotificationDigestItems(any(), itemsCaptor.capture());
        assertThat(itemsCaptor.getValue())
                .extracting(EmailService.NotificationDigestItem::text)
                .containsExactly(
                        "Aviso de moderação: seu conteúdo foi ocultado após revisão. Se achar que foi engano, responda a este e-mail para contestar.",
                        "Aviso de moderação: seu conteúdo foi restaurado após revisão.",
                        "Aviso de moderação: seu conteúdo foi removido após revisão. Se achar que foi engano, responda a este e-mail para contestar.");
    }

    private void moderationNotification(String username, String groupKey, long secondsAgo) {
        var user = users.findByUsernameIgnoreCase(username);
        Notification notification = new Notification();
        notification.setRecipient(user);
        notification.setActor(user);
        notification.setType(NotificationType.MODERATION);
        notification.setGroupKey(groupKey);
        notification.setActorCount(1);
        notification.setCreatedAt(Instant.now().minusSeconds(secondsAgo));
        notification.setEmailDueAt(Instant.now().minusSeconds(60));
        notificationRepository.saveAndFlush(notification);
    }

    private String createPost(LoginResult who) throws Exception {
        var result = mockMvc.perform(post("/posts")
                        .cookie(who.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Post do digest\",\"content\":\"Conteudo\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        // POST /posts devolve o publicId em texto puro.
        return result.getResponse().getContentAsString().trim();
    }

    private String createComment(LoginResult who, String postPublicId) throws Exception {
        var result = mockMvc.perform(post("/posts/" + postPublicId + "/comments")
                        .cookie(who.cookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"comentario do digest\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        return new com.fasterxml.jackson.databind.ObjectMapper()
                .readTree(result.getResponse().getContentAsString())
                .get("publicId")
                .asText();
    }
}
