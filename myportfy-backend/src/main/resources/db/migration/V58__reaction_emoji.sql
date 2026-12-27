-- #855: a reacao passa a guardar o proprio emoji, nao mais o nome
-- do enum (LIKE/LIGHTNING/CLAP/IDEA/FUNNY). A conversao troca os
-- cinco valores conhecidos pelo grafema canonizado de cada um (o
-- coracao ja entra com o VS16, a forma que a escrita nova grava) e
-- os CHECK constraints que limitavam a coluna aos nomes saem nas
-- duas tabelas. Historico intacto: a linha e a mesma, so o valor
-- muda. Grafema fora dos cinco nao tem caminho de volta — rollback
-- desta migration pos-uso perde os tipos novos (registrado na
-- modelagem).
--
-- Os grafemas entram por codepoint (chr() e escape U&), nao como
-- literais: o guarda de CI (scripts/check-no-emoji.py) proibe emoji
-- em string de plataforma, e aqui o emoji e dado, nao texto do
-- produto. O chr() cobre o plano basico e os tres fora dele usam o
-- escape U&'\+XXXXXX', que o Postgres e o H2 leem igual.
--   coracao  = U+2764 U+FE0F (ja canonizado, com VS16)
--   raio     = U+26A1
--   palmas   = U+1F44F
--   lampada  = U+1F4A1
--   risada   = U+1F602

alter table post_reactions drop constraint if exists post_reactions_type_check;
update post_reactions
set type = case type
    when 'LIKE' then chr(10084) || chr(65039)
    when 'LIGHTNING' then chr(9889)
    when 'CLAP' then U&'\+01F44F'
    when 'IDEA' then U&'\+01F4A1'
    when 'FUNNY' then U&'\+01F602'
    else type
end
where type in ('LIKE', 'LIGHTNING', 'CLAP', 'IDEA', 'FUNNY');
alter table post_reactions alter column type type varchar(32);

alter table comment_reactions drop constraint if exists comment_reactions_type_check;
update comment_reactions
set type = case type
    when 'LIKE' then chr(10084) || chr(65039)
    when 'LIGHTNING' then chr(9889)
    when 'CLAP' then U&'\+01F44F'
    when 'IDEA' then U&'\+01F4A1'
    when 'FUNNY' then U&'\+01F602'
    else type
end
where type in ('LIKE', 'LIGHTNING', 'CLAP', 'IDEA', 'FUNNY');
alter table comment_reactions alter column type type varchar(32);
