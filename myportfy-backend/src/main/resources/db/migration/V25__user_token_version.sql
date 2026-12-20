-- Versao de token do usuario: incrementada a cada troca/reset de
-- senha para revogar access JWTs ja emitidos (claim tv conferida no
-- filtro de autorizacao).
alter table _user add column if not exists token_version bigint not null default 0;
