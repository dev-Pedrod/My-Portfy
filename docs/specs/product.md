# Spec — visão do produto

My-Portfy permite que qualquer pessoa crie um portfólio pessoal
editável e o compartilhe com a comunidade.

- **Home pública**: apresenta o produto e templates de exemplo.
- **Conta**: cadastro/login (username ou e-mail), confirmação de
  e-mail, reset de senha, perfil e configurações.
- **Portfólio genérico**: cada usuário tem o seu, editável no
  `/editor` e público em `/p/:username`. Nada de conteúdo fixo de
  exemplo no portfólio de um usuário real.
- **Comunidade (feed)**: posts com categoria, imagem, busca e
  filtros; publicar exige e-mail confirmado.
- Princípios: identidade visual própria (ver AGENTS.md), pt-BR,
  nada de feature fake, erro honesto (não prometer e-mail/upload
  que não aconteceu), tudo em planos gratuitos no deploy atual.
