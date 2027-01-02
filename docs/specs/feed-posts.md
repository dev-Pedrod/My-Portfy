# Spec — feed e posts

- Leitura de conteúdo exige login desde a #598 (`GET /posts`,
  comentários, reações, categorias e o perfil social respondem 401
  ao visitante); públicos só o detalhe (`GET /posts/{id}`) e o
  portfólio por username. Interagir (reagir, comentar, publicar)
  sempre exigiu login. **Regra para rotas novas (#599): rota nova
  nasce autenticada; pública só com justificativa de auth/infra
  (cadastro, login, recuperação de senha, confirmação, OAuth,
  health) ou decisão de produto explícita e registrada.** A primeira página do feed é servida em
  2 queries: a projeção com `reactedByMe`/`myReaction` em
  LEFT JOIN e as galerias da página em lote (#559), com
  `Cache-Control: private` (o desenho antigo de página base
  anônima cacheada saiu com o fechamento da leitura pública).
- `GET /posts` por cursor keyset `(created_at, id)` sem COUNT
  (`cursor`/`size`, resposta `content` + `nextCursor`), filtros
  combináveis: `search`/`q` (título, conteúdo),
  `categoryId`, `category` (nome exato). Projeção DTO única
  (post + autor + categorias + minha reação) em 1 query; não voltar
  a entidade + Page/COUNT + OFFSET no feed.
- Payloads enxutos (#613, regra de minimização da #593): a resposta
  do feed é só `content` + `nextCursor` (sem os campos de
  compatibilidade do Page), `PostResponse` não traz `disabledAt`,
  `CategoryResponse` não traz timestamps (só `id` + `name`) e
  `GET /categories` devolve a lista do catálogo ordenada por nome,
  sem Page/COUNT. Campo sem consumidor sai do DTO, da projeção e
  da query ao mesmo tempo. Desde a #925 o autor aninhado é o
  `AuthorResponse` enxuto (`publicId`, `username`, `fullName`,
  `profilePictureURL`, `gender` — o gênero alimenta o avatar
  padrão): nada de `createdAt` da conta nem de flags de relação
  em post/comentário/reação/notificação; a única exceção é o
  `followedByMe` do autor no feed (botão Seguir das sugestões),
  que detalhe, salvos e posts do perfil nem selecionam. As flags
  completas vivem onde há menu/botão: perfil público e busca.
  A busca é `lower(...) like '%termo%'` em título e conteúdo,
  atendida pelos índices GIN trigram (`pg_trgm`) sobre
  `lower(title)`/`lower(content)` — criados na V8 (busca global) e
  garantidos de forma idempotente para o feed na V16. O terceiro
  campo original, `description`, saiu na #326: a V36 derrubou o
  índice `idx_search_post_description` e a coluna, e o trecho das
  listagens passou a vir do conteúdo.
- Seguidores e feed Seguindo (#260): a escrita do seguir é o lote
  `POST /users/follows/batch` desde a #791 (spec própria,
  `follow-batch.md`); os unitários `PUT/DELETE
/users/{username}/follow` do desenho original foram removidos
  na #793. `GET /users/{username}/followers|following` autenticados desde
  a #598, projeção DTO keyset em 1 query. `GET /posts?scope=general|following`
  (padrão general): Seguindo exige login (401 anônimo), traz posts
  de quem sigo e os meus (fanout-on-read com EXISTS, 1 query,
  `Cache-Control: private`, sem cache compartilhado), ordenação
  sempre mais recentes. Autor do card traz `followedByMe`; botão
  Seguir/Seguindo otimista com rollback no card, na busca, nas
  sugestões e no portfólio público (contadores clicáveis com listas
  em diálogo). Segmentado Geral | Seguindo no topo do feed, estado
  na URL (`/feed?scope=following`) e preferência lembrada; anônimo
  em Seguindo vai ao login; Seguindo vazio sugere pessoas.
- Bloquear e silenciar (#264): `PUT/DELETE
/users/{username}/mute` (corpo opcional
  `{"duration":"SEVEN_DAYS"|"THIRTY_DAYS"|"PERMANENT"}`, padrão
  permanente; expiração resolvida na query, sem job) e
  `PUT/DELETE /users/{username}/block`, idempotentes, login +
  rate limit por conta, auto-bloqueio/silêncio 422, inexistente 404. Silenciar é unilateral e invisível: posts/comentários do
  silenciado somem do feed (geral e Seguindo), busca, threads e
  notificações de quem silenciou, sem desfazer follow e sem avisar;
  portfólio e post direto continuam acessíveis. Bloquear é
  bilateral: remove os follows dos dois lados na mesma transação,
  conteúdo some dos dois lados em feed/busca/threads/detalhe (404
  direto), seguir/comentar/reagir é rejeitado pela API com 403
  genérico `INTERACTION_NOT_ALLOWED`, menção não notifica e
  contadores públicos não mudam; o portfólio público continua
  visível, inclusive logado. Desbloquear não restaura follow.
  Filtros são NOT EXISTS nas PKs dentro da mesma projeção (feed 1
  query, comentários no máximo 2, notificações 1); proibido lista
  de IDs + NOT IN. Silenciar/Bloquear moram no menu do autor
  no perfil público e na barra social do portfólio, com
  confirmação — o card da publicação não tem menu (#546);
  Configurações lista silenciados/bloqueados
  (`GET /users/me/muted|blocked` keyset 1 query) com desfazer.
- Conteúdo da publicação é texto rico leve (negrito, itálico,
  sublinhado, títulos, listas, links) em formato versionado
  `rich:v1:<html sanitizado>`; texto puro antigo sem prefixo
  renderiza como parágrafos. Sanitização por whitelist no front e
  de novo no back; limite de 1500 é de texto puro.
- Categorias semeadas (Flyway V3): Geral, Tecnologia, Design,
  Carreira, Projetos, Comunidade. Post sem categoria válida cai em
  "Geral"; IDs inválidos são ignorados; edição sem categoria válida
  mantém as atuais. Categoria vem de #hashtag no texto: digitar `#`
  sugere categorias existentes, várias hashtags vinculam várias
  categorias, hashtag desconhecida é só texto e a conhecida renderiza
  como link que filtra o feed (`/feed?category=Nome`). `@usuario`
  sugere pessoas, renderiza link do portfólio e notifica a pessoa
  mencionada em publicação e comentário (tipo MENTION).
- Ler conteúdo compartilhado também exige e-mail confirmado
  desde a #600: a flag viaja na claim `ec` do access token (sem
  consulta por requisição; reflete no próximo refresh, como o
  `token_version` — e na hora quando o link de confirmação é
  clicado com a sessão aberta, que renova o access token) e o gate
  responde 403 `EMAIL_NOT_CONFIRMED` no
  feed, comentários, respostas, quem reagiu, categorias, busca e
  perfil social. Fora do gate: `/users/me`, o link de confirmação,
  o detalhe público e os dados da própria conta.
- Publicar exige e-mail confirmado: sem confirmar, 403 com
  `code: EMAIL_NOT_CONFIRMED`, sessão continua válida, front oferece
  reenvio. Nunca deslogar por isso. Editar (`PUT /posts/{id}`),
  apagar (`DELETE /posts/{id}`) e remover a imagem legada
  (`DELETE /posts/delete-image/{id}`) seguem a mesma régua
  (#1120); as operações da galeria (#559) já exigiam.
- `POST /posts` retorna 201 com o **id no corpo** e `Location`;
  imagem vai depois pela galeria (#559, abaixo) — é o único fluxo
  do composer atual (o upload legado de imagem única,
  `POST /posts/upload-image/{id}`, foi removido na #755). Se a
  imagem falhar, o post permanece sem imagem e o front avisa.
- Imagem: o arquivo original sobe sem reencodar no browser (#523,
  teto de 15MB no back); provedor plug-and-play (ver providers.md).
  No card do feed (e nas demais superfícies do card: salvos e
  posts do perfil) a foto aparece na **moldura quadrada (1:1),
  sempre no mesmo tamanho** (#829, que substitui no feed o modo
  contido da #709), com o encaixe híbrido da #857: proporção
  (largura/altura) **≥ 0,8 (4:5 ou mais larga)** → foto
  **inteira** (`contain`) sobre o fundo limpo e sólido da
  moldura (a cor da div do post, `surface`, sem borrão — #934;
  antes era o fundo da página, que no tema escuro destoava da
  div); **mais alta que
  4:5** (ex.: 9:16) → `cover` recortada no centro, como a #829
  fazia para todas. A quadrada preenche a moldura igual nos dois
  modos. **Desdobramento desktop (#924):** só acima de **821px**,
  a moldura da foto que sai inteira **abraça a proporção dela**
  (altura = largura da coluna × altura/largura, com **teto de
  85vh** — acima do teto, volta a conter com as faixas mínimas),
  porque no PC a coluna larga deixava faixas enormes no quadrado;
  a quadrada e a do ramo `cover` seguem no quadrado, e **abaixo
  de 821px nada muda** (ordem do João: apenas no PC). Na galeria,
  a moldura é uma só por post e o abraço segue a **primeira
  foto** — navegar não muda a altura. A proporção é medida das dimensões naturais no
  carregamento (a API não expõe dimensões) e, sem medida, vale
  `cover`; por isso o feed pede a derivada normal do Cloudinary
  (`c_limit`, até 1080) — a derivada quadrada (`c_fill`) chegaria
  já cortada e mediria sempre 1:1. As bolinhas do carrossel têm
  sombra escura suave para não sumir sobre a faixa limpa. No
  detalhe, a foto segue em **largura cheia na proporção natural,
  com teto de 85vh**, inteira e sem recorte (#709). Quando o teto
  segura a altura, a caixa da foto encolhe pela proporção e fica
  **centrada** na largura, com faixas iguais dos dois lados,
  nunca colada num lado só (#1149) — o mesmo remate da moldura
  do corte (#1014). Imagem
  de comentário idem: teto de altura e variantes do tamanho
  exibido. Publicação sem foto não
  exibe capa, ilustração nem espaço de mídia: card do feed, modal,
  busca e seção Publicações do portfólio mostram só texto (categoria
  continua acessível no topo do card).

## Composer: galeria abaixo do texto, em faixa (#522, #560, #851)

- A imagem anexada aparece numa **prévia abaixo do campo de
  conteúdo**, na ordem de leitura do post publicado (texto →
  fotos → rodapé) desde a #851 — antes ela abria no topo do
  modal, acima do título e do conteúdo (#522). A prévia guarda a
  proporção natural da foto, com cantos arredondados (no feed ela
  entra no quadrado 1:1 da #829), com a remoção pelo botão padrão
  sobre a imagem. Some a caixinha tracejada com miniatura e nome
  do arquivo.
- **Não há ajuste de recorte no fluxo de post** (a etapa de
  recorte saiu com a #709 e os campos foco/escala saíram da API
  na #751): a foto aparece como é na prévia; no feed, a moldura
  quadrada mostra a foto inteira de 4:5 para cima e só recorta
  no centro o retrato mais alto (#857). O ajuste
  por gestos (`card-crop`) segue existindo só nos cards do
  portfólio (#519).
- Ao publicar: o upload usa `POST /posts/{postId}/images` (#559),
  que devolve a imagem criada com o `publicId`. Na edição, trocar
  a foto sobe a nova primeiro e remove a antiga da galeria em
  seguida, como limpeza (se a remoção falhar, a troca se completa
  numa próxima edição); remover a foto tira a capa da galeria
  pelo `publicId` (post antigo carregado sem a galeria cai no
  fluxo legado de imagem única, que esvazia a galeria pelo
  `DELETE /posts/delete-image/{id}`).
- **Exibição**: a capa do post (feed, salvos, perfil) é a foto da
  posição 0 na **moldura quadrada (1:1)** (#829), com o encaixe
  híbrido da #857 (inteira de 4:5 para cima sobre o fundo limpo;
  `cover` no retrato mais alto) — no **desktop** (acima de
  821px) a moldura da foto inteira abraça a proporção dela, com
  teto de 85vh (#924); no detalhe ela vai em **largura
  cheia na proporção natural, com teto de 85vh** — o clique na
  capa segue abrindo o detalhe.
- O campo de título **não tem mais o rótulo "Título (opcional)"**:
  fica só o placeholder "Título" (o nome acessível do campo segue
  "Título", via `aria-label`).
- Só o autor (ou ADMIN) edita/deleta o próprio post/imagem.

## Pacote do composer: conteúdo opcional e o invariante do post (#1042)

- **Conteúdo é opcional**: post só com foto, só com título ou só
  com texto é válido. `content` ausente, vazio, só espaços ou só
  marcação sem texto puro **normaliza para `null`** na criação e
  na edição (`PostPreparation`) — nunca string vazia no banco, e
  a resposta omite a chave (`NON_NULL`); os contratos de forma
  "só foto" (`post-detail-photo-only`, `feed-page-photo-only`,
  #927) travam essa forma. Sem migration: a coluna já aceitava
  nulo. O teto de 1500 caracteres de texto puro segue valendo
  para conteúdo presente.
- **Invariante**: um post nunca fica totalmente vazio — título,
  texto ou foto, ao menos um. A **criação aceita** o post vazio
  (as fotos sobem depois, em chamadas separadas); a **edição
  barra** o esvaziamento total com **422 `POST_EMPTY`** ("A
  publicação está vazia."), e **remover a última foto** de um
  post sem título nem texto (galeria ou fluxo legado de imagem
  única) barra com o mesmo 422. A edição é full-state: conteúdo
  ausente/vazio no corpo é texto esvaziado, gravado como `null`
  quando o post tem foto ou título.
- **Limpeza diária**: post totalmente vazio com mais de 24h é
  acidente de upload abandonado e sai na varredura
  (`EmptyPostCleanupJob`, 03:45; `PurgeEmptyPosts`), pelo mesmo
  caminho da exclusão manual (some o post e as atividades dele).
- **Composer (front)**: no celular (≤820px) o cabeçalho do modal
  é fixo (sticky) e a barra de rolagem do modal some; a barra de
  formatação vai **em cima** do texto, colada na linha do título
  e sem traço de divisão — e o rodapé (Foto/Publicar) também
  perde o traço. O controle de visibilidade do contador (#853)
  vira um **chip compacto na linha do autor** (olhinho do estado
  efetivo, sem setinha, sem borda e sem fundo em repouso), abrindo o
  mesmo painel de três estados. No hover ganha fundo leve e no foco por
  teclado mostra o contorno de foco (#1177). O estado atual fica no nome acessível
  (`Contador de visualizações: <opção>`) e num tooltip no mesmo
  balão claro do contador do post, exibido no hover e no foco por
  teclado; o chip mantém alvo de toque de pelo menos 44px. Vale
  para criar e editar publicação, no celular e no computador.
  **Contadores de caracteres** no canto dos campos:
  `n/50` no canto inferior direito do título, sobre a divisória,
  e `n/1500` sobreposto no canto inferior direito do texto, sem
  margem extra. Publicar **totalmente vazio é barrado no front**
  com o aviso amarelo "A publicação está vazia." (pílula
  `warningSurface`, texto navy), sem chamada à API; o aviso some
  a qualquer alteração.

## Galeria de imagens da publicação (#559)

- Tabela `post_image` (migration V45): `post_id` FK com cascade,
  `image_url`, `position` com unique `(post_id, position)`, mais
  as colunas da classe base. (A V45 também criou
  `image_focus_x`/`image_focus_y`/`image_scale` do antigo recorte;
  as colunas seguem na tabela, mas nada lê nem escreve nelas
  desde a #751.) Backfill: cada post com `imageurl` ganha a linha
  da posição 0. `_post.imageurl` segue como **capa denormalizada**
  (a URL da posição 0), atualizada em toda operação que muda a
  posição 0 — adicionar, remover e reordenar mantêm a capa em
  sincronia, e as projeções existentes não mudam.
- **Adaptação de identificadores (diretriz publicId):** a imagem
  nasce com `public_id` uuid; as respostas expõem `publicId`
  (nunca o id sequencial) e o `DELETE` endereça a imagem
  pelo `publicId`; o corpo do reorder carrega os `publicId`s. As
  rotas seguem aceitando só o `publicId` do post (número é 404).
- Endpoints (login + e-mail confirmado, só o autor; remover aceita
  também ADMIN, como o delete legado):
  - `POST /posts/{postId}/images` (multipart `file`) adiciona no
    fim da galeria e responde 201 com a imagem. **Teto de 5
    imagens por post**: a 6ª é 422 `POST_IMAGE_LIMIT_REACHED`,
    imposto no back dentro da transação (linha do post travada).
  - `DELETE /posts/{postId}/images/{imageId}` responde 204,
    recompacta as posições e promove a próxima foto a capa quando
    a removida era a posição 0; o arquivo sai do storage se não
    houver outra referência.
  - `PUT /posts/{postId}/images/order` com
    `{"imageIds": [publicIds...]}` exige o **conjunto exato** das
    imagens do post (senão 422 `POST_IMAGE_ORDER_MISMATCH`) e
    aplica a nova ordem numa transação única; responde 200 com a
    galeria já ordenada.
- Formatos: os mesmos do upload de post da #523 (arquivo original,
  teto 15MB, magic bytes) e, desde esta issue, **GIF aceito com os
  bytes originais, sem reencodar** — mesmos limites do GIF de
  comentário (5MB e 1600px no maior lado, lidos do cabeçalho).
- Leitura: `PostResponse` ganha `images` (ordenadas por
  `position`, cada uma com `publicId`, `url` e `position`);
  `imageUrl` (= capa) é mantido. Feed, detalhe, salvos e
  posts do perfil carregam as galerias da página em **uma query
  em lote** (`post_id IN (...)` ordenada) — orçamento do feed:
  2 queries (projeção + lote). A atividade do perfil
  (`postsByIds`) não carrega galeria.
- Fluxo legado de imagem única: o upload legado
  (`POST /posts/upload-image/{id}`) foi removido na #755; resta o
  `DELETE /posts/delete-image/{id}`, que **esvazia a galeria
  inteira** — assim `imageurl` e `post_image` nunca divergem.
- Expurgo (retenção e exclusão de conta) coleta as URLs também de
  `post_image` e apaga as linhas da galeria do usuário; a checagem
  de referências da limpeza de imagens considera `post_image`.

## Várias fotos no composer e carrossel na exibição (#560)

- **Composer (criar e editar)**: o botão Foto e o tile "+" da faixa
  aceitam vários arquivos de uma vez, até o **teto de 5** fotos (o
  back impõe o mesmo); o que passa do teto nem entra na lista. GIF
  vale em qualquer posição, com os limites dele (5MB e 1600px no
  maior lado, validados no front e no back, sem reencodar).
- **Inserção com arquivo no campo de texto (#968)**: colar uma
  imagem/GIF com o campo focado — ou o GIF entregue pelo teclado
  do celular, que o navegador entrega ao campo como um colar com
  o arquivo — anexa pelo **mesmo caminho do botão** (mesmos
  limites de GIF, mesmo teto de 5, mesma prévia/remoção): o
  editor entrega os arquivos da inserção à superfície pelo
  callback `onPasteFiles` e consome o evento, sem deixar o
  arquivo virar texto nem o HTML que às vezes acompanha a imagem
  copiada entrar no corpo. Colar texto/HTML segue sanitizado
  como sempre. O aceite é do campo, não do contêiner: vale onde
  o editor estiver, sem depender de o evento borbulhar até um
  ancestral com handler.
- A **prévia grande é a da foto selecionada** e fica abaixo do
  texto, com a faixa logo em seguida (#851), na proporção
  natural dela (#709): a foto aparece como é na prévia; no feed
  ela entra no quadrado 1:1 da #829. O ajuste de exibição da
  foto (enquadramento do feed e corte do post aberto) abre pelo
  botão **Ajustar** da prévia — ver a seção da #1014.
- **Faixa de miniaturas** sob a prévia, com todas as fotos: a
  primeira tem o selo **"Capa"**; o × remove a foto; o tile "+"
  adiciona até o teto; clicar seleciona a foto da prévia; o contador
  "N fotos" fica à direita. **Arrastar reordena de verdade**: a
  miniatura segue o dedo/mouse elevada, as vizinhas abrem espaço ao
  vivo e a ordem só confirma ao soltar; a seleção acompanha a foto
  movida e o selo "Capa" vai para a nova primeira.
- **Publicar (criação)**: as fotos sobem **em sequência, na ordem
  da faixa** (`POST /posts/{postId}/images` um a um, com progresso
  "Enviando foto N de M") — a ordem de chegada já é a ordem
  escolhida, sem chamada de reordem. Falha de um arquivo não perde
  os outros.
- **Salvar (edição)**: a galeria sincroniza com a API da #559 na
  ordem segura — primeiro as **remoções** (liberam o teto e o
  conjunto exato da reordem), depois os **uploads** das fotos novas
  em sequência, e uma **reordem** (`PUT .../images/order`) com o
  conjunto final só se a ordem mudou. Post antigo sem galeria
  carregada segue o fluxo legado de imagem única.
- O **X de fechar do composer** (criar e editar) segue o padrão do
  X da visualização do post: só o ×, sem círculo, cinza com hover
  navy. Os outros modais seguem com o X compartilhado.
- **Exibição (feed e publicação aberta)**: post com mais de uma
  foto mostra **uma por vez**, no mesmo tamanho da capa de hoje —
  nada de grade. **Setinhas** nas laterais passam a foto ali mesmo,
  sem abrir o post (voltar só aparece a partir da segunda foto;
  avançar some na última). **Arrastar para o lado** também passa: a
  foto acompanha o gesto com a vizinha aparecendo na borda,
  soltando a partir de ~25% da largura — ou com um flick rápido,
  mesmo mais curto — encaixa na seguinte/anterior, um gesto nunca
  pula duas fotos, e nas pontas o arrasto tem resistência (#845);
  o gesto que o navegador assume para rolar a página na vertical
  não troca a foto; arrastar **não** abre o
  post — tocar sem arrastar abre, como hoje. **Selo discreto** no
  canto com a posição e o total (ex.: 2/5). A publicação aberta usa
  o mesmo formato, em tamanho maior.
- No card (feed, salvos, perfil) cada foto entra no quadrado
  1:1 da capa com o encaixe híbrido da #857 (inteira de 4:5 para
  cima sobre o fundo limpo da moldura; `cover`, recortada no
  centro, no retrato mais alto que 4:5) — no **desktop** a
  moldura (uma só por post) abraça a proporção da **primeira
  foto** quando ela sai inteira, com teto de 85vh, sem mudar de
  altura ao navegar (#924); no detalhe
  cada foto aparece **inteira, na proporção natural dela**
  (#709) — salvo o corte salvo da #1014, cuja moldura acompanha
  a foto exibida (ver a seção dela). Post de **1 foto**:
  exatamente como hoje, sem setas nem selo.
- Ações da publicação (#546): não há botão de três pontinhos nem
  menu de opções, no feed nem na publicação aberta (o topo do
  detalhe fica só com o X de fechar). Na linha de ações, depois do
  botão de salvar: publicação de outra pessoa mostra o ícone de
  bandeira, que abre direto o diálogo de denúncia (visitante sem
  login é levado ao login); a própria publicação mostra lápis
  (editar, no modal de edição de sempre) e lixeira (excluir, na
  confirmação de sempre, com hover em vermelho suave), no mesmo
  padrão dos ícones de ação do comentário. Bloquear e Silenciar
  não moram no post: são ações sobre a pessoa, no perfil do autor.
- No celular (até 820px), o feed abre direto nas abas (Geral/
  Seguindo e ordenação) e no composer: o cartão do perfil **não
  aparece** no feed (#974), nem na variante de quem está logado
  nem no convite ao visitante (Entrar/Criar conta) — o componente
  nem monta nesse corte. Os destinos do cartão seguem a um toque
  no menu (drawer): Meu portfólio, Perfil, Salvos e
  Configurações. No desktop o cartão lateral não muda.
- No celular (até 820px), a barra de abas **encosta na navbar**:
  sem faixa do fundo da página entre as duas — nem o respiro do
  topo do contêiner do feed nem o respiro interno do topo da
  coluna valem nesse corte (#1016). No desktop o respiro do
  cartão não muda.

## Ajuste da foto: enquadramento do feed e corte do post aberto (#1014)

Cada foto da galeria tem **dois ajustes independentes**, definidos
pelo autor no composer e aplicados só na exibição dela:

- **Enquadramento do feed** (sem migration nova): reaproveita as
  colunas da V45 em `post_image` — `image_focus_x`/`image_focus_y`
  (fração 0..1, padrão 0.5) e `image_scale` (1..4, padrão 1). É o
  ponto da foto que fica no centro da moldura do card e o zoom
  sobre ele.
- **Corte do post aberto** (migration **V63**): quatro colunas
  anuláveis `detail_crop_x/y/width/height` (frações da foto) — as
  quatro juntas ou as quatro nulas (check no banco); x,y em 0..1,
  width,height em 0.1..1, e o retângulo não estoura a foto
  (x+width ≤ 1, y+height ≤ 1). Sem corte, o post aberto mostra a
  foto inteira como sempre.

**API**: `PATCH /posts/{postPublicId}/images/{imagePublicId}/frame`
com `{focusX, focusY, scale, detailCrop: {x, y, width, height} | null}`
— só o autor do post (403 aos demais), fora das faixas é **422**
(Bean Validation no corpo; o retângulo que estoura a foto é 422
com o código `POST_IMAGE_FRAME_INVALID`), post ou foto
desconhecidos são 404, e `detailCrop: null` **limpa** o corte. As
respostas que já trazem imagens do post (feed, detalhe, perfil,
salvos) passam a incluir `focusX`, `focusY` e `scale` em cada
imagem e, **só quando há corte**, `detailCropX/Y/Width/Height`
(`NON_NULL`) — consumidor: a renderização do feed e do post
aberto; os contratos da guarda (#927) ganham as chaves no mesmo
movimento. Nenhuma query nova: as colunas entram na projeção que
já lê a galeria, dentro dos orçamentos vigentes.

**Editor** (botão **Ajustar** na prévia de cada foto do composer,
criar e editar; folha no celular, diálogo no desktop): duas abas
independentes, **"No feed"** e **"Post aberto"**; a aba da outra
exibição mostra um **pontinho** quando ela tem ajuste próprio.
**Restaurar** volta só a exibição ativa ao padrão; **Pronto**
confirma; fechar sem mexer **não marca** a foto como ajustada
(o composer compara o ajuste em edição com o salvo e só chama o
PATCH das fotos que mudaram, **depois** do upload/reordenação da
galeria, no criar e no editar — falha do PATCH segue o padrão da
#790: erro inline, modal aberto, salvar de novo retoma só o que
falta). A capa legada (post antigo sem galeria) não tem ajuste.

- **Aba "No feed"**: prévia na moldura vigente do feed (quadrado
  1:1 com o encaixe híbrido da #857); arrastar escolhe o trecho
  (o foco anda ao contrário do gesto), pinça aproxima/afasta
  (no desktop, a roda do mouse sobre a prévia também) e o
  controle **Zoom** (1×–4×) é a alternativa aos gestos.
- **Aba "Post aberto"**: a foto inteira com o retângulo de corte
  sobre o exterior escurecido; arrastar por dentro move, os
  **cantos** redimensionam para qualquer formato, a pinça escala
  o retângulo em volta do centro dele. Chips: **Original** (sem
  corte), **Livre**, **1:1**, **4:5**, **3:2**, **16:9** — os
  formatos aplicam o maior retângulo daquele formato, centrado,
  e travam a proporção ao redimensionar pelos cantos. O corte
  **não** é limitado ao quadrado do feed.

**Rework do editor no celular (#1020, e #1019)**: no celular o
editor inteiro cabe na folha sem rolar — os palcos têm teto
derivado da viewport (`dvh`): o quadrado do feed encolhe pelo
que sobra depois da casca, e o palco do corte limita a largura
pela altura disponível e pela proporção da foto, de modo que
foto alta aparece inteira, com alças, chips e **Restaurar**/
**Pronto** sempre visíveis; os gestos sobre a foto servem só ao
ajuste. A prévia da aba "No feed" usa o encaixe da exibição de
verdade (#1019): sem ajuste, a regra híbrida da #857 pela mesma
função (`feed-image-fit`), não um `cover` fixo. O botão
**Ajustar** sobre a prévia é controle sobre foto: tokens de
mídia da casa (`onMediaBadge`/`onMedia`), iguais nos dois
temas. E o composer nunca reinicializa uma edição em curso:
o detalhe fresco que chega depois que o usuário mexeu em
qualquer campo só atualiza a versão do locking otimista —
antes, a chegada tardia apagava o ajuste não salvo e o corte
"não refletia" ao salvar. Se a versão do detalhe tardio
**diverge** da versão de partida (a do cartão que abriu a
edição), o post mudou em outro lugar durante a abertura: a
versão nova vale para o próximo salvar, mas o autor recebe o
mesmo aviso de conflito do caminho do 409 (#665) — promover a
versão em silêncio faria o salvar sobrescrever a edição mais
nova sem aviso (#1029).

**Gestos de toque e prévia do composer (#1020, 2ª causa
raiz)**: provado por vídeo no iPhone que o arrasto continuava
sem efeito — a cadeia de salvamento estava íntegra; a quebra
era o primeiro elo. Os palcos do editor escutavam **só Pointer
Events**, cuja única defesa contra o navegador roubar o gesto
era o CSS `touch-action: none` — no Safari do iOS o navegador
assume o gesto mesmo assim: dispara `pointercancel` após o
`pointerdown` e os movimentos nunca chegam, então foco e
retângulo só mudavam por chips e slider (e, sem divergência
entre o ajuste em edição e o salvo, o salvar pulava o PATCH
por desenho). A regra agora: **o dedo tem caminho próprio** —
listeners nativos de toque não-passivos nos dois palcos
(`touchstart`/`touchmove` com `preventDefault`, `touchend`/
`touchcancel`), alimentando a **mesma** máquina de gestos do
ponteiro; o fluxo de ponteiro atende mouse e caneta e **ignora
`pointerType: 'touch'`**, para o mesmo dedo não dirigir duas
vezes. A geometria é uma só (núcleo de pontos crus em
`feed-image-frame` + máquina do editor). E a **prévia do
composer reflete o ajuste**: com enquadramento de feed, ela
assume a moldura do feed (quadrado, `cover`) e o mesmo estilo
da exibição (`feedFrameStyle` sobre `resolveFeedFrame`) — o
autor volta do editor e vê o ajuste aplicado; sem ajuste, a
prévia segue a foto inteira na proporção natural, e o corte
do post aberto não entra nela (é da outra exibição).

**Exibição**: editor e exibição usam a **mesma matemática**
(`feed-image-frame.ts`: foco/escala → estilo, gesto → foco,
retângulo ↔ formato, mover/redimensionar/escalar o corte,
estilo do post aberto cortado). Sem ajuste salvo, feed e post
aberto renderizam **exatamente como antes** da feature. Com
enquadramento salvo, a foto do card entra em `cover` com o foco
como `object-position`/origem e o zoom como escala (no desktop,
a foto com enquadramento não usa o abraço de proporção da #924:
a moldura é o quadrado). No post aberto, foto única com corte
mostra **só o retângulo**, numa moldura com o formato do corte
e o teto de 85vh de sempre; no carrossel do post aberto o corte
é **por foto** e a moldura acompanha a foto **exibida** (a
proporção dela, natural ou do corte) — neste ponto a regra da
#560 ("a moldura segue a primeira foto") vale só para o card do
feed. **Exceção (#1109):** no post aberto em duas colunas do PC a
foto entra **inteira** no palco — o corte do detalhe clássico
não se aplica lá (ele é do layout de uma coluna); no celular o
corte continua valendo.

## Post aberto em duas colunas no PC (#1109)

Acima de 820px, o post aberto muda de forma; **até 820px nada
muda** (vale o detalhe de sempre, com a top bar da #1037; a
emenda da #1108 dessa barra está na seção seguinte a esta):

- Post **com foto** abre num modal de **tamanho fixo** (118rem ×
  86rem, limitado pela viewport), o mesmo para foto alta, larga
  ou quadrada e de um post para o outro. À esquerda, o **palco**
  (fundo `background` do tema: `#FCFCFC` no claro, o fundo escuro
  no dark); à direita, a **coluna de conversa** de 40rem com os
  componentes de sempre: cabeçalho do autor (o X de fechar fica
  no canto superior direito da coluna), texto, a barra de ações
  atual (o autor tem olho/lápis/lixeira no lugar da bandeira e
  nunca denuncia o próprio post) e os comentários.
- No palco a foto entra **inteira, sem corte**, encaixada pela
  largura ou pela altura; os controles moram **sobre a foto**,
  abraçando a imagem (não o palco): contador de posição (1/5) no
  canto superior direito, **bolinhas dentro da foto no estilo do
  feed** (ativa = pílula branca `onMedia`; substituem as bolinhas
  abaixo da foto da #1037 — neste layout pela #1109 e, desde a
  #1148, também no detalhe do celular: a variante abaixo da foto
  não existe mais em nenhum lugar), setas anterior/
  próxima nas bordas da foto, **só contorno branco** com sombra
  leve, sem círculo nem fundo, e o selo de visualizações no canto
  inferior direito, só para quem pode ver o contador.
- Na coluna, **só a lista de comentários rola**, com **barra
  fina visível** ao lado; a divisória atual da seção de
  comentários fica fixa no topo da área de rolagem e o campo de
  comentar fica **ancorado no rodapé da coluna**, sempre visível
  (sem o composer sticky do detalhe clássico). O comentário é o
  `CommentItem` de sempre, sem mudanças.
- Post **sem foto não abre** no PC: o clique no feed ou em
  qualquer lista não navega (o título nem é botão e o cursor não
  vira mãozinha sobre o post; botões e links internos mantêm o
  cursor deles) e o post é lido e comentado no próprio feed. O
  **link direto** (`/post/:id`) de post sem foto no PC cai no
  **feed, na posição do post** (a FeedPage rola até ele via
  `scrollToPostId`), sem abrir detalhe. No celular, post sem
  foto abre como sempre.

## Top bar do post aberto no celular (#1037, emenda #1108)

No celular (até 820px), o post aberto tem a barra superior da
#1037: seta de voltar no bloco de 64px à esquerda, título
"Publicação" centrado em Montserrat peso 400, bloco direito
vazio para equilibrar, e a divisória fina logo abaixo da
barra. Pela emenda da #1108 (João, 2026-12-29), a barra é
**colada no topo e nas laterais da tela, sem padding** (o
respiro do protótipo da #1037 fazia a barra parecer flutuando
dentro do diálogo) e ficou **mais baixa: 46px de altura
total**, somando o botão Voltar de 45px (o maior alvo de toque
que cabe na barra, acima do mínimo de 44px) e o 1px da
divisória. A barra acompanha a rolagem (sticky) e o detalhe
rola como sempre. No PC a barra não existe: vale o modal da
#1109, com o X na coluna de conversa.

## Edição com locking otimista e regime de contadores (#665)

- `Post` tem `@Version` numérico (migration V49, coluna `version`
  em `_post`). A edição (`PUT /posts/{publicId}`) aceita `version`
  opcional no corpo: a versão que a tela de edição carregou. Se
  difere da atual, **409 `EDIT_CONFLICT`** sem tocar em nada; sem
  `version` no corpo (cliente antigo), a edição segue e o
  `@Version` protege no flush — corrida que só aparece no flush
  também vira 409 `EDIT_CONFLICT` no handler global.
- A `version` sai da API só onde a edição precisa: na resposta do
  `PUT` (a versão nova) e no detalhe (`GET /posts/{publicId}`)
  somente quando quem lê é o autor. Feed, salvos e perfil não a
  expõem (a projeção nem a seleciona).
- Front: o modal de edição abre buscando o detalhe (conteúdo e
  versão atuais); no 409 `EDIT_CONFLICT`, o modal fica aberto com
  o texto digitado, recarrega só a versão e mostra aviso inline de
  que salvar de novo grava por cima da versão atual.
- **Regime de contadores**: `reactionCount`/`commentCount` do post
  (e `reactionCount` do comentário) são `updatable=false` na
  entidade — o flush de uma edição nunca escreve contador. A
  escrita é só dos updates atômicos dos repositórios de interação
  (`reactionCount = reactionCount + :delta`); a leitura segue na
  projeção/coluna de sempre. É o mesmo regime dos contadores da
  #621 (`view_count`/`engagement_score`).

## Prévia do texto do post no card (#1064)

- No card (feed, salvos, perfil), o texto do post aparece cortado
  numa prévia de **3 linhas**; no detalhe, sempre inteiro.
- O botão **Ver mais** só aparece quando o corte esconde texto de
  verdade: o texto é candidato com **60+ caracteres** de texto
  puro, mas quem decide é a medida do bloco cortado
  (`scrollHeight > clientHeight`). Texto que cabe nas 3 linhas —
  comum no computador, de coluna larga — aparece inteiro, sem
  botão, mesmo passando de 99 caracteres (a regra antiga era só
  a contagem, com corte de 4 linhas). Expandido, o botão vira
  **Ocultar** e recolhe de volta à prévia.

## Interação: reações e comentários

- Barra de ações do post (#1066): reações e comentários ficam à
  esquerda; Salvar, Denunciar e, no post do próprio autor, as ações
  dele (visibilidade do contador, editar e excluir) ficam no grupo
  da direita (`RightActions`, `margin-left: auto` sobre a linha com
  `flex: 1`), colados no canto direito do cartão. Todo botão da
  barra tem tooltip (`title`): Reagir/Remover reação, Ver quem
  reagiu, Comentários, Salvar/Remover dos salvos, Denunciar
  publicação e as ações do autor.
- Reações: desde a #855 a reação é **qualquer emoji** — o banco
  guarda o próprio grafema canonizado (validação e canonização no
  `ReactionEmoji`, migration V58; o desenho completo está em
  `reaction-batch.md`). Os cinco antigos (❤️ ⚡ 👏 💡 😂) viraram a
  barra rápida padrão do front — a exceção aprovada à regra de
  ícones, só nas reações. Uma reação por usuário/post (trocar
  substitui, contador não muda). A escrita é pelo lote
  `POST /posts/reactions/batch` (estado desejado por alvo,
  idempotente; #787 — os endpoints unitários de reação saíram na
  #789); `GET /posts/{id}/reactions` lista quem reagiu (cursor),
  com os grupos do post e filtro por grupo (#855). Feed traz
  `reactionCount`, `reactedByMe` e `myReaction` (o meu emoji;
  1 query por página).
  Contador desnormalizado em `_post.reaction_count`, incremento atômico.
  Contador zero é escondido na UI; visitante clicando vai para o login.
  Ao lado do contador (post e comentário) aparece o resumo
  agrupado das reações (`reactionSummary`: emoji + contagem por
  grupo, contagem desc, agregado na mesma query de projeção do
  feed/comentários, sem N+1), estilo LinkedIn.
  As respostas do lote (item aplicado, post e comentário)
  também trazem `reactionSummary` já refletindo a mutação: é a
  fonte autoritativa do resumo no front, para o grupo
  removido/trocado não continuar aparecendo.
  Comentário exibe o tempo relativo (`createdAt`, mesmo
  `timeDifference` do post) ao lado do autor.
  Escolher outro emoji é por hover estilo LinkedIn (bandeja sobre
  o botão, com tolerância de mouse), foco de teclado ou toque
  longo no mobile — sem setinha de expandir; vale para post e
  comentário. Desde a #854 a bandeja traz os recentes do usuário
  e o "+" do picker completo, e o "quem reagiu" abre a folha de
  grupos (detalhe em `reaction-batch.md`). O contador de quem
  reagiu é botão separado, sem conflito com a bandeja.
  Reagir no próprio post é permitido, mas não notifica. Exige e-mail
  confirmado, como publicar.
- Comentários com respostas: `GET/POST /posts/{id}/comments`,
  `GET .../{commentId}/replies`, `PUT/DELETE .../{commentId}`.
  Adjacency, soft delete com placeholder
  mantendo filhos, contador `comment_count` só de visíveis, paginação
  por cursor, raízes mais antigas primeiro, limite de 2000 caracteres,
  edição livre só do autor, apagar autor, ADMIN ou autor do post
  (moderação no próprio post). Exige e-mail confirmado para comentar.
  **Fio plano (#606):** responder nunca cria nível novo — a coluna
  `root_id` (V47, com backfill recursivo dos fios legados) guarda a
  raiz do fio, `parent_id` guarda só quem foi respondido e `depth`
  congela em 1 nas escritas novas. `GET .../{commentId}/replies`
  devolve o fio inteiro plano (raiz inclusive) por `root_id`, em
  `(created_at, id)` com cursor keyset, 1 query por página; a
  resposta traz `replyTo` {username, publicId do respondido} e a
  lista de raízes não traz mais respostas aninhadas — só o
  `replyCount` do fio (orçamento da página de comentários: 1 query).
  A coluna `path` (caminho materializado do modelo em árvore) foi
  removida na #957 (V60, com o índice `idx_comments_post_path`):
  seguia escrita na criação e nunca era lida — o fio se resolve por
  `root_id`/`parent_id`/`created_at`.
  **Exibição plana (#607):** o front mostra dois níveis no máximo —
  a raiz e todas as respostas num único nível recuado, em ordem
  cronológica, acompanhadas só pela linha vertical do fio (sem
  curva). "Ver mais respostas" carrega o fio pelo endpoint plano
  (que devolve a raiz junto; o front a descarta do bloco). A
  menção que abre cada resposta vem da projeção (`replyTo`), como
  link para o perfil do respondido; o prefixo automático gravado
  no conteúdo não se repete na tela. Responder (raiz ou resposta)
  abre o composer no mesmo nível, logo abaixo do comentário
  respondido, com o contexto "Respondendo a @usuario" — o front
  não prefixa menção ao enviar, quem prefixa é o back. Ações do
  comentário em uma linha só, junto da reação: Responder em texto
  cinza discreto (destaque menta suave ao abrir) e Editar/Apagar/
  Denunciar em ícones de linha (lápis, lixeira com hover vermelho,
  bandeira), alvo de toque de 3.6rem. A linha de ações nunca quebra:
  no celular os espaçamentos e a largura dos ícones apertam para
  caber tudo numa linha só, inclusive na resposta própria reagida,
  que é a linha mais cheia (#643). Apagar comentário pede
  confirmação no diálogo do produto (`ConfirmAction`, o mesmo da
  exclusão de publicação): o DELETE só sai depois do confirmar.
  Nenhuma confirmação do front usa popup nativo do navegador
  (`window.confirm`/`window.alert`) — é sempre o diálogo do produto.
  Responder registra a **menção real automática** ao autor
  respondido (`@username` prefixado ao conteúdo, pelo mesmo caminho
  das menções digitadas, sem duplicar se o texto já o menciona).
  **Removido não expõe o autor (#634):** comentário com
  `deleted: true` sai só com o necessário ao placeholder e ao fio
  (`publicId`, `postPublicId`, `parentPublicId`, `depth`,
  `createdAt`, `deleted`, `replyCount`) — `author`, `content`,
  `imageUrl` e `editedAt` nulos e reações zeradas, na leitura
  (raízes, fio e prévia) e nas respostas de escrita. Resposta a
  comentário removido sai sem `replyTo` e sem o prefixo de menção
  automática no conteúdo exibido (o conteúdo gravado não muda):
  nada no payload identifica quem escreveu o comentário removido.
  No front, o placeholder "Comentário removido" é neutro — sem a
  foto de quem escreveu.
  **Removido só aparece sustentado por resposta viva (#803):**
  comentário removido entra na leitura (raízes recentes/relevantes
  e fio) só se tiver resposta viva de quem lê — viva = não removida
  e não oculta para aquele leitor (oculta pela moderação continua
  viva para o próprio autor). Raiz olha o fio inteiro (`root_id`);
  resposta olha quem a respondeu (`parent_id`). Sem resposta viva,
  o removido some da lista. O `replyCount` da raiz conta só
  respostas vivas.
  **A exclusão espelha a régua no cliente (#1011):** ao apagar uma
  raiz, o cache local aplica a mesma regra sem esperar recarregar —
  com resposta viva (o `replyCount` ou as respostas já carregadas
  no fio), a raiz vira o placeholder na forma do payload da API
  (#634) e o fio carregado fica; sem resposta viva, a raiz sai da
  lista. A mesma régua vale um nível abaixo (#1028): ao apagar uma
  resposta com filha viva já carregada no fio, ela vira o
  placeholder no cache (com o contador das filhas vivas carregadas)
  em vez de sair do fio — é a lápide que a API manteria por
  `parent_id`; sem filha viva carregada, a resposta sai do fio. O
  espelho é completo (#1018): as respostas já carregadas
  que respondiam ao comentário apagado (raiz ou resposta) perdem o
  `replyTo` e o prefixo de menção ao autor dele no cache, na mesma
  forma da API (#634) — nenhuma superfície do fio segue nomeando o
  autor removido até o recarregamento. O controle do fio do
  placeholder é rotulado ("Respostas (N)" recolhido, "Ocultar
  respostas" aberto). Apagar comentário
  também invalida as queries do feed e do detalhe do post: a
  prévia do comentário em destaque e o contador da publicação
  moram nelas e não podem seguir exibindo o comentário apagado.
  Comentários também têm reações (mesmos tipos; tabela
  `comment_reactions` espelhando `post_reactions`, um tipo por usuário).
  Ordenação `sort=recent|relevant`; relevância = reações decaindo com a
  idade (`reaction_count / (idadeHoras+2)^1.5`), calculada no banco.
  Comentário aceita imagem/GIF: upload em
  `POST /posts/{id}/comments/upload-image` (JPG/PNG/WebP/GIF até 5MB,
  magic bytes validados, GIF animado sem conversão) e `imageUrl` na
  criação; texto pode ser vazio quando há imagem. A inserção com
  arquivo no campo do comentário e no da resposta (#968) — colar
  ou a entrega do teclado do celular, que chega como um colar com
  o arquivo — anexa pelo campo (`onPasteFiles` do campo de texto),
  no mesmo fluxo do botão de anexar (1 anexo, prévia/remoção
  iguais; os limites do GIF valem no upload, como no botão).
  O campo de comentário/resposta (`MentionTextarea`) é um
  **contenteditable de texto puro**, não um `<textarea>`: no Chrome
  do Android o navegador só anuncia ao teclado (Gboard) que o campo
  aceita imagem/GIF quando o campo focado é contenteditable — num
  `<textarea>` o teclado recusa na origem ("Não é possível inserir
  este conteúdo aqui") e a entrega nem acontece. A entrega do
  teclado chega ao contenteditable como `beforeinput` nativo com
  `DataTransfer` (o `onBeforeInput` do React é sintetizado e não
  carrega o `DataTransfer`, por isso o listener é nativo) e segue
  para o mesmo `onPasteFiles` do colar; o campo mantém o
  comportamento do textarea — valor é texto puro com `\n`, colar
  rico entra como texto puro, teto de caracteres e placeholder
  equivalentes. O post precisa
  existir (404 antes de processar bytes/storage, sem upload órfão) e
  EXIF/XMP/texto embutido são removidos dos bytes antes do storage
  (segmentos APP1/COM no JPEG, chunks de metadado no PNG/WebP, sem
  reencodificar).
- Layout do feed em 3 colunas estilo LinkedIn: esquerda com perfil
  do usuário (avatar, nome, username, links pro portfólio/editor/
  perfil/configurações), centro com filtros, criar publicação e
  posts em coluna única, direita com categorias em alta (clique
  filtra) e criadores para conhecer (autores dos posts, link pro
  perfil). Responsivo: direita some abaixo de 1180px; abaixo de
  820px vira 1 coluna com o perfil em cima.
- Filtros do feed: escopo (Geral/Seguindo) à esquerda e ordenação
  (Mais recentes/Relevância) à direita, como abas de texto na mesma
  linha. No celular (≤768px) a linha é única e compacta (~3.6rem,
  fonte 1.3rem, sem quebra) e a ordenação vira um seletor compacto:
  mostra a ordenação atual com uma setinha e abre um menu pequeno
  com as duas opções e ✓ na ativa, que fecha ao tocar fora (#557).
  Trocar pelo menu é a mesma troca das abas — mesma preferência
  lembrada e mesma URL.
- Modais de post (criar/editar) e confirmação renderizam em portal
  no `body`: nunca dentro do card do post, cujo overflow/transform
  clipava o modal de edição.
- Detalhe da publicação: clicar no card (capa/título), no resultado da
  busca ou na seção de publicações abre modal grande sobre a tela atual
  na rota compartilhável `/post/:id` (fundo continua montado, rolagem
  preservada; voltar/Esc/backdrop fecha; acesso direto cai sobre o
  feed). Dentro do modal: texto completo, reações e comentários
  abertos e funcionais. Mobile em tela cheia. `GET /posts/{id}` traz
  `reactedByMe` e `myReaction` como o feed.
- Abertura instantânea a partir de lista (#858): quem abre o detalhe
  de um card (feed, salvos, perfil) leva o post que já está na tela
  no estado da navegação (`state.post`) e o modal pinta com ele na
  hora — sem load global e sem skeleton. A busca do detalhe roda em
  segundo plano mesmo assim (é ela que registra o retorno ao post e
  traz o que só o detalhe tem, ex.: a versão de edição), atualizando
  o post no lugar quando volta; se ela falhar com erro transitório
  (rede/5xx) com o post já pintado, a tela não troca pelo erro; se
  voltar 404, a publicação não existe mais (removida entre a lista e
  o clique) e a mensagem de erro vence o post do estado (#904). Sem
  post no estado (link direto,
  resultado da busca), a espera é o skeleton regional do post (#636)
  — o load global da marca nunca aparece dentro do modal.
- Nome, @username e avatar de uma pessoa são sempre clicáveis para o
  perfil público dela (`/u/:username`): autor do post, quem reagiu, autores
  de comentários/respostas, ator da notificação, resultados da busca,
  criadores para conhecer e card do próprio perfil. O clique na pessoa
  não dispara a abertura do card/modal pai e funciona por teclado com
  foco visível (componente compartilhado `ProfileLink`).
- Imagem de comentário é entregue na medida da exibição (#640): a
  exibição tem no máximo 36rem × 32rem, então a API monta na leitura
  a derivada do Cloudinary com teto de 720×640 (`c_limit`, nunca
  amplia), formato e qualidade automáticos
  (`media.application.CommentImageDelivery`), nos payloads de
  comentários — raízes, respostas, prévia do feed e resposta da
  escrita. O original fica preservado no provedor; comentário antigo
  é coberto sem migração. URL fora do Cloudinary não é transformada.
- Imagem de post é entregue na medida da superfície (#1093,
  `media.application.ImageDelivery`, mesmo mecanismo da #640): no
  feed e nas listas (salvos, posts do perfil, meus posts e resposta
  da escrita) a derivada tem teto de 1200px de largura
  (`c_limit,w_1200`); no post aberto, 2048px (`c_limit,w_2048`) —
  galeria e capa denormalizada (`imageURL`) sempre na mesma medida
  da superfície. GIF fica fora de qualquer derivada (animação) e
  URL fora do Cloudinary volta intacta (com o S3 ativo, entrega o
  original). O original fica preservado no provedor.

## Favoritar e salvos

- `PUT/DELETE /posts/{id}/favorite` idempotentes por IDs
  (`ON CONFLICT DO NOTHING`/`DELETE`), login + e-mail confirmado,
  rate limit de conteúdo. Privado: sem notificação ao autor e sem
  contador público. Post inexistente ou autor com bloqueio retorna
  404 genérico.
- `favoritedByMe` no feed, detalhe e posts do perfil via LEFT JOIN
  na projeção existente (zero query extra), mesmo padrão do
  `reactedByMe`. Estado pessoal nunca entra em cache compartilhado.
- `GET /posts/favorites`: projeção keyset `(created_at, post_id)`
  da data do favorito, size+1, sem COUNT e sem OFFSET, mais as
  galerias da página em lote (#559). Post excluído some por
  cascade; autor bloqueado some da lista.
- Front: marcador no card e no modal, otimista com rollback;
  anônimo vai ao login. Tela `/salvos` paginada por scroll com
  estado vazio: ilustração unDraw "Wishlist" conforme o tema
  (par claro/dark), o texto "Nenhum post salvo ainda..." e o
  link sublinhado "Explorar o feed" para `/feed` (#1084).

## Feedback das interações: sem toast (#790)

- Nenhuma interação em post mostra toast — nem de sucesso, nem de
  erro: reagir, quem reagiu, excluir publicação, salvar/dessalvar,
  seguir pelo post, comentar/responder/editar comentário, carregar
  mais comentários/respostas, criar/editar publicação e
  bloquear/silenciar pelo menu do autor. O feedback é a própria
  tela: estado otimista que fica, ou reversão visível na falha
  definitiva. Denúncia é a única exceção (mantém o toast de
  sucesso e de erro); fora de posts, nada muda.
- Comentar com falha definitiva: o comentário otimista some e o
  rascunho volta ao composer — texto, contexto de resposta e o
  anexo (o estado do anexo só é limpo no sucesso).
- Criar/editar publicação: o upload das imagens acontece antes de
  o modal fechar. Se alguma imagem falha, o modal fica aberto com
  o erro inline (`setErrors`) e salvar de novo retoma do progresso
  confirmado — o post criado não é duplicado, remoções
  confirmadas não se repetem e fotos enviadas não sobem de novo.
  O erro 500 ao salvar também é inline no modal aberto.

## Ordenação por relevância

- `GET /posts?sort=recent|relevant`, padrão `recent`, combinável com
  escopo Geral/Seguindo, categoria e busca. Preferência lembrada no
  front e refletida na URL; trocar a ordenação reinicia a paginação.
- Score determinístico sobre os contadores desnormalizados, sem join
  de agregação: `(1 + ln(1 + 3*reaction_count + 5*comment_count)) /
(idade_horas + 2)^1.2`. A base 1 dá chance a post novo, o log evita
  domínio permanente de viral e comentário pesa mais que reação.
- Janela de candidatos de 30 dias no modo relevância; post mais
  antigo só aparece em recentes. Cursor carrega `asOf` fixo da
  primeira página + score + id, para a idade não mudar entre
  páginas. Repetição/omissão rara por contador mudando durante a
  paginação é aceita nesta etapa.
- Relevância é global no escopo geral (igual para todos os leitores
  autenticados). Orçamento: projeção + galerias da página em lote
  (2 queries nos dois modos, #559), provado em teste.

## Identificador público do post (#474)

- Todo post tem `public_id` (UUID, migration V40 com backfill),
  gerado na criação e único. As respostas de post (feed, detalhe,
  perfil, salvos) expõem `publicId` como identificador de link.
- `GET /posts/{id}` aceita o UUID público; a escrita (update,
  delete, imagem) resolve o mesmo identificador. Desde a #592 o
  id sequencial não é aceito em nenhuma rota de usuário (número
  é 404), sem mudar FKs nem rotas internas.

## Identificador público do usuário (#567)

- Diretriz: nenhum id sequencial sai da API. Todo usuário tem
  `public_id` (UUID, migration V42 com backfill), gerado na criação
  e único; as respostas que expõem usuário/autor (`UserResponse`,
  `UserMeResponse`, sugestões de menção, seguidores/seguindo,
  silenciados/bloqueados, cabeçalho do perfil, busca de usuários e
  o alvo da atividade) expõem `publicId` — o campo `id` numérico
  não é preenchido nessas respostas.
- O login devolve o identificador público no header
  `user_public_id`; `GET /users/{id}` resolve o UUID público
  (desde a #592, só ele; número é 404). FKs, eventos
  e chaves internas não mudam; o cursor keyset de
  seguidores/bloqueados usa o id interno sem expô-lo (campo
  `@JsonIgnore` no DTO).

## Identificador público do comentário (#571)

- Todo comentário tem `public_id` (UUID, migration V43 com
  backfill), gerado na criação e único. `CommentResponse` expõe
  `publicId`, `postPublicId` e `parentPublicId` — nenhum id
  numérico de comentário, post ou pai sai na resposta; a reação a
  comentário devolve `commentPublicId`.
- As rotas de comentário resolvem o publicId (reagir, editar,
  excluir, responder e listar respostas), e o `{postId}` dessas
  rotas aceita o publicId do post; desde a #592, só o UUID nos
  dois casos (número é 404).
- A notificação carrega `commentPublicId` e o sino monta
  `?comment=<commentPublicId>`; o modal destaca o comentário pelo
  publicId. Denunciar um comentário vai com `targetPublicId` no
  corpo da denúncia, resolvido no backend para o id interno.
- As superfícies que expõem identificador público hoje: feed,
  detalhe, perfil, salvos, busca, notificações, atividade e
  portfólio (post), usuários em todas as respostas (usuário) e
  comentários em lista, respostas, mais relevante e atividade
  (comentário).

## Publicações só por publicId (#569)

- Nenhum id sequencial de publicação sai da API: `PostResponse`
  não serializa o `id` (o campo interno segue no DTO com
  `@JsonIgnore`, só para os cursores keyset do feed e dos salvos);
  a busca devolve só `publicId`; o estado do favorito devolve
  `postPublicId`; a resposta de reação devolve `postPublicId`; o
  item de portfólio não serializa o `postId` interno e a criação
  de post devolve o `publicId` no corpo e na `Location`.
- Todas as rotas de escrita e leitura de publicação aceitam o
  publicId (edição, exclusão, imagem, reações, comentários,
  favorito, prévia de comentários em lote — que sai chaveada pelo
  publicId — e o destaque de post no portfólio, resolvido na
  escrita para o id interno que o documento guarda). A
  compatibilidade numérica transitória foi removida na #592.
- Denunciar post vai com `targetPublicId`, como já era com
  comentário. O frontend usa só o publicId: tipos, chamadas,
  chaves de lista/cache e o seletor de destaques do portfólio.

## Rotas de usuário só por publicId (#592)

- Os resolvedores de rota (post, comentário, usuário, notificação
  e preset de portfólio) aceitam **somente** o UUID público: id
  sequencial ou formato inválido responde 404 com o código estável
  da área, igual a recurso inexistente. A compatibilidade numérica
  transitória das migrações #567/#569/#570/#571 acabou.
- `POST /reports` não aceita mais `targetId` numérico: post e
  comentário são denunciados só com `targetPublicId`.
- Salvar o portfólio (`PUT /templates/me`) ignora `postId`
  numérico nos itens: o destaque resolve sempre pelo
  `postPublicId`.
- Exceções conscientes, fora desta regra: categorias (catálogo
  público sem dado de usuário, decisão registrada) e as
  superfícies só ADMIN (moderação e registro de e-mails). Ids
  internos seguem no banco, nas FKs e nos cursores opacos.

## Visualizações e relevância (#621)

- Visualização é o que a tela mostrou, não o que a API devolveu:
  o cliente reporta em `POST /posts/impressions` (login + e-mail
  confirmado, lote de até 20 publicIds, 204, bucket próprio de
  60 lotes/min por conta) os posts que ficaram visíveis; o registro
  é 1 insert em conjunto + 1 update em conjunto, idempotente por
  (pessoa, post), e o autor nunca conta no próprio post.
- `post_view` guarda por (usuário, post) o fato da exibição e o
  estado atual das interações da pessoa (reagiu/comentou/salvou,
  histórico de interação e retornos ao detalhe). Os contadores do
  post são mantidos por delta na mesma transação de cada gesto:
  `view_count` (pessoas únicas), `return_count`, `favorite_count`
  e `engagement_score` — a soma das contribuições da escada de
  profundidade por pessoa: reagiu 3, comentou 4 (binário por
  pessoa), salvou 5 (parcial com teto 12), retorno ao detalhe 1
  por vez (teto 3; janela de 10 min entre aberturas contadas e
  teto de 5 retornos por pessoa no agregado). Desfazer o gesto
  reduz o score pelo mesmo delta.
- Score do `sort=relevant`: base `(1 + ln(1 + eng)) / (idade_h +
2)^1.2` com `eng = engagement_score + ln(1 + comentarios)`,
  vezes o aproveitamento `min(1, sqrt((25 + eng) / (25 +
visualizações)))` (o piso de 25 impede post novo de nascer
  punido), vezes o fator pessoal de quem lê, na mesma query
  (LEFT JOIN `post_view`): nunca viu ×1, viu e interagiu ×0.8,
  viu sem interagir ×0.5 e, passadas 48h da primeira vista sem
  interação, ×0.25 (#731: o fator mede interesse — quem interagiu
  faz parte da conversa e só perde uma rotação leve; quem afunda
  é o post visto e ignorado com o tempo). O orçamento do feed
  segue ≤2 queries e a ordenação é pessoal — sem cache
  compartilhado entre usuários.
- Contador de visualizações (`viewCount`): pessoas únicas, sai na
  projeção só quando quem olha pode ver — o autor sempre; os
  demais, quando a visibilidade efetiva é `PUBLIC`. A efetiva é o
  override do post (`view_count_visibility_override`, #852),
  quando ele existe; senão, a preferência da conta do autor
  (`view_count_visibility`, em GET/PUT `/users/me`, ajustada nas
  configurações do perfil), cujo padrão é `ONLY_AUTHOR` desde a
  V57 (a migration também virou as contas existentes para
  `ONLY_AUTHOR`). Fora das condições, o campo não sai da API
  (null, some do JSON): o número não sai do servidor, não é
  ocultação na tela — e o front não renderiza contador nenhum
  (sem selo, sem linha, sem buraco). Vale para feed, detalhe
  (inclusive anônimo), posts do perfil e salvos, resolvido na
  própria projeção, sem query a mais; a busca nunca expôs o
  contador. O override cru (`viewCountVisibilityOverride`) só
  sai para o autor, que é quem o edita: ele controla por post no
  olhinho da linha de ações (painel de três estados com
  aplicação imediata pelo PUT do post) e no editor (chip só com
  o olho, sem seta e sem borda, na linha do autor, salva junto do post)
  (#853, #1177).
  Nunca existe lista de quem viu.
- Escrita do override (#852): `POST /posts` e `PUT /posts/{id}`
  aceitam `viewCountVisibilityOverride` (`PUBLIC`/`ONLY_AUTHOR`).
  No `POST`, ausente = o post nasce seguindo a conta. No `PUT`,
  ausente = mantém o atual; presente aplica como veio —
  inclusive o null explícito, que limpa a exceção e volta a
  seguir a conta (o request registra que o campo veio no JSON
  para distinguir os dois casos).
- Retenção: linhas de `post_view` de posts com mais de 30 dias
  (fora da janela de relevância) são expurgadas no job de
  retenção; os contadores históricos do post permanecem.

## Comentário relevante embutido no feed (#644)

- A resposta do feed (`GET /posts`) traz `topComment` em cada post
  que tem comentário relevante: a mesma seleção em lote que o
  endpoint aposentado fazia (raiz, visível para quem lê, maior
  score de relevância), resolvida dentro do próprio caso de uso
  do feed com 1 query para a página inteira. Post sem comentário
  elegível não traz o campo (some do JSON). Perfil, detalhe e
  demais listas não ganham o campo.
- `GET /posts/top-comments` foi aposentado neste mesmo passo
  (back e front juntos): o front consome `post.topComment` e a
  segunda chamada HTTP do feed deixou de existir.
- Orçamento do feed: projeção + galerias + lote da prévia = **3
  queries, exceção registrada só para o feed** (decisão de
  2026-12-24: antes já eram 2 queries + 1 chamada HTTP separada
  para o mesmo lote — o total de idas ao banco não mudou, e uma
  chamada a menos é feita). Os demais endpoints seguem nos
  tetos da regra 12 da skill de persistência.

## Cache do cliente e prefetch por intenção (#629)

Tempos de cache (`staleTime` do TanStack Query) por superfície,
revisados em 2026-12-24. O critério é o ritmo de mudança do dado:
quanto mais rápido ele muda na mão de outras pessoas, menor o tempo.
O padrão global do cliente é 30s (`shared/api/query-client.ts`);
a tabela registra quem foge dele e por quê. Mudança nesses valores
passa por atualizar esta tabela no mesmo PR.

| Superfície                         | staleTime                    | Justificativa                                                                                                        |
| ---------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Feed (lista)                       | 30s                          | Posts novos chegam por outras pessoas; voltar à aba em seguida aproveita o cache, e passar disso já mostra novidade. |
| Categorias do feed                 | 10 min                       | Lista quase fixa, muda por curadoria rara.                                                                           |
| Sugestões de quem seguir           | 60s                          | Mudam com seguidores novos; 1 min equilibra frescor e custo.                                                         |
| Comentário em destaque do card     | 30s                          | Acompanha o ritmo do feed.                                                                                           |
| Detalhe da publicação              | 30s                          | Reações e edições invalidam na hora; o cache cobre a reabertura rápida.                                              |
| Comentários                        | 15s                          | Conversa viva: é o dado que o usuário mais espera ver fresco ao reabrir.                                             |
| Quem reagiu                        | 30s                          | Lista social, muda com as reações dos outros.                                                                        |
| Notificações                       | 60s (poll) / 15s (não lidas) | A lista se atualiza por polling de 60s; o contador de não lidas é mais curto para o selo não mentir.                 |
| Salvos                             | 30s                          | Mudam pela própria pessoa (invalidação local cobre); 30s é o padrão.                                                 |
| Busca                              | 30s                          | Resultado pode mudar com posts novos; curto o bastante para não repetir busca idêntica.                              |
| Perfil público                     | 30s                          | Contadores e posts mudam por terceiros; padrão.                                                                      |
| Meu perfil (`/users/me`)           | 60s                          | Muda quase só pela própria pessoa, que invalida ao salvar.                                                           |
| Portfólio (template)               | 5 min                        | Conteúdo editado raramente, pelo dono.                                                                               |
| Portfólio (dados)                  | 30s                          | Acompanha o padrão das superfícies sociais.                                                                          |
| Provedores de login social         | 5 min                        | Configuração estável do ambiente.                                                                                    |
| Vínculos sociais da conta          | 60s                          | Mudam só por ação da própria pessoa.                                                                                 |
| Bloqueios/silenciamentos e follows | 30s                          | Padrão; ações próprias invalidam na hora.                                                                            |

Prefetch por intenção (`usePostIntentPrefetch`, #629): mouse parado
75ms sobre o card ou toque iniciando antecipa detalhe, primeira
página de comentários (ordenação `recent`, a padrão) e o chunk do
modal, nas mesmas chaves e `staleTime` da tabela. Com `saveData`
ligado ou `effectiveType` em `2g`/`slow-2g`, nada é antecipado.
Rolagem rápida não dispara: sem parada de 75ms, sem prefetch.

## Sugestões de criadores (#935)

O cartão "Criadores para conhecer" (coluna direita) e as sugestões
do feed Seguindo vazio derivam dos autores dos posts carregados —
no Seguindo vazio, dos autores recentes do Geral. A derivação
exclui o próprio usuário e **quem ele já segue**: sugestão é para
conhecer gente nova, e a lista não é completada com seguidos
quando faltam nomes (com a lista vazia, vale a mensagem de
reserva de cada superfície). O "já segue" é o estado efetivo: o
`followedByMe` do payload com o gesto otimista da fila de seguir
por cima (#792) — o mesmo estado que o botão Seguir/Seguindo
pinta; seguir pela própria lista tira a pessoa das sugestões na
hora, sem esperar refetch do feed.

Quando a derivação fica **vazia** e a fonte do escopo já
carregou, o cartão busca criadores fora do feed (#1061):
`GET /users/discover` (autenticado, 1 query em projeção, teto
de 5) devolve contas ativas com pelo menos um post visível —
fora o próprio usuário, quem ele já segue e bloqueados/
silenciados nos dois sentidos — na ordem do post mais recente,
no mesmo formato do autor do post. A chamada nunca corre em
paralelo com a fonte nem completa lista parcial (com 1 a 4
nomes derivados, ninguém é buscado); vale para os dois escopos.
Os criadores da reserva entram na mesma lista, com o mesmo
overlay da fila de seguir; sem ninguém nem na reserva, vale a
mensagem de reserva de cada superfície.
=======
