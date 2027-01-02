-- #1222: atores do agrupamento de notificações viram conjunto
-- persistido (o mesmo ator repetindo no grupo não soma de novo) e o
-- digest de e-mail ganha claim com lease contra envio duplicado.
CREATE TABLE notification_actor (
  notification_id BIGINT NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
  actor_id BIGINT NOT NULL REFERENCES _user(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (notification_id, actor_id)
);

-- Ator conhecido de cada notificação existente: o ator atual dela.
-- O actor_count legado pode estar maior que o conjunto real em
-- grupos antigos (o defeito A, B, A); não há como reconstruir o
-- conjunto histórico, e os incrementos corretos valem daqui em diante.
INSERT INTO notification_actor (notification_id, actor_id)
SELECT id, actor_id FROM notifications
ON CONFLICT DO NOTHING;

ALTER TABLE notifications ADD COLUMN email_claimed_at TIMESTAMPTZ;
ALTER TABLE notifications ADD COLUMN email_claim_token UUID;
