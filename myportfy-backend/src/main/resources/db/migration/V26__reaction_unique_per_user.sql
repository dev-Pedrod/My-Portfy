-- Uma reacao por usuario, sem o type na unique: antes, check-then-insert
-- com unique (post_id,user_id,type) permitia duas reacoes do mesmo
-- usuario em tipos diferentes e contador dobrado.
-- 1) Dedupe mantendo a reacao mais antiga de cada par.
delete from post_reactions a
 using post_reactions b
 where a.post_id = b.post_id and a.user_id = b.user_id and a.id > b.id;

delete from comment_reactions a
 using comment_reactions b
 where a.comment_id = b.comment_id and a.user_id = b.user_id and a.id > b.id;

-- 2) Reconcilia os contadores desnormalizados com as linhas restantes.
update _post p
   set reaction_count = (select count(*) from post_reactions r
                          where r.post_id = p.id);

update post_comments c
   set reaction_count = (select count(*) from comment_reactions r
                          where r.comment_id = c.id);

-- 3) Troca as uniques (idempotente).
alter table post_reactions
    drop constraint if exists uq_post_reactions_post_user_type;
alter table comment_reactions
    drop constraint if exists uq_comment_reactions_comment_user_type;

do $$
begin
    if not exists (select 1 from pg_constraint
                   where conname = 'uq_post_reactions_post_user') then
        alter table post_reactions
            add constraint uq_post_reactions_post_user
            unique (post_id, user_id);
    end if;
    if not exists (select 1 from pg_constraint
                   where conname = 'uq_comment_reactions_comment_user') then
        alter table comment_reactions
            add constraint uq_comment_reactions_comment_user
            unique (comment_id, user_id);
    end if;
end $$;
