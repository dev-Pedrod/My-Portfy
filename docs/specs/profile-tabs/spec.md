# Spec — #368 — Perfil do dono dentro do perfil público

`/u/:username` não tem botão Voltar. Para o dono, o perfil tem as
abas Publicações, Editar perfil e Configurações, com o card de perfil
fixo (sticky). `/profile` redireciona para a aba Editar perfil e
`/settings` para a aba Configurações. Links de perfil (menu da foto,
sidebar, cartão do feed) apontam para `/u/:username`, e Configurações
para `?aba=configuracoes`. Editar perfil é completo: foto
(trocar/remover), nome completo, username, biografia, e-mail,
nascimento e gênero. A biografia é só do perfil, separada da headline
do portfólio. O e-mail só é editável enquanto não confirmado;
confirmado, fica travado e a tela mostra apenas o status de
confirmação. O botão de portfólio do dono é "Editar portfólio",
minimalista, em contorno.
