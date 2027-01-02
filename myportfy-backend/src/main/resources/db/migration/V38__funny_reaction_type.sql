-- A #372 adicionou FUNNY ao enum ReactionType, mas os CHECK constraints
-- criados na V5 (post_reactions) e na V6 (comment_reactions) ficaram com o
-- conjunto antigo: reagir Engraçado estourava 500 por violação de constraint.
ALTER TABLE post_reactions DROP CONSTRAINT IF EXISTS post_reactions_type_check;
ALTER TABLE post_reactions
    ADD CONSTRAINT post_reactions_type_check
    CHECK (type IN ('LIGHTNING', 'LIKE', 'CLAP', 'IDEA', 'FUNNY'));

ALTER TABLE comment_reactions DROP CONSTRAINT IF EXISTS comment_reactions_type_check;
ALTER TABLE comment_reactions
    ADD CONSTRAINT comment_reactions_type_check
    CHECK (type IN ('LIGHTNING', 'LIKE', 'CLAP', 'IDEA', 'FUNNY'));
