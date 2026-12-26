-- #852: o contador de visualizações nasce privado.
-- O override por post guarda, na própria linha do post, a exceção
-- ao padrão da conta do autor: null segue a conta, PUBLIC mostra
-- neste post e ONLY_AUTHOR oculta neste post. A visibilidade
-- efetiva é resolvida na projeção de leitura, sem query a mais.
-- Na conta, o padrão inverte de PUBLIC para ONLY_AUTHOR e as
-- contas existentes migram juntas (decisão aprovada: quem quiser
-- público reativa na conta ou por post). Só expandir: nenhuma
-- coluna é removida e clientes antigos ignoram o campo novo.

alter table _post add column view_count_visibility_override varchar(20);
alter table _post add constraint ck_post_view_count_visibility_override
    check (view_count_visibility_override in ('PUBLIC', 'ONLY_AUTHOR'));

alter table _user alter column view_count_visibility set default 'ONLY_AUTHOR';
update _user set view_count_visibility = 'ONLY_AUTHOR';
