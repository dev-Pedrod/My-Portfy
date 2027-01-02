-- Remove a coluna resolved_at de moderation_case (#999): era gravada
-- em toda resolucao de caso (dismiss automatico e resolucao manual),
-- mas nenhuma consulta, projecao ou resposta a lia -- nao existia
-- leitor em nenhuma superficie. Guardar dado que ninguem usa e
-- custo de escrita e armazenamento sem consumidor.
-- Se um dia houver caso de uso (ex.: exibir quando o caso foi
-- resolvido), ele nasce com leitor e spec proprios.
-- Compativel com PostgreSQL e H2.

alter table moderation_case drop column if exists resolved_at;
