-- Perfil público (#265): atividade pública do usuário (reagiu,
-- comentou, começou a seguir) escrita no momento da ação e removida
-- ao desfazer; leitura em 1 query de projeção keyset pelo índice
-- (actor_id, created_at desc, id desc), sem UNION em tempo de leitura.
-- Favorito, denúncia e bloqueio nunca entram aqui.
alter table _user
  add column if not exists show_interactions boolean not null default true;

create table if not exists user_activity (
  id bigint generated always as identity primary key,
  actor_id bigint not null references _user(id) on delete cascade,
  type varchar(16) not null
    check (type in ('REACTION', 'COMMENT', 'FOLLOW')),
  target_post_id bigint,
  target_user_id bigint,
  target_comment_id bigint,
  created_at timestamptz not null default now()
);
create index if not exists idx_user_activity_actor
  on user_activity (actor_id, created_at desc, id desc);
-- Uma atividade por ação: reagir de novo/trocar tipo não duplica,
-- seguir de novo após desfazer recria com timestamp novo.
create unique index if not exists uq_user_activity_reaction
  on user_activity (actor_id, target_post_id) where type = 'REACTION';
create unique index if not exists uq_user_activity_follow
  on user_activity (actor_id, target_user_id) where type = 'FOLLOW';
create unique index if not exists uq_user_activity_comment
  on user_activity (actor_id, target_comment_id) where type = 'COMMENT';

-- Backfill idempotente com os timestamps originais.
insert into user_activity (actor_id, type, target_post_id, created_at)
select r.user_id, 'REACTION', r.post_id, r.created_at
from post_reactions r
where not exists (
  select 1 from user_activity a
  where a.actor_id = r.user_id and a.type = 'REACTION'
    and a.target_post_id = r.post_id
);
insert into user_activity
  (actor_id, type, target_post_id, target_comment_id, created_at)
select c.author_id, 'COMMENT', c.post_id, c.id, c.created_at
from post_comments c
where c.deleted_at is null
  and not exists (
    select 1 from user_activity a
    where a.actor_id = c.author_id and a.type = 'COMMENT'
      and a.target_comment_id = c.id
  );
insert into user_activity (actor_id, type, target_user_id, created_at)
select f.follower_id, 'FOLLOW', f.following_id, f.created_at
from user_follow f
where not exists (
  select 1 from user_activity a
  where a.actor_id = f.follower_id and a.type = 'FOLLOW'
    and a.target_user_id = f.following_id
);
