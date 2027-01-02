-- #750: e-mails não são persistidos — nenhum caminho de envio grava
-- na tabela; a superfície ADMIN de leitura (GET /emails) era o único
-- consumidor do repositório. A tabela sai junto com a entidade.
drop table if exists _email;
