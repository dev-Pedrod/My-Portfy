-- #571: identificador público opaco do comentário. As respostas
-- expõem o public_id (UUID) e as rotas de comentário o resolvem;
-- o id numérico interno e as FKs não mudam. gen_random_uuid() é
-- nativo do Postgres 13+.
ALTER TABLE post_comments ADD COLUMN public_id uuid;

UPDATE post_comments SET public_id = gen_random_uuid() WHERE public_id IS NULL;

ALTER TABLE post_comments ALTER COLUMN public_id SET NOT NULL;

CREATE UNIQUE INDEX post_comment_public_id_key ON post_comments (public_id);
