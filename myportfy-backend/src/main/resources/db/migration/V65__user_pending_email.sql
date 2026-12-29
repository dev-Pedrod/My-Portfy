-- #1057: troca de e-mail pendente. O e-mail novo fica guardado
-- até o fluxo concluir (liberação do antigo, no Modelo B, e
-- confirmação do novo); sem valor, nenhuma troca pendente.
-- Login e avisos seguem no e-mail atual até a troca valer.
alter table _user add column pending_email varchar(255);
