-- #665: locking otimista nas edições do dono (post e perfil).
-- A coluna version é o @Version numérico das entidades Post e
-- User: nasce em 0 nas linhas existentes (default) e o Hibernate
-- incrementa a cada update da entidade; salvar com versão
-- defasada falha na borda como 409 EDIT_CONFLICT em vez de
-- sobrescrever a edição concorrente em silêncio (lost update).
alter table _post add column version bigint not null default 0;
alter table _user add column version bigint not null default 0;
