-- Biografia curta do perfil social (#368), separada da headline do
-- portfólio: o perfil em /u/:username mostra a biografia do usuário.
ALTER TABLE _user ADD COLUMN biography VARCHAR(160);
