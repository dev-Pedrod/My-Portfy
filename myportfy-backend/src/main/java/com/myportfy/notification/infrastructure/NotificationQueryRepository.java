package com.myportfy.notification.infrastructure;

import com.myportfy.account.api.response.AuthorResponse;
import com.myportfy.account.domain.Gender;
import com.myportfy.engagement.infrastructure.EngagementQueryRepository;
import com.myportfy.social.infrastructure.BlockMuteSql;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Tuple;
import java.time.Instant;
import java.util.List;
import org.springframework.stereotype.Repository;

/**
 * Lista de notificacoes em 1 query de projecao: notificacao + ator +
 * titulo do post em join, keyset (created_at, id) sem COUNT. Antes
 * era entidade com join fetch (ator/post) entrando no persistence
 * context so para montar DTO.
 */
@Repository
public class NotificationQueryRepository {

    @PersistenceContext
    private EntityManager em;

    public record NotificationRow(
            Long id,
            java.util.UUID publicId,
            String type,
            AuthorResponse actor,
            int actorCount,
            java.util.UUID postPublicId,
            String postTitle,
            java.util.UUID commentPublicId,
            boolean read,
            Instant createdAt) {}

    public List<NotificationRow> page(long recipientId, Instant cursorAt, long cursorId, int limit) {
        String sql = "select n.id as notification_id, n.public_id as notification_public_id,"
                + " n.type as notification_type,"
                + " n.actor_count as actor_count, p.public_id as post_public_id,"
                + " p.title as post_title,"
                + " cm.public_id as comment_public_id,"
                + " n.read_at as read_at, n.created_at as created_at,"
                // Ator enxuto (#925): sem a data de criação da conta
                // de quem agiu — a lista de notificações não a exibe.
                // E sem o publicId (#926): a navegação daqui é pelo
                // username, o identificador não é lido nesta tela.
                + " a.username as actor_username, a.full_name as actor_full_name,"
                + " a.profile_pictureurl as actor_profile_pictureurl, a.gender as actor_gender,"
                + " a.avatar_choice as actor_avatar_choice"
                + " from notifications n"
                + " join _user a on a.id = n.actor_id and a.disabled_at is null"
                + " left join _post p on p.id = n.post_id"
                + " left join post_comments cm on cm.id = n.comment_id"
                + " where n.recipient_id = :recipientId"
                // Ator silenciado/bloqueado some das notificacoes.
                + " and " + BlockMuteSql.authorVisible("n.actor_id", ":recipientId")
                + " and (n.created_at < :cursorAt"
                + " or (n.created_at = :cursorAt and n.id < :cursorId))"
                + " order by n.created_at desc, n.id desc limit :limit";
        @SuppressWarnings("unchecked")
        List<Tuple> rows = em.createNativeQuery(sql, Tuple.class)
                .setParameter("recipientId", recipientId)
                .setParameter("cursorAt", cursorAt)
                .setParameter("cursorId", cursorId)
                .setParameter("limit", limit)
                .getResultList();
        return rows.stream()
                .map(row -> new NotificationRow(
                        ((Number) row.get("notification_id")).longValue(),
                        toUuid(row.get("notification_public_id")),
                        (String) row.get("notification_type"),
                        actor(row),
                        ((Number) row.get("actor_count")).intValue(),
                        toUuid(row.get("post_public_id")),
                        (String) row.get("post_title"),
                        toUuid(row.get("comment_public_id")),
                        row.get("read_at") != null,
                        EngagementQueryRepository.toInstant(row.get("created_at"))))
                .toList();
    }

    /**
     * Ator da notificação: identidade de exibição e avatar, sem o
     * {@code publicId} — nesta superfície ele não é lido (#926) e o
     * campo fica null, fora do JSON ({@code NON_NULL}).
     */
    private static AuthorResponse actor(Tuple row) {
        AuthorResponse actor = new AuthorResponse();
        actor.setUsername((String) row.get("actor_username"));
        actor.setFullName((String) row.get("actor_full_name"));
        actor.setProfilePictureURL((String) row.get("actor_profile_pictureurl"));
        actor.setGender(row.get("actor_gender") == null ? null : Gender.valueOf((String) row.get("actor_gender")));
        actor.setAvatarChoice((String) row.get("actor_avatar_choice"));
        return actor;
    }

    /** UUID da projeção nativa: Postgres devolve UUID, o H2 devolve byte[16]. */
    private static java.util.UUID toUuid(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof java.util.UUID uuid) {
            return uuid;
        }
        if (value instanceof byte[] bytes && bytes.length == 16) {
            long most = 0;
            long least = 0;
            for (int i = 0; i < 8; i++) {
                most = (most << 8) | (bytes[i] & 0xffL);
            }
            for (int i = 8; i < 16; i++) {
                least = (least << 8) | (bytes[i] & 0xffL);
            }
            return new java.util.UUID(most, least);
        }
        return java.util.UUID.fromString(value.toString());
    }

    /**
     * Ator desativado é invisível em toda leitura de notificação
     * (#832): a lista já o excluía no join; selo, visibilidade e
     * marcar-todas usam este mesmo predicado para concordar com ela.
     */
    private static String actorActive(String actorIdExpr) {
        return "exists (select 1 from _user a where a.id = " + actorIdExpr + " and a.disabled_at is null)";
    }

    /** Nao lidas visiveis (sem ator silenciado/bloqueado nem desativado), 1 query. */
    public long countUnreadVisible(long recipientId) {
        Number count = (Number) em.createNativeQuery("select count(*) from notifications n"
                        + " where n.recipient_id = :recipientId"
                        + " and n.read_at is null and "
                        + BlockMuteSql.authorVisible("n.actor_id", ":recipientId")
                        + " and " + actorActive("n.actor_id"))
                .setParameter("recipientId", recipientId)
                .getSingleResult();
        return count.longValue();
    }

    /** Notificacao existe e o ator esta visivel para o destinatario. */
    public boolean isVisible(long recipientId, long notificationId) {
        Number count = (Number) em.createNativeQuery("select count(*) from notifications n"
                        + " where n.id = :notificationId"
                        + " and n.recipient_id = :recipientId and "
                        + BlockMuteSql.authorVisible("n.actor_id", ":recipientId")
                        + " and " + actorActive("n.actor_id"))
                .setParameter("recipientId", recipientId)
                .setParameter("notificationId", notificationId)
                .getSingleResult();
        return count.longValue() > 0;
    }

    /** Marca lidas so as visiveis: escondida volta nao lida ao desfazer. */
    public int markAllVisibleRead(long recipientId, Instant now) {
        return em.createNativeQuery("update notifications set read_at = :now"
                        + " where recipient_id = :recipientId"
                        + " and read_at is null and "
                        + BlockMuteSql.authorVisible("actor_id", ":recipientId")
                        + " and " + actorActive("notifications.actor_id"))
                .setParameter("recipientId", recipientId)
                .setParameter("now", now)
                .executeUpdate();
    }
}
