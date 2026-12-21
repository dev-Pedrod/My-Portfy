-- Bloquear e silenciar (#264): silenciar e unilateral/invisivel
-- (com expiracao opcional resolvida na query, sem job); bloquear e
-- bilateral, corta feed/interacao e mantem o portfolio publico
-- visivel. PKs compostas servem de indice para os anti-joins
-- (NOT EXISTS) do feed/busca/threads/notificacoes.
create table if not exists user_mute (
  muter_id bigint not null references _user(id) on delete cascade,
  muted_id bigint not null references _user(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  primary key (muter_id, muted_id),
  check (muter_id <> muted_id)
);
-- Lista de silenciados nas configuracoes, keyset (created_at, muted_id).
create index if not exists idx_user_mute_muter
  on user_mute (muter_id, created_at desc, muted_id desc);

create table if not exists user_block (
  blocker_id bigint not null references _user(id) on delete cascade,
  blocked_id bigint not null references _user(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
-- Direcao inversa do bloqueio (quem me bloqueou) e lista de
-- bloqueados keyset (created_at, blocked_id).
create index if not exists idx_user_block_blocked
  on user_block (blocked_id, blocker_id);
create index if not exists idx_user_block_blocker
  on user_block (blocker_id, created_at desc, blocked_id desc);
