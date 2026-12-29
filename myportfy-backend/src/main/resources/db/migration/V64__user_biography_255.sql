-- #1045: a biografia do perfil social sobe de 160 para 255
-- caracteres (o campo vira textarea com quebras de linha no front).
-- Alargar VARCHAR é aditivo e independente das migrations já
-- aplicadas depois desta lacuna (V65/V66): nenhum dado muda e o
-- código antigo, que limita a 160 na borda, segue válido contra a
-- coluna maior durante a transição. PostgreSQL.
alter table _user alter column biography type varchar(255);
