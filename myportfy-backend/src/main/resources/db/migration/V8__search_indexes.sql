-- Busca global: índices trigram para LIKE '%termo%' nas colunas públicas
-- consultadas por /search (usuários, postagens e portfólios).
create extension if not exists pg_trgm;

create index if not exists idx_search_user_username on _user using gin (lower(username) gin_trgm_ops);
create index if not exists idx_search_user_full_name on _user using gin (lower(full_name) gin_trgm_ops);
create index if not exists idx_search_post_title on _post using gin (lower(title) gin_trgm_ops);
create index if not exists idx_search_post_content on _post using gin (lower(content) gin_trgm_ops);
create index if not exists idx_search_post_description on _post using gin (lower(description) gin_trgm_ops);
create index if not exists idx_search_category_name on _category using gin (lower(name) gin_trgm_ops);
create index if not exists idx_search_template_display_name on _template using gin (lower(display_name) gin_trgm_ops);
create index if not exists idx_search_template_headline on _template using gin (lower(headline) gin_trgm_ops);
create index if not exists idx_search_template_bio on _template using gin (lower(bio) gin_trgm_ops);
create index if not exists idx_search_section_title on _portfolio_section using gin (lower(title) gin_trgm_ops);
create index if not exists idx_search_section_text on _portfolio_section using gin (lower(text) gin_trgm_ops);
create index if not exists idx_search_item_title on _portfolio_section_items using gin (lower(title) gin_trgm_ops);
create index if not exists idx_search_item_description on _portfolio_section_items using gin (lower(description) gin_trgm_ops);
create index if not exists idx_search_item_subtitle on _portfolio_section_items using gin (lower(subtitle) gin_trgm_ops);
