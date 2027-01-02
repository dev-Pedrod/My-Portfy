-- Interação com o próprio conteúdo não é atividade: apaga as
-- linhas já gravadas de auto-interação (comentar/reagir no próprio
-- post e seguir a si mesmo). A escrita nova já nasce barrada em
-- UserActivityRepository.
delete from user_activity
where target_post_id is not null
  and exists (
    select 1 from _post p
    where p.id = user_activity.target_post_id
      and p.user_id = user_activity.actor_id
  );

delete from user_activity
where type = 'FOLLOW'
  and target_user_id = actor_id;
