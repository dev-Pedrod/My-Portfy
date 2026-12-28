-- #1014: corte livre da foto para o post aberto. O enquadramento do
-- feed reusa as colunas da V45 (image_focus_x/y e image_scale) e o
-- corte do detalhe é um retângulo próprio, em frações da foto
-- (0–1), gravado nas quatro colunas juntas ou em nenhuma — corte
-- parcial não existe. Largura/altura mínimas de 0,1 evitam o corte
-- degenerado, e o retângulo precisa caber inteiro na foto.
-- Um comando por ALTER: é a forma que o Postgres e o H2 dos testes
-- de migration aceitam igual.
alter table post_image add column detail_crop_x numeric(5,4);
alter table post_image add column detail_crop_y numeric(5,4);
alter table post_image add column detail_crop_width numeric(5,4);
alter table post_image add column detail_crop_height numeric(5,4);

alter table post_image add constraint chk_post_image_detail_crop_all_or_none check (
    (detail_crop_x is null and detail_crop_y is null
        and detail_crop_width is null and detail_crop_height is null)
    or (detail_crop_x is not null and detail_crop_y is not null
        and detail_crop_width is not null and detail_crop_height is not null));

alter table post_image add constraint chk_post_image_detail_crop_x
    check (detail_crop_x is null or detail_crop_x between 0 and 1);

alter table post_image add constraint chk_post_image_detail_crop_y
    check (detail_crop_y is null or detail_crop_y between 0 and 1);

alter table post_image add constraint chk_post_image_detail_crop_width
    check (detail_crop_width is null or detail_crop_width between 0.1 and 1);

alter table post_image add constraint chk_post_image_detail_crop_height
    check (detail_crop_height is null or detail_crop_height between 0.1 and 1);

alter table post_image add constraint chk_post_image_detail_crop_inside check (
    detail_crop_x is null
    or (detail_crop_x + detail_crop_width <= 1
        and detail_crop_y + detail_crop_height <= 1));
