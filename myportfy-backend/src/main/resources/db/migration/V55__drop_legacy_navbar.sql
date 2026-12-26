-- Remove a navbar legada embutida no template (#795): o objeto Navbar
-- (@Embedded) so era escrito pelo PUT /templates/navbar, removido nesta
-- mudanca, e nao era lido por nenhuma consulta, projecao ou resposta --
-- o portfolio atual e plano (pf_* e campos proprios do _template).
-- Compativel com PostgreSQL e H2.

alter table _template drop column if exists background;
alter table _template drop column if exists has_background;
alter table _template drop column if exists shadow;
alter table _template drop column if exists nav_justify_content;
alter table _template drop column if exists border;
alter table _template drop column if exists nav_text_color;
alter table _template drop column if exists link_border_color;
alter table _template drop column if exists link_bold;
alter table _template drop column if exists link_italic;
alter table _template drop column if exists link_font;
alter table _template drop column if exists link_size;
alter table _template drop column if exists logo_img;
alter table _template drop column if exists logo_text;
alter table _template drop column if exists logo_font;
alter table _template drop column if exists logo_bold;
alter table _template drop column if exists logo_italic;
alter table _template drop column if exists logo_color;
alter table _template drop column if exists logo_size;

drop table if exists _template_sections;
