-- #606: comentários planos — root_id é a raiz do fio. Comentário
-- raiz aponta para si mesmo; resposta aponta para a raiz, com
-- parent_id guardando só quem foi respondido e depth congelado
-- em 1 nas escritas novas. O backfill sobe a cadeia de parent_id
-- dos fios legados (que podem ter depth > 1) até a raiz.
alter table post_comments add column root_id bigint;

with recursive chain as (
  select id, parent_id, id as root from post_comments where parent_id is null
  union all
  select c.id, c.parent_id, chain.root
  from post_comments c join chain on c.parent_id = chain.id
)
update post_comments pc set root_id = chain.root
from chain where pc.id = chain.id;

-- Sem NOT NULL em root_id: a escrita do comentário raiz é em
-- dois passos na mesma transação (o id só existe após o primeiro
-- insert, geração IDENTITY), então a coluna nasce null e é
-- preenchida no segundo save, antes do commit. Linha commitada
-- está sempre populada; a leitura tolera o transitório com
-- coalesce(root_id, id).
alter table post_comments add constraint fk_post_comments_root
  foreign key (root_id) references post_comments (id) on delete cascade;
create index idx_post_comments_thread
  on post_comments (root_id, created_at, id);
