-- Indices faltantes nas tabelas antigas (V1/V2), que so tinham PK/unique.
-- Nomes fisicos conferidos nas migrations que criaram as tabelas:
-- _post e _post_categories na V1, _portfolio_section e
-- _portfolio_section_items na V2. Aditiva e idempotente.

-- Feed: ordena sempre por created_at desc e pagina com offset; o id desc
-- como desempate mantem a ordem estavel entre paginas.
create index if not exists idx_post_created_at_id
    on _post (created_at desc, id desc);

-- Posts por autor (GET /posts/by-author/{id}) e FK _post.user_id.
create index if not exists idx_post_user_created_at_id
    on _post (user_id, created_at desc, id desc);

-- Filtro do feed por categoria: a PK de _post_categories e
-- (posts_id, categories_id), entao a busca por categoria entrava pelo
-- lado sem indice.
create index if not exists idx_post_categories_category_post
    on _post_categories (categories_id, posts_id);

-- Secoes do portfolio por template, ja na ordem de exibicao
-- (@OrderBy sortOrder em Template.sections) e FK template_id.
create index if not exists idx_portfolio_section_template_sort
    on _portfolio_section (template_id, sort_order);

-- Itens por secao, ja na ordem de exibicao
-- (@OrderBy sortOrder em PortfolioSection.items) e FK section_id.
create index if not exists idx_portfolio_section_items_section_sort
    on _portfolio_section_items (section_id, sort_order);
