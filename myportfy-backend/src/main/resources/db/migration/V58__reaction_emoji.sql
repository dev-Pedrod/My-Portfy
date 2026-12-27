-- #855: a reacao passa a guardar o proprio emoji, nao mais o nome
-- do enum (LIKE/LIGHTNING/CLAP/IDEA/FUNNY). A conversao troca os
-- cinco valores conhecidos pelo grafema canonizado de cada um (o
-- coracao ja entra com o VS16, a forma que a escrita nova grava) e
-- os CHECK constraints que limitavam a coluna aos nomes saem nas
-- duas tabelas. Historico intacto: a linha e a mesma, so o valor
-- muda. Grafema fora dos cinco nao tem caminho de volta — rollback
-- desta migration pos-uso perde os tipos novos (registrado na
-- modelagem).

alter table post_reactions drop constraint if exists post_reactions_type_check;
update post_reactions
set type = case type
    when 'LIKE' then '❤️'
    when 'LIGHTNING' then '⚡'
    when 'CLAP' then '👏'
    when 'IDEA' then '💡'
    when 'FUNNY' then '😂'
    else type
end
where type in ('LIKE', 'LIGHTNING', 'CLAP', 'IDEA', 'FUNNY');
alter table post_reactions alter column type type varchar(32);

alter table comment_reactions drop constraint if exists comment_reactions_type_check;
update comment_reactions
set type = case type
    when 'LIKE' then '❤️'
    when 'LIGHTNING' then '⚡'
    when 'CLAP' then '👏'
    when 'IDEA' then '💡'
    when 'FUNNY' then '😂'
    else type
end
where type in ('LIKE', 'LIGHTNING', 'CLAP', 'IDEA', 'FUNNY');
alter table comment_reactions alter column type type varchar(32);
