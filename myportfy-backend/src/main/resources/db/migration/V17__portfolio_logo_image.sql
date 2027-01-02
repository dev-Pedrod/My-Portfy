-- Logo em imagem do portfolio (opcional; null = logo em texto/iniciais).
-- Migration apenas aditiva e idempotente.
alter table _template add column if not exists pf_logo_image_url varchar(500);
alter table _template add column if not exists pf_logo_image_alt varchar(80);
alter table _template add column if not exists pf_logo_image_height integer;
alter table _template add column if not exists pf_logo_alignment varchar(16);
