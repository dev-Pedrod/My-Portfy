-- #567: identificador público opaco do usuário. As respostas passam
-- a expor o public_id (UUID) e o id numérico interno não sai mais da
-- API; as FKs e as chaves internas não mudam. gen_random_uuid() é
-- nativo do Postgres 13+.
ALTER TABLE _user ADD COLUMN public_id uuid;

UPDATE _user SET public_id = gen_random_uuid() WHERE public_id IS NULL;

ALTER TABLE _user ALTER COLUMN public_id SET NOT NULL;

CREATE UNIQUE INDEX user_public_id_key ON _user (public_id);
