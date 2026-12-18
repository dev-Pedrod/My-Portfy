# Spec — portfólio genérico

- `GET /templates/me` (autenticado): portfólio do usuário; cria o
  padrão editável a partir do nome dele se ainda não existir.
- `PUT /templates/me`: salva o conteúdo completo; o dono vem sempre
  da sessão, nunca do corpo.
- `GET /templates/by-username/{username}` (público): somente
  leitura; 404 só se o username não existir (usuário novo recebe o
  padrão). Front: `/:username` com loading e 404 amigável.
- Conteúdo: displayName (obrigatório), headline (máx. 120), bio,
  photoUrl (http/https), accentColor (hex), fontes e seções
  ordenáveis (HERO/ABOUT/PROJECTS/SKILLS/EXPERIENCE/CONTACT/CUSTOM,
  máx. 20 seções/30 itens, mostrar/ocultar, itens de
  projeto/habilidade/experiência com link).
- Editor (`/editor`, alias `/test`): carrega da API, salva de
  verdade com status "Salvo/Alterações pendentes", preview ao vivo.
- "Usar este template" logado aplica preset de cor/fonte preservando
  o conteúdo; deslogado vai para o cadastro.
- Foto do portfólio hoje é por URL (upload dedicado é melhoria
  futura). Avatar padrão segue o gênero escolhido no cadastro.
