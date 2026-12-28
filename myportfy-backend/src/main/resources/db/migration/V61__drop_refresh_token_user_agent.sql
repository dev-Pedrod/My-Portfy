-- Remove a coluna user_agent de refresh_token (#988): era gravada em
-- toda emissao e rotacao do refresh token, mas nenhuma consulta,
-- projecao ou resposta a lia -- nao existia leitor em nenhuma
-- superficie (nem admin, nem log, nem relatorio). Guardar dado que
-- ninguem usa e custo de escrita e armazenamento sem consumidor.
-- Se um dia houver caso de uso (ex.: investigacao de roubo de
-- token), ele nasce com leitor e spec proprios.
-- Compativel com PostgreSQL e H2.

alter table refresh_token drop column if exists user_agent;
