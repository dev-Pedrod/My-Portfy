-- #757: a denúncia ganha publicId — é o endereço dela nas rotas da
-- API (GET /reports/me e DELETE /reports/{id}); o id sequencial
-- deixa de endereçar denúncia. Linhas existentes recebem UUID no
-- preenchimento, na mesma migration (expandir e contrair juntos
-- porque a coluna nasce já obrigatória para a aplicação nova).
alter table content_report add column public_id uuid;

update content_report set public_id = gen_random_uuid() where public_id is null;

alter table content_report alter column public_id set not null;

alter table content_report add constraint uq_content_report_public_id unique (public_id);
