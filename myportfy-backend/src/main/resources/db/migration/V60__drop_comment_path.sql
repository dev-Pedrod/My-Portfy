-- Remove a coluna path de post_comments (#957): era o caminho
-- materializado do modelo antigo de comentarios em arvore. No modelo
-- plano (#606) ela seguia escrita na criacao, mas nenhuma consulta,
-- projecao ou resposta a lia -- a ordenacao e o fio usam root_id,
-- parent_id e created_at. O indice idx_comments_post_path (V6) so
-- existia para ela.
-- Compativel com PostgreSQL e H2.

drop index if exists idx_comments_post_path;
alter table post_comments drop column if exists path;
