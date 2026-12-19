-- Categorias base da comunidade. Idempotente: so insere as que ainda nao
-- existem (comparando por nome, sem diferenciar maiusculas). Os ids sao
-- gerados pela identity da tabela, sem conflitar com inserts futuros.
insert into _category (created_at, updated_at, name)
select now(), now(), seed.name
from (values
    ('Geral'),
    ('Tecnologia'),
    ('Design'),
    ('Carreira'),
    ('Projetos'),
    ('Comunidade')
) as seed(name)
where not exists (
    select 1 from _category existing
    where lower(existing.name) = lower(seed.name)
);
