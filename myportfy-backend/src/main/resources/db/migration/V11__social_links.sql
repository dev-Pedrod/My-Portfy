-- Links sociais na secao de contatos: icone por item e modo de
-- exibicao da secao. Colunas opcionais: null mantem o visual atual.
-- Compativel com PostgreSQL e H2.

alter table _portfolio_section_items add column icon varchar(255);
alter table _portfolio_section add column social_display varchar(255);
