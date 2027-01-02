-- Identificador público opaco (#570): portfólio (_template), presets
-- e notificações ganham public_id; nenhum id sequencial sai da API.
ALTER TABLE _template ADD COLUMN public_id uuid;
UPDATE _template SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE _template ALTER COLUMN public_id SET NOT NULL;
CREATE UNIQUE INDEX template_public_id_key ON _template (public_id);

ALTER TABLE _portfolio_preset ADD COLUMN public_id uuid;
UPDATE _portfolio_preset SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE _portfolio_preset ALTER COLUMN public_id SET NOT NULL;
CREATE UNIQUE INDEX portfolio_preset_public_id_key ON _portfolio_preset (public_id);

ALTER TABLE notifications ADD COLUMN public_id uuid;
UPDATE notifications SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE notifications ALTER COLUMN public_id SET NOT NULL;
CREATE UNIQUE INDEX notification_public_id_key ON notifications (public_id);
