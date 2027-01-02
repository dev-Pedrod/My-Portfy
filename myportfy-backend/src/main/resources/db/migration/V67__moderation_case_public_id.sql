-- #1117: o caso de moderação ganha publicId — é o endereço dele
-- nas rotas da fila (/moderation/cases/{publicId}/...); o id
-- sequencial deixa de endereçar caso e de sair nas respostas.
-- Linhas existentes recebem UUID no preenchimento, na mesma
-- migration (expandir e contrair juntos porque a coluna nasce
-- já obrigatória para a aplicação nova).
alter table moderation_case add column public_id uuid;

update moderation_case set public_id = gen_random_uuid() where public_id is null;

alter table moderation_case alter column public_id set not null;

alter table moderation_case add constraint uq_moderation_case_public_id unique (public_id);
