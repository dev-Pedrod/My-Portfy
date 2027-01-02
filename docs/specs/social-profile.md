# Spec — perfil público social

- Front: `/u/:username`. Clicar em nome/avatar de autor, menção ou
  resultado de busca de usuário leva ao perfil, não direto ao
  portfólio. O portfólio continua em `/p/:username`, acessível pelo
  botão "Ver portfólio" do perfil; o endereço legado `/:username`
  redireciona para ele só quando o segmento pode ser username de
  verdade — formato e comprimento válidos (a régua do cadastro,
  3 a 16, via `validateUsername`) e não reservado. Fora disso
  (reservado, fora do formato ou fora do comprimento, ex.: `/ab`
  ou 17+ caracteres) cai na página 404 padrão, sem consultar a API
  (#965). O segmento é aparado uma vez e a decisão e o redirect
  usam esse mesmo valor: URL artesanal com espaço codificado nas
  pontas (`/abc%20`) redireciona para `/p/abc`, sem levar o espaço
  adiante (#985).
- Leitura do perfil social exige login desde a #598 (401 ao
  visitante); no front, `/u/:username` é rota privada desde a
  #601. Regra da #599: rota nova nasce autenticada; pública só
  com justificativa de auth/infra ou decisão de produto
  explícita e registrada.
- `GET /users/{username}/profile` (autenticado): cabeçalho (foto, nome,
  @username, headline do portfólio, contadores de
  seguidores/seguindo/posts, `followedByMe`/`mutedByMe`/`blockedByMe`
  só da direção de quem olha, `postsVisible`, `showInteractions`,
  `isMe`, `portfolioSlug`) + 1 post recente e `hasMorePosts`
  (eram 5 até a #369, que reduziu a 1 e pôs o botão "Ver todos
  os posts" no front).
  Orçamento: 2 queries de projeção (cabeçalho + recentes).
- `GET /users/{username}/posts` (autenticado): lista completa keyset
  `(created_at, id)`, 1 query, mesma projeção do feed.
- `GET /users/{username}/activity` (autenticado): interações keyset
  `(created_at, id)`, 1 query. Tipos: `REACTION` (reagiu a post),
  `COMMENT` (comentou), `FOLLOW` (começou a seguir). Favorito,
  denúncia e bloqueio nunca aparecem.
- Atividade é gravada no momento da ação, na mesma transação, e
  removida ao desfazer (desreagir, apagar comentário, deixar de
  seguir; bloquear remove os follows e as atividades dos dois
  lados; excluir post remove as atividades dele). Backfill da V32
  com timestamps originais, idempotente. Sem UNION em leitura:
  tabela `user_activity` com índice `(actor_id, created_at desc, id desc)`.
- Privacidade: `show_interactions` nasce `true`; o dono desliga nas
  configurações (`PUT /users/me` com `showInteractions`). Desligado,
  a API retorna lista vazia para terceiros e o dono continua vendo;
  a aba some para terceiros.
- Locking otimista da própria conta (#665): `_user` tem `@Version`
  numérico (migration V49). `GET /users/me` devolve `version` no
  `UserMeResponse` (só neste DTO da própria conta; o `UserResponse`
  público nunca a carrega) e o `PUT /users/me` aceita `version`
  opcional: diferente da atual é **409 `EDIT_CONFLICT`** antes de
  qualquer mutação; ausente (cliente antigo), quem protege é o
  `@Version` no flush. No front, o conflito mantém os dados
  digitados, recarrega o "me" para atualizar a versão e avisa
  inline; fluxos que salvam o `User` fora da edição (confirmação
  de e-mail, login social, senha, foto) não enviam versão e não
  mudam de comportamento.
- "Membro desde" (#964): `GET /users/me` devolve `createdAt` da
  própria conta no `UserMeResponse` — a tela de Configurações exibe
  a data de criação a partir dele. Só neste DTO da própria conta:
  as projeções de autor e de perfil público seguem sem a data da
  conta (#925).
- Texto livre do gênero (#589): `_user.gender_description`
  (varchar 60, migration V46) guarda como a pessoa se identifica
  quando `gender = OTHER`. Cadastro e `PUT /users/me` aceitam
  `genderDescription` (trim, máx. 60); a regra mora em
  `User.normalizeGenderDescription`: fora de OTHER grava sempre
  NULL — trocar o gênero limpa o texto mesmo sem mandar o campo.
  Só o `UserMeResponse` (própria conta) devolve o campo; nenhuma
  projeção pública o carrega.
- Bloqueio: bloqueado vê cabeçalho e botão do portfólio, sem posts
  nem interações, e não consegue seguir nem interagir (a direção do
  bloqueio não é exposta, só `postsVisible=false`). Silenciado vê o
  perfil inteiro ao entrar direto.
- No próprio perfil: atalhos para editar perfil e configurações.
  Menu do autor com silenciar/bloquear (denunciar entra com a
  moderação).
- Layout do cabeçalho (#1045, redesenhado na #1107): foto à
  esquerda e, ao lado dela, uma coluna com nome, @username e os
  três contadores (seguidores/seguindo/publicações) numa linha
  só, em fontes um degrau menores — a coluna nunca quebra para
  baixo da foto, nem no celular (a foto desce um degrau e as
  fontes dos contadores também). A bio fica embaixo, em largura
  cheia. No próprio perfil o cabeçalho não tem linha de ações:
  Editar perfil e Configurações são as abas logo abaixo e o
  Editar portfólio mora no cartão de perfil do feed. No perfil
  de terceiros, Seguir e Ver portfólio ficam à esquerda na
  própria linha e o menu do autor (três pontos) vai para o canto
  superior direito do cartão, sem o círculo ao redor do botão,
  com o menu abrindo para baixo e os itens em peso normal
  (estilo único do `AuthorMenu` desde a #1140: o mesmo desenho
  vale nos cards de busca e portfólio, sem variante com círculo).
- Biografia (#1045): `PUT /users/me` aceita `biography` de até
  255 caracteres (coluna alargada pela V64; era 160). No Editar
  perfil o campo é textarea com a guarda das quebras no front:
  no máximo 3 quebras de linha no total e 1 linha em branco
  seguida — ao passar de qualquer teto (caracteres ou quebras),
  o campo segura o último valor válido. A API garante só o teto
  de caracteres; a guarda espelhada das quebras no back é
  refinamento opcional registrado na issue. Na exibição, a bio
  respeita as quebras (`white-space: pre-line`) e, se passar de
  3 linhas exibidas, é cortada no próprio texto com "…" e um
  "Ver mais" em negrito inline no fim da terceira linha; clicar
  expande a bio inteira e o "Ver mais" some.
