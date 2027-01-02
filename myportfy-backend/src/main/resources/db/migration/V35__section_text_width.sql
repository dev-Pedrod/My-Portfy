-- Largura percentual das caixas de título/texto da seção (#269):
-- slider livre de 40% a 100%; null = padrão atual (nenhum portfólio
-- existente muda).
alter table _portfolio_section
  add column if not exists title_width_percent int
    check (title_width_percent between 40 and 100);
alter table _portfolio_section
  add column if not exists text_width_percent int
    check (text_width_percent between 40 and 100);
