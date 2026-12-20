-- Finalidade do token de confirmacao: token de confirmacao de conta
-- nao pode ser usado para reset de senha (e vice-versa). Tokens
-- antigos sem finalidade sao recusados na validacao (vivem 10-30 min).
alter table _confirmation_token add column if not exists purpose varchar(32);

do $$
begin
    if not exists (select 1 from pg_constraint
                   where conname = '_confirmation_token_purpose_check') then
        alter table _confirmation_token
            add constraint _confirmation_token_purpose_check
            check (purpose is null or purpose in
                   ('ACCOUNT_CONFIRMATION', 'PASSWORD_UPDATE',
                    'PASSWORD_RESET', 'ACCOUNT_REACTIVATION'));
    end if;
end $$;
