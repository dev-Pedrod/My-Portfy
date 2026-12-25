-- #621: visualizações por pessoa e relevância do feed.
-- post_view guarda, por (usuário, post), o fato da exibição na tela
-- e o estado atual das interações daquela pessoa com o post; os
-- contadores desnormalizados do _post (view_count de pessoas
-- únicas, return_count, favorite_count e engagement_score — a soma
-- das contribuições da escada de profundidade, com teto por
-- pessoa) alimentam o score do feed sem join de agregação.
-- _user.view_count_visibility é a preferência do autor sobre quem
-- vê o contador de visualizações dos posts dele.

create table post_view (
    user_id bigint not null,
    post_id bigint not null,
    reacted boolean not null default false,
    commented boolean not null default false,
    saved boolean not null default false,
    interacted boolean not null default false,
    viewed_at timestamp(6) not null,
    return_count int not null default 0,
    last_return_at timestamp(6),
    primary key (user_id, post_id),
    constraint fk_post_view_user foreign key (user_id) references _user (id) on delete cascade,
    constraint fk_post_view_post foreign key (post_id) references _post (id) on delete cascade
);

create index idx_post_view_post on post_view (post_id);

alter table _post add column view_count int not null default 0;
alter table _post add column return_count int not null default 0;
alter table _post add column favorite_count int not null default 0;
alter table _post add column engagement_score int not null default 0;

alter table _user add column view_count_visibility varchar(20) not null default 'PUBLIC';
alter table _user add constraint ck_user_view_count_visibility
    check (view_count_visibility in ('PUBLIC', 'ONLY_AUTHOR'));

-- Backfill do estado atual: quem já reagiu, comentou (comentário
-- vivo) ou salvou já interagiu — a linha nasce com as flags do
-- estado e viewed_at aproximado pelo primeiro gesto conhecido.
-- Visualização sem interação anterior a esta migration é
-- desconhecida: o view_count parte dessas linhas.
insert into post_view (user_id, post_id, reacted, commented, saved, interacted, viewed_at)
select user_id,
       post_id,
       bool_or(reacted),
       bool_or(commented),
       bool_or(saved),
       true,
       min(seen_at)
from (
    select user_id, post_id, true as reacted, false as commented, false as saved, created_at as seen_at
    from post_reactions
    union all
    select author_id, post_id, false, true, false, created_at
    from post_comments
    where deleted_at is null
    union all
    select user_id, post_id, false, false, true, created_at
    from post_favorite
) gestures
group by user_id, post_id;

update _post p
set view_count = (select count(*) from post_view pv where pv.post_id = p.id),
    favorite_count = (select count(*) from post_favorite pf where pf.post_id = p.id);

-- engagement_score inicial: soma por post da contribuição de cada
-- pessoa na escada (reagiu 3 + comentou 4 + salvou 5, teto 12 por
-- pessoa; retorno ainda não existe no histórico).
update _post p
set engagement_score = coalesce((
    select sum(least(12,
                     (case when pv.reacted then 3 else 0 end)
                         + (case when pv.commented then 4 else 0 end)
                         + (case when pv.saved then 5 else 0 end)))
    from post_view pv
    where pv.post_id = p.id
), 0);
