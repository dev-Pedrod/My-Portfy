-- Alinha as colunas de posicao da foto do hero.
--
-- A naming strategy padrao do Spring/Hibernate gera photo_positionx /
-- photo_positiony para os campos photoPositionX/photoPositionY (sem
-- underscore antes do X/Y final), enquanto V10/V13 criaram
-- photo_position_x / photo_position_y. Com ddl-auto=validate o boot
-- quebrava com "missing column [photo_positionx] in table [_template]".
--
-- Correcao: a entidade Template agora declara @Column(name =
-- "photo_position_x"/"photo_position_y") explicitamente. Esta migration
-- garante essas colunas e, se algum banco tiver as variantes sem
-- underscore (criadas por ddl-auto antigo) com dado, copia o valor
-- preservando o existente e remove a variante. Idempotente. PostgreSQL.

alter table _template add column if not exists photo_position_x double precision;
alter table _template add column if not exists photo_position_y double precision;

do $$
begin
    if exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = '_template'
                 and column_name = 'photo_positionx') then
        update _template
           set photo_position_x = photo_positionx
         where photo_position_x is null
           and photo_positionx is not null;
        alter table _template drop column photo_positionx;
    end if;

    if exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = '_template'
                 and column_name = 'photo_positiony') then
        update _template
           set photo_position_y = photo_positiony
         where photo_position_y is null
           and photo_positiony is not null;
        alter table _template drop column photo_positiony;
    end if;
end $$;
