-- Favoritar/salvos (#263): privado, sem notificação ao autor e sem
-- contador público. PK composta = idempotência; índice
-- (user_id, created_at desc, post_id desc) serve a lista de salvos
-- keyset pela data em que favoritou, sem COUNT e sem OFFSET.
create table if not exists post_favorite (
  user_id bigint not null references _user(id) on delete cascade,
  post_id bigint not null references _post(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index if not exists idx_post_favorite_user
  on post_favorite (user_id, created_at desc, post_id desc);
