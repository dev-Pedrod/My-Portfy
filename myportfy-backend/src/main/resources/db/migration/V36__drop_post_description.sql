-- Remocao completa do campo description da publicacao (#326):
-- o trecho exibido nas listagens vem do content. Dados gravados
-- sao descartados (decisao registrada na issue). O indice trigram
-- da busca por description (V8/V16) sai antes da coluna.
drop index if exists idx_search_post_description;
alter table _post drop column if exists description;
