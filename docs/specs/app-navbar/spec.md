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
