-- #1166: escolha de avatar da conta (biblioteca Personas ou
-- montador). Guarda o documento JSON da escolha: o id do avatar
-- da galeria ou os parâmetros do avatar montado. Sem backfill:
-- null = avatar padrão (bolinha); quem tem foto segue resolvendo
-- pela foto, na ordem foto > avatar escolhido > padrão.
alter table _user add column avatar_choice text;
