# Spec — #367 — Navbar em todo o app e busca sempre visível

A navbar aparece em todas as páginas, exceto portfólio público e
editor — incluindo login, cadastro, salvos e moderação. A logo leva
à Comunidade (`/feed`). A busca fica sempre visível, logado ou não,
na ordem logo, busca maior, menus com ícone e texto embaixo. O sino
de notificações é um ícone de linha cinza, sem círculo, mantido o
badge de não lidas.

No celular (até 768px, #543), a marca vira só o "M" da logo — o
glifo real recortado do próprio `logo.svg` (`logo-m.svg`, mesmos
caminhos, `viewBox` apertado no M) — e a busca continua sempre
aberta no topo, ocupando o espaço flexível entre a marca e a borda,
com o mesmo comportamento da busca do desktop. Não há botão de
lupa nem linha de busca expansível no topo do celular.

Desde a #558, criar publicação é um item de menu no mesmo padrão
dos demais: ícone "+" em cima e o rótulo "Publicar" embaixo, sem
pílula — e só aparece onde a página passa a ação de publicar (o
feed), como a pílula antiga. Menus, Publicar, sino e foto formam
um bloco só à direita, com o mesmo respiro (0.4rem) entre todos os
itens; o espaço liberado vai para a busca. O sino da navbar do
topo também é item de menu: ícone de linha com o rótulo
"Notificações" embaixo, mantidos o badge de não lidas e o painel.
Na barra inferior do celular, o item do sino se chama
"Notificações" — o mesmo nome nos dois lugares (antes era
"Avisos" na barra). O "Começar grátis" de quem está deslogado não
muda: é chamada de entrada, não item de menu.
