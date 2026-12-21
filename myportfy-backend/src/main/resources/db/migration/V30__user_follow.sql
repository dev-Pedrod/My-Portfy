-- Seguidores (#260): relacao follower -> following, PK composta,
-- anti-auto-seguir e cascade nos dois lados (conta excluida some
-- das listas e dos contadores sem limpeza manual).
create table if not exists user_follow (
  follower_id bigint not null references _user(id) on delete cascade,
  following_id bigint not null references _user(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
-- Lista de seguidores keyset (created_at, follower_id) e contagem
-- de seguidores; a PK cobre "quem eu sigo", o EXISTS do feed
-- Seguindo e a contagem de seguindo.
create index if not exists idx_user_follow_following
  on user_follow (following_id, created_at desc, follower_id desc);
-- Lista "seguindo" keyset (created_at, following_id): a PK ordena
-- por following_id, nao por data; sem este indice a lista ordena
-- em memoria (EXPLAIN ANALYZE com 405 mil follows, #260).
create index if not exists idx_user_follow_follower
  on user_follow (follower_id, created_at desc, following_id desc);

-- Notificacao FOLLOW: sem post (post_id passa a ser opcional) e
-- tipo novo na check, recriada de forma idempotente como na V23.
alter table notifications alter column post_id drop not null;
alter table notifications drop constraint if exists notifications_type_check;
alter table notifications add constraint notifications_type_check
    check (type in ('POST_REACTION', 'POST_COMMENT', 'COMMENT_REPLY',
                    'MENTION', 'FOLLOW'));
