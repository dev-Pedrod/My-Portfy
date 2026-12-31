-- Busca global sem acento: as consultas de /search passaram a casar
-- sobre a expressao translate(lower(coluna), '<acentuados>', '<base>')
-- (AccentFold, em search/infrastructure), para "atualizacao" encontrar
-- "Atualização" e vice-versa. Os indices trigram da V8 sao sobre
-- lower(coluna) e nao atendem a expressao nova; estes indices de
-- expressao sao o equivalente dela, um por coluna consultada pela
-- busca, com os mesmos literais da consulta (mudou o literal no
-- AccentFold, muda aqui). A coluna _post.description ficou de fora:
-- a busca nao casa mais nela (quem a usa e a busca do feed, sobre
-- lower(...), ja coberta pela V8/V16). Migration apenas aditiva.
create extension if not exists pg_trgm;

create index if not exists idx_search_user_username_folded on _user using gin (translate(lower(username), 'áàâãäéèêëíìîïóòôõöúùûüçñýÿ', 'aaaaaeeeeiiiiooooouuuucnyy') gin_trgm_ops);
create index if not exists idx_search_user_full_name_folded on _user using gin (translate(lower(full_name), 'áàâãäéèêëíìîïóòôõöúùûüçñýÿ', 'aaaaaeeeeiiiiooooouuuucnyy') gin_trgm_ops);
create index if not exists idx_search_post_title_folded on _post using gin (translate(lower(title), 'áàâãäéèêëíìîïóòôõöúùûüçñýÿ', 'aaaaaeeeeiiiiooooouuuucnyy') gin_trgm_ops);
create index if not exists idx_search_post_content_folded on _post using gin (translate(lower(content), 'áàâãäéèêëíìîïóòôõöúùûüçñýÿ', 'aaaaaeeeeiiiiooooouuuucnyy') gin_trgm_ops);
create index if not exists idx_search_category_name_folded on _category using gin (translate(lower(name), 'áàâãäéèêëíìîïóòôõöúùûüçñýÿ', 'aaaaaeeeeiiiiooooouuuucnyy') gin_trgm_ops);
create index if not exists idx_search_template_display_name_folded on _template using gin (translate(lower(display_name), 'áàâãäéèêëíìîïóòôõöúùûüçñýÿ', 'aaaaaeeeeiiiiooooouuuucnyy') gin_trgm_ops);
create index if not exists idx_search_template_headline_folded on _template using gin (translate(lower(headline), 'áàâãäéèêëíìîïóòôõöúùûüçñýÿ', 'aaaaaeeeeiiiiooooouuuucnyy') gin_trgm_ops);
create index if not exists idx_search_template_bio_folded on _template using gin (translate(lower(bio), 'áàâãäéèêëíìîïóòôõöúùûüçñýÿ', 'aaaaaeeeeiiiiooooouuuucnyy') gin_trgm_ops);
create index if not exists idx_search_section_title_folded on _portfolio_section using gin (translate(lower(title), 'áàâãäéèêëíìîïóòôõöúùûüçñýÿ', 'aaaaaeeeeiiiiooooouuuucnyy') gin_trgm_ops);
create index if not exists idx_search_section_text_folded on _portfolio_section using gin (translate(lower(text), 'áàâãäéèêëíìîïóòôõöúùûüçñýÿ', 'aaaaaeeeeiiiiooooouuuucnyy') gin_trgm_ops);
create index if not exists idx_search_item_title_folded on _portfolio_section_items using gin (translate(lower(title), 'áàâãäéèêëíìîïóòôõöúùûüçñýÿ', 'aaaaaeeeeiiiiooooouuuucnyy') gin_trgm_ops);
create index if not exists idx_search_item_description_folded on _portfolio_section_items using gin (translate(lower(description), 'áàâãäéèêëíìîïóòôõöúùûüçñýÿ', 'aaaaaeeeeiiiiooooouuuucnyy') gin_trgm_ops);
create index if not exists idx_search_item_subtitle_folded on _portfolio_section_items using gin (translate(lower(subtitle), 'áàâãäéèêëíìîïóòôõöúùûüçñýÿ', 'aaaaaeeeeiiiiooooouuuucnyy') gin_trgm_ops);
