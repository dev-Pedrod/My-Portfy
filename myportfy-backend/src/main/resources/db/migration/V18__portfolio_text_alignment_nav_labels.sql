-- Alinhamento de texto por secao e rotulos editaveis da navbar.
-- Colunas opcionais: null reproduz exatamente o visual padrao atual.
-- Migration apenas aditiva e idempotente (PostgreSQL e H2).

alter table _portfolio_section add column if not exists text_alignment varchar(16);
alter table _template add column if not exists pf_nav_projects_label varchar(40);
alter table _template add column if not exists pf_nav_posts_label varchar(40);
alter table _template add column if not exists pf_nav_about_label varchar(40);
alter table _template add column if not exists pf_nav_contact_label varchar(40);
