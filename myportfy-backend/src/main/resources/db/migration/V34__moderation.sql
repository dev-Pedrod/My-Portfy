-- Denúncia e moderação (#262): denúncias agrupadas em caso com
-- score de risco explicável; ocultação automática só em caso extremo
-- e nasce em modo sombra (configuração), nunca apaga nem pune.
-- Visibilidade por coluna no post/comentário, filtrada nas queries
-- existentes sem join com denúncia no feed.
alter table _post add column if not exists hidden_at timestamptz;
alter table post_comments add column if not exists hidden_at timestamptz;

create table if not exists moderation_case (
  id bigint generated always as identity primary key,
  target_type varchar(16) not null check (target_type in ('POST', 'COMMENT')),
  target_id bigint not null,
  target_author_id bigint not null,
  status varchar(16) not null default 'OPEN'
    check (status in ('OPEN', 'UNDER_REVIEW', 'ACTIONED', 'DISMISSED')),
  risk_score numeric(8,2) not null default 0,
  score_components text,
  distinct_reporters int not null default 0,
  first_reported_at timestamptz not null,
  last_reported_at timestamptz not null,
  sla_due_at timestamptz,
  auto_hidden_at timestamptz,
  shadow_would_hide boolean not null default false,
  resolved_at timestamptz
);
create unique index if not exists uq_moderation_case_open
  on moderation_case (target_type, target_id)
  where status in ('OPEN', 'UNDER_REVIEW');
create index if not exists idx_moderation_queue
  on moderation_case (status, risk_score desc, first_reported_at);
create index if not exists idx_moderation_case_author
  on moderation_case (target_author_id, status);

create table if not exists content_report (
  id bigint generated always as identity primary key,
  reporter_id bigint not null references _user(id),
  case_id bigint references moderation_case(id),
  target_type varchar(16) not null check (target_type in ('POST', 'COMMENT')),
  target_id bigint not null,
  target_author_id bigint not null,
  reason varchar(32) not null check (reason in (
    'SPAM', 'HARASSMENT', 'HATE', 'SEXUAL', 'VIOLENCE',
    'MISINFORMATION', 'COPYRIGHT', 'OTHER')),
  details varchar(1000),
  snapshot text,
  status varchar(16) not null default 'OPEN'
    check (status in ('OPEN', 'UNDER_REVIEW', 'ACTIONED', 'DISMISSED', 'WITHDRAWN')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewer_id bigint references _user(id),
  resolution varchar(32)
);
create unique index if not exists uq_report_open
  on content_report (reporter_id, target_type, target_id)
  where status = 'OPEN';
create index if not exists idx_report_queue
  on content_report (status, created_at);
create index if not exists idx_report_target
  on content_report (target_type, target_id, status);
create index if not exists idx_report_case
  on content_report (case_id, created_at);

create table if not exists moderation_log (
  id bigint generated always as identity primary key,
  case_id bigint not null references moderation_case(id),
  moderator_id bigint references _user(id),
  action varchar(32) not null,
  reason varchar(1000),
  components text,
  created_at timestamptz not null default now()
);
create index if not exists idx_moderation_log_case
  on moderation_log (case_id, created_at);

-- Confiança do denunciante: aprende com decisões do moderador e
-- decai para o neutro com o tempo (resolvido na leitura do score).
create table if not exists reporter_reputation (
  user_id bigint primary key references _user(id) on delete cascade,
  trust_score numeric(4,3) not null default 0.500,
  actioned_count int not null default 0,
  dismissed_count int not null default 0,
  updated_at timestamptz not null default now()
);

-- Notificação de moderação ao autor (só da consequência, nunca da
-- denúncia em si).
alter table notifications drop constraint if exists notifications_type_check;
alter table notifications add constraint notifications_type_check
  check (type in ('POST_REACTION', 'POST_COMMENT', 'COMMENT_REPLY',
                  'MENTION', 'FOLLOW', 'MODERATION'));
