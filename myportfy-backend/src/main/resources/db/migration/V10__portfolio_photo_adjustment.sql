-- Ajuste da foto do hero do portfolio: zoom, posicao e tamanho de
-- exibicao. Colunas opcionais: null reproduz o visual padrao atual,
-- entao portfolios existentes ficam intactos.
-- Compativel com PostgreSQL e H2.

alter table _template add column photo_zoom double precision;
alter table _template add column photo_position_x double precision;
alter table _template add column photo_position_y double precision;
alter table _template add column photo_size integer;
