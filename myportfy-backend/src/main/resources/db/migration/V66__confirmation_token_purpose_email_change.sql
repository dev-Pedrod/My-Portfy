-- #1073: a troca de e-mail (#1057) criou as finalidades
-- EMAIL_CHANGE_RELEASE e EMAIL_CHANGE_CONFIRMATION no enum
-- TokenPurpose, mas a V65 nao atualizou a check criada na V24.
-- Gravar o token da troca violava _confirmation_token_purpose_check
-- e o POST /users/me/email-change respondia 500 em producao
-- (o mesmo defeito de classe ja corrigido na V21 e na V34).
--
-- Recria a constraint com todas as finalidades atuais do enum,
-- mantendo as legadas e o null dos tokens antigos. Idempotente:
-- pode rodar de novo sem efeito colateral. PostgreSQL.

alter table _confirmation_token
    drop constraint if exists _confirmation_token_purpose_check;

alter table _confirmation_token
    add constraint _confirmation_token_purpose_check
    check (purpose is null or purpose in
           ('ACCOUNT_CONFIRMATION', 'PASSWORD_UPDATE',
            'PASSWORD_RESET', 'ACCOUNT_REACTIVATION',
            'EMAIL_CHANGE_RELEASE', 'EMAIL_CHANGE_CONFIRMATION'));
