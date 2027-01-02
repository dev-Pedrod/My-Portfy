-- Notificação de menção (@usuario) em publicação e comentário.
-- Idempotente: recria a check incluindo MENTION sem perder os tipos atuais.
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check
    CHECK (type IN ('POST_REACTION', 'POST_COMMENT', 'COMMENT_REPLY', 'MENTION'));
