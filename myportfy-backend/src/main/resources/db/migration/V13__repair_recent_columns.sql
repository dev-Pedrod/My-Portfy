-- Reparo de schema: garante as colunas das migrations recentes
-- (V9-V12) mesmo se alguma delas tiver sido registrada como aplicada
-- sem as colunas existirem no banco, o que derruba o boot na
-- validacao do Hibernate (ddl-auto=validate). Idempotente e aditiva:
-- nao apaga nem altera dado existente. PostgreSQL.
--
-- Tambem cobre a coluna ultimo_acesso_ip caso a tabela api_users
-- exista no banco de producao (schema legado), sem criar tabela nova.

alter table _portfolio_section add column if not exists item_layout varchar(255);
alter table _portfolio_section add column if not exists item_background_color varchar(255);
alter table _portfolio_section add column if not exists item_text_color varchar(255);
alter table _portfolio_section add column if not exists item_border_color varchar(255);
alter table _portfolio_section add column if not exists item_size varchar(255);
alter table _portfolio_section add column if not exists item_spacing varchar(255);
alter table _portfolio_section add column if not exists social_display varchar(255);

alter table _template add column if not exists photo_zoom double precision;
alter table _template add column if not exists photo_position_x double precision;
alter table _template add column if not exists photo_position_y double precision;
alter table _template add column if not exists photo_size integer;

alter table _portfolio_section_items add column if not exists icon varchar(255);
alter table _portfolio_section_items add column if not exists post_id bigint;

do $$
begin
    if exists (select 1 from information_schema.tables
               where table_schema = 'public' and table_name = 'api_users') then
        alter table api_users add column if not exists ultimo_acesso_ip varchar(45);
    end if;
end $$;
