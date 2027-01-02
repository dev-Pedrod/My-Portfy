-- Estilo de exibicao dos itens por secao: formato, cores, tamanho e
-- espacamento. Colunas opcionais: null reproduz o visual padrao.
-- Compativel com PostgreSQL e H2.

alter table _portfolio_section add column item_layout varchar(255);
alter table _portfolio_section add column item_background_color varchar(255);
alter table _portfolio_section add column item_text_color varchar(255);
alter table _portfolio_section add column item_border_color varchar(255);
alter table _portfolio_section add column item_size varchar(255);
alter table _portfolio_section add column item_spacing varchar(255);
