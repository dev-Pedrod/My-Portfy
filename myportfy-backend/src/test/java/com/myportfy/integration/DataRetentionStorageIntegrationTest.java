package com.myportfy.integration;

import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import com.myportfy.account.domain.User;
import com.myportfy.privacy.application.DataRetentionService;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Regressão da #317 (auditoria #734): a anonimização LGPD removia os
 * registros do banco, mas a remoção das imagens no provedor de
 * armazenamento não era provada. Fora da transação da base de
 * propósito: a limpeza roda após o commit do expurgo, então o teste
 * precisa que o expurgo cometa de verdade para verificar o provedor.
 */
class DataRetentionStorageIntegrationTest extends IntegrationTestSupport {

    @Autowired
    private DataRetentionService retention;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private long createUser(String username, boolean disabled) {
        User user = new User();
        user.setUsername(username);
        user.setFullName("Usuario Teste");
        user.setEmail(username + "@example.com");
        user.setPassword(new BCryptPasswordEncoder().encode(PASSWORD));
        user.setIsEmailEnabled(true);
        if (disabled) {
            user.setDisabledAt(java.time.LocalDateTime.now().minus(31, ChronoUnit.DAYS));
        }
        return userRepository.saveAndFlush(user).getId();
    }

    private void cleanup(long... userIds) {
        for (long userId : userIds) {
            jdbcTemplate.update("delete from post_comments where author_id = ?", userId);
            jdbcTemplate.update("delete from _post where user_id = ?", userId);
            jdbcTemplate.update("delete from _confirmation_token where _user_id = ?", userId);
            jdbcTemplate.update("delete from _user_roles where _user_id = ?", userId);
            jdbcTemplate.update("delete from _user where id = ?", userId);
        }
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void expurgoApagaImagensDoProvedorEPreservaAssetCompartilhado() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        // Criação direta, sem os helpers da base: eles usam o
        // EntityManager compartilhado, que exige a transação que
        // este teste desliga de propósito.
        long goneId = createUser("gone317-" + suffix, true);
        long stayId = createUser("stay317-" + suffix, false);
        String profileUrl = "https://cdn.example.com/perfil-gone317.jpg";
        String postUrl = "https://cdn.example.com/post-gone317.jpg";
        String commentUrl = "https://cdn.example.com/coment-gone317.jpg";
        String sharedUrl = "https://cdn.example.com/compartilhada317.jpg";
        try {
            jdbcTemplate.update("update _user set profile_pictureurl = ? where id = ?", profileUrl, goneId);
            jdbcTemplate.update(
                    "insert into _post (title, content, user_id, imageurl, comment_count, reaction_count, public_id)"
                            + " values ('post com foto', 'texto', ?, ?, 0, 0, random_uuid())",
                    goneId,
                    postUrl);
            jdbcTemplate.update(
                    "insert into _post (title, content, user_id, imageurl, comment_count, reaction_count, public_id)"
                            + " values ('post asset compartilhado', 'texto', ?, ?, 0, 0, random_uuid())",
                    goneId,
                    sharedUrl);
            jdbcTemplate.update(
                    "insert into _post (title, content, user_id, imageurl, comment_count, reaction_count, public_id)"
                            + " values ('post de quem fica', 'texto', ?, ?, 1, 0, random_uuid())",
                    stayId,
                    sharedUrl);
            jdbcTemplate.update(
                    "insert into post_comments (post_id, author_id, path, depth, content, image_url,"
                            + " reaction_count, created_at, public_id)"
                            + " values ((select max(id) from _post), ?, '1', 0, 'comentario com foto', ?, 0,"
                            + " current_timestamp, random_uuid())",
                    goneId,
                    commentUrl);

            retention.purge(Instant.now());

            // As três imagens só do excluído saem do provedor; o asset
            // que quem fica ainda referencia é preservado.
            verify(imageStorageService).deletePicture(profileUrl);
            verify(imageStorageService).deletePicture(postUrl);
            verify(imageStorageService).deletePicture(commentUrl);
            verify(imageStorageService, never()).deletePicture(sharedUrl);
        } finally {
            cleanup(goneId, stayId);
        }
    }
}
