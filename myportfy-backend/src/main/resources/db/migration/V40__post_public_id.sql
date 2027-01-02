-- #474: identificador público opaco do post. As rotas públicas de
-- leitura passam a aceitar o public_id (UUID) e as respostas o
-- expõem como identificador de link; o id numérico interno e as
-- FKs não mudam. gen_random_uuid() é nativo do Postgres 13+.
ALTER TABLE _post ADD COLUMN public_id uuid;

UPDATE _post SET public_id = gen_random_uuid() WHERE public_id IS NULL;

ALTER TABLE _post ALTER COLUMN public_id SET NOT NULL;

CREATE UNIQUE INDEX post_public_id_key ON _post (public_id);
