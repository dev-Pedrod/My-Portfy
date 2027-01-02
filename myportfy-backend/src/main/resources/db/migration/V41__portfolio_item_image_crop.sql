-- Ajuste de recorte da imagem do card por item do portfólio (#519):
-- ponto focal (fração 0..1) e escala (1..4) usados pela exibição em
-- cover. O padrão (0.5, 0.5, 1.00) reproduz o cover centrado atual,
-- então nenhuma imagem existente muda de aparência. Sem backfill: o
-- default da coluna cobre as linhas existentes.
alter table _portfolio_section_items
  add column image_focus_x numeric(5,4) not null default 0.5,
  add column image_focus_y numeric(5,4) not null default 0.5,
  add column image_scale numeric(4,2) not null default 1.00,
  add constraint chk_item_image_focus_x check (image_focus_x between 0 and 1),
  add constraint chk_item_image_focus_y check (image_focus_y between 0 and 1),
  add constraint chk_item_image_scale check (image_scale between 1 and 4);
