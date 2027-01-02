-- Forma da mascara e rotacao da foto do hero.
-- Colunas opcionais: null reproduz exatamente o visual padrao atual
-- (blob organico, sem rotacao). Migration aditiva e idempotente.

alter table _template add column if not exists photo_shape varchar(16);
alter table _template add column if not exists photo_rotation double precision;
