-- Personalizacao avancada do portfolio: cores, logo/CTA, navbar e layout.
-- Colunas opcionais: null reproduz o visual padrao atual no front.
-- Compativel com PostgreSQL e H2.

alter table _template add column background_color varchar(255);
alter table _template add column text_color varchar(255);
alter table _template add column heading_color varchar(255);
alter table _template add column button_color varchar(255);
alter table _template add column button_text_color varchar(255);
alter table _template add column pf_logo_color varchar(255);
alter table _template add column pf_logo_text varchar(255);
alter table _template add column cta_text varchar(255);
alter table _template add column show_navbar boolean;
alter table _template add column hero_alignment varchar(255);
alter table _template add column container_width varchar(255);
alter table _template add column section_spacing varchar(255);
alter table _template add column border_radius varchar(255);
alter table _template add column button_style varchar(255);
