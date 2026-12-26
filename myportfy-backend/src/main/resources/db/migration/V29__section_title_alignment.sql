-- Alinhamento do titulo da secao, independente do texto (#211).
-- null = herda o comportamento atual; secoes existentes nao mudam.
alter table _portfolio_section add column if not exists title_alignment varchar(255);
