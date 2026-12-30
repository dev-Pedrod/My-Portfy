-- #1119: _confirmation_token guardava o token em texto claro.
-- Passa a guardar so o hash SHA-256 (hexadecimal), como a
-- refresh_token ja fazia: um vazamento do banco nao entrega
-- link utilizavel de confirmacao de conta, reset de senha,
-- reativacao ou troca de e-mail. O preenchimento aplica o
-- mesmo hash sobre os tokens ja gravados, entao os links ja
-- enviados continuam funcionando (a busca passa a comparar
-- hashes). PostgreSQL (Neon): o digest vem do pgcrypto.

create extension if not exists pgcrypto;

alter table _confirmation_token add column if not exists token_hash varchar(64);

do $$
begin
    if exists (select 1 from information_schema.columns
               where table_name = '_confirmation_token' and column_name = 'token') then
        update _confirmation_token
           set token_hash = encode(digest(token, 'sha256'), 'hex')
         where token_hash is null;
    end if;
end $$;

alter table _confirmation_token alter column token_hash set not null;

alter table _confirmation_token drop column if exists token;
