-- Busca do feed (GET /posts?search=): o predicado e
-- lower(title/content/description) like '%termo%' escape '\'
-- (PostService.feedSpecification), curinga dos dois lados, que nao usa
-- indice B-tree. Indices GIN trigram sobre a mesma expressao lower(...)
-- atendem esse LIKE.
--
-- A V8 (busca global) ja criou esses tres indices com estes nomes;
-- repetir com "if not exists" garante a cobertura da busca do feed sem
-- duplicar indice (sem custo extra de escrita/armazenamento) e recria
-- algum que tenha sido removido manualmente. Migration apenas aditiva.
create extension if not exists pg_trgm;

create index if not exists idx_search_post_title on _post using gin (lower(title) gin_trgm_ops);
create index if not exists idx_search_post_content on _post using gin (lower(content) gin_trgm_ops);
create index if not exists idx_search_post_description on _post using gin (lower(description) gin_trgm_ops);
