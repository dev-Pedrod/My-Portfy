# Spec — portfólio genérico

- `GET /templates/me` (autenticado): portfólio do usuário; cria o
  padrão editável a partir do nome dele se ainda não existir.
- `PUT /templates/me`: salva o conteúdo completo; o dono vem sempre
  da sessão, nunca do corpo.
- Escrita do portfólio exige e-mail confirmado (#1120): salvar o
  conteúdo, os uploads de foto e logo (`POST /templates/me/photo`
  e `/logo`) e criar/apagar presets respondem 403
  `EMAIL_NOT_CONFIRMED` sem a confirmação, como as demais
  escritas (#1057). A leitura (`GET /templates/me`, que cria o
  padrão, e a lista de presets) segue aberta à conta logada.
- `GET /templates/by-username/{username}` (público): somente
  leitura; 404 só se o username não existir (usuário novo recebe o
  padrão). Front: `/p/:username` com loading e 404 amigável
  específico ("Portfólio não encontrado"); o endereço legado
  `/:username` redireciona para `/p/:username`, e endereço que não
  casa com nenhuma rota cai na página 404 padrão do produto.
  O payload não traz contadores sociais nem estado de quem olha
  (#615): `followerCount`/`followingCount`/`followedByMe`/`mutedByMe`/
  `blockedByMe` vivem só na resposta do perfil
  (`GET /users/{username}/profile`). Sem os campos, a projeção do
  cabeçalho não computa as subqueries sociais e o cache
  compartilhado guarda o payload como ele é, sem mescla na leitura
  (orçamento de 2 queries mantido). Barra social flutuante com contadores
  clicáveis (listas em diálogo) e botão Seguir para quem visita.
- Conteúdo: displayName (obrigatório), headline (máx. 120), bio,
  photoUrl (http/https), accentColor (hex), fontes e seções
  ordenáveis (HERO/ABOUT/PROJECTS/SKILLS/EXPERIENCE/CONTACT/CUSTOM,
  máx. 20 seções/30 itens, mostrar/ocultar, itens de
  projeto/habilidade/experiência com link).
- Bio e descrição dos itens são texto rico leve no mesmo formato
  versionado `rich:v1:` dos posts (headline segue texto curto);
  limites contam texto puro e o back sanitiza antes de salvar. O
  texto da seção (`section.text`) passa pela mesma sanitização na
  escrita; os demais textos (nome, headline, títulos, rótulos) são
  texto puro renderizado escapado pelo React.
- Fontes (título/corpo do portfólio e logo/links da navbar legada,
  `PUT /templates/navbar` com `@Valid`) só aceitam escrita do
  catálogo que o editor oferece (20 fontes do portfólio + Source
  Code Pro e Ubuntu da navbar); fonte inventada é rejeitada na
  validação. Registro antigo com fonte fora do catálogo continua
  abrindo: a leitura não quebra e o front cai na fonte padrão.
- Editor (`/editor`, alias `/test`): carrega da API, salva de
  verdade com status "Salvo/Alterações pendentes", preview ao vivo.
- "Usar este template" logado aplica preset de cor/fonte preservando
  o conteúdo; deslogado vai para o cadastro.
- Foto do portfólio: por URL ou upload no editor
  (`POST /templates/me/photo`, multipart autenticado, PNG/JPG/WebP
  até 5MB com a mesma validação dos posts e remoção de EXIF/XMP/texto
  embutido antes do storage, sem reencodificar para preservar
  transparência de PNG recortado, provedor plug-and-play). O upload
  só hospeda e retorna `{photoUrl}`; persistir é o `PUT
  /templates/me`, então abandonar o editor não troca a foto pública.
  Avatar padrão segue o gênero escolhido no cadastro.
- Ajuste da foto (campos opcionais, null = visual padrão; migration
  V9): `photoZoom` (1–3), `photoPositionX` (0–100, left em %),
  `photoPositionY` (-20–80, top em %) e `photoSize` (40–160,
  largura em % do hero), validados no DTO. Editor: preview
  arrastável (x/y), sliders de zoom/tamanho/posição, trocar/remover
  foto e restaurar padrão, com preview ao vivo; página pública
  aplica via estilo inline (sem ajuste salvo, nenhum estilo inline).

- Formas e editor da foto (migration V19, campos opcionais, null =
  blob sem rotação): `photoShape`
  (blob/circle/rounded/arch/rectangle/none) e `photoRotation`
  (-180–180 graus), validados no DTO e aplicados no hero público,
  no preview do editor e no editor visual. O editor de foto é
  carregado sob demanda (code splitting) e roda no navegador:
  recorte 4:3 com arrastar/zoom, girar (slider e botões de 90°),
  trocar imagem e remoção de fundo uniforme conectado às bordas
  (flood fill com tolerância ajustável e preview), exportando WebP
  1600×1200 qualidade 0.92. Aplicar sobe pelo endpoint de foto e
  entra no rascunho; só publica no Salvar.
- Foto do card de projeto: clicar na imagem do card no editor (ou
  no editor do item) troca a foto; remover volta à ilustração
  padrão. Upload reaproveita `POST /templates/me/photo` com o
  arquivo original (#523) e persiste em `imageUrl` do item no
  Salvar (invalida o cache do público); arquivo inválido mantém a
  foto anterior.
- Ajuste de recorte da imagem do card (migration V41): cada item
  persiste `imageFocusX`/`imageFocusY` (ponto focal, fração 0–1) e
  `imageScale` (zoom 1–4 sobre o cover), validados no DTO (fora da
  faixa, 422). O padrão (0.5, 0.5, 1) é o cover centrado atual.
  Editor: gestos sobre a imagem do card (arrastar move o foco;
  bordas, scroll ou pinça ajustam o zoom); trocar a imagem do item
  reseta o ajuste. Público aplica `object-position` pelo foco e
  `transform: scale` com origem no foco; o arquivo guardado segue
  o original, sem recorte no servidor.
- Qualidade de imagem (#523): o upload guarda o arquivo original,
  sem reencodar no cliente nem no servidor (teto de 15MB no back).
  A entrega é por contexto: variantes responsivas (`srcSet`/`sizes`
  reescrevendo a transformação do Cloudinary com `q_auto:good` nos
  cards e listas e `q_auto:best` na visualização cheia, até a
  resolução real), então tela pequena baixa arquivo pequeno e a
  visualização cheia baixa o grande nítido; avatar pede derivada
  de 256px. URL externa segue sem srcSet.
- Derivadas por superfície no back (#1093,
  `media.application.ImageDelivery`): além do `srcSet` do front, a
  API entrega a imagem de item já derivada por tipo de bloco —
  bloco IMAGE (imagem principal) com teto de 1600px
  (`c_limit,w_1600`), cards e posts destacados (miniaturas de
  grade) com teto de 800px (`c_limit,w_800`) — nas leituras pública
  e do editor. GIF fica fora de qualquer derivada e URL fora do
  Cloudinary volta intacta (com o S3 ativo, entrega o original).
  A foto de capa (hero) é a exceção de origem: o upload de foto
  (`POST /templates/me/photo`, que também serve às fotos de card)
  reduz a largura na origem ao teto de 1600px, como o avatar —
  nenhuma exibição da capa passa disso.
- Público (`/p/:username`) é landing page full-screen: sem card/margens,
  hero ocupando a viewport, seções em largura total com container
  interno legível e navbar própria do portfólio. Seção de contato é
  clara (menta suave), sem bloco dark.
- **Isolamento do tema do app (#936)**: o tema claro/escuro do
  aplicativo governa o chrome do app e os controles do editor, mas
  **nunca** o conteúdo do portfólio — página pública e prévia no
  editor renderizam idênticas nos dois temas, sempre com a paleta
  do dono (`portfolio/theme.ts`, variáveis `--pf-*`). Estilos de
  conteúdo não consomem tokens de cor nem de sombra do tema do
  app (nem como fallback de `var(--pf-*)`: o fallback é o valor
  claro equivalente; sombras de conteúdo são as fixas do claro)
  e as ilustrações de fallback dentro do portfólio são sempre as
  claras, sem variante `-dark`. Tokens do app seguem valendo só
  no chrome do editor (campos, painéis, barras, seletores e os
  controles que só existem editando).
- **Selo "Feito com MyPortfy" (#916)**: a página pública termina
  com a faixa da plataforma — glifo "M" primeiro e a frase "Feito
  com MyPortfy" depois, numa fonte só, em faixa sutil de largura
  total que é um único link para `/`. Só na página pública: não
  entra no editor, na prévia nem nas telas de não
  encontrado/erro. O selo é conteúdo do portfólio e segue a regra
  da #936 pelo **tom do template** (luminância do fundo, helper
  `isDarkColor` em `portfolio/theme.ts`): template claro usa a
  paleta clara do produto e template escuro, a paleta escura
  (`darkTheme`) — as duas lidas dos objetos de tema, nunca do
  tema vigente do app, e o glifo segue o mesmo tom (prop `tone`
  de `BrandLogoMark`), independente do tema do app de quem
  visita.
- Personalização avançada (campos opcionais, null = visual padrão;
  migration V4): cores de fundo/texto/títulos/botões/texto dos
  botões/logo (hex, color picker + paletas prontas), catálogo de
  20 fontes Google (título e corpo, carregadas só as escolhidas),
  texto da logo/iniciais, texto do CTA, mostrar/ocultar navbar,
  alinhamento do hero (left/center), largura do container
  (narrow/normal/wide/full), espaçamento das seções
  (compact/normal/spacious), raio das bordas
  (square/rounded/pill) e estilo de botão (solid/outline/soft).
  Front aplica via CSS variables; preview ao vivo no editor.
- Loading de página é o original da master: logo + barra animada,
  sem card/spinner/skeleton/texto visível.
- Itens de seção (habilidades/experiência/projetos) são editados de
  forma compacta no editor: x remove, lápis abre editor inline do
  item, arrastar reordena. Estilo de exibição por seção (migration
  V9, null = padrão): formato chips/lista/cards, cores de
  fundo/texto/borda dos itens, tamanho e espaçamento, com preview
  ao vivo e reflexo na página pública.
- Seção Publicações (POSTS, opcional): posts escolhidos manualmente
  pelo dono no editor (busca em `GET /posts/mine`, reordenar
  arrastando, máximo 6, validação no back: post existe, é do dono,
  sem repetir; migration V12 com `post_id` no item). Cards públicos
  com imagem, título, trecho e contadores atuais do post, clicáveis
  abrindo o modal da publicação; post apagado some da seção sem quebrar o portfólio.
- Links sociais na seção de contatos (migration V11, campos
  opcionais): itens da seção CONTACT ganham `icon` (catálogo de
  redes do react-icons, validado no DTO) e a seção ganha
  `socialDisplay` (`icon` ou `icon-text`, null = só ícone). Editor
  com seletor de ícone buscável, adicionar/remover (x)/reordenar
  arrastando e URL validada; e-mail vira `mailto:`, WhatsApp vira
  `wa.me`, telefone vira `tel:` e domínio sem esquema ganha
  `https://` ao salvar. Página pública exibe ícones clicáveis nas
  cores do tema; sem links configurados, contato atual intacto.
- Logo em imagem (migration V17, campos opcionais): no editor, em
  "Logo e topo", enviar PNG/JPG/WebP (até 15MB, arquivo original)
  ou SVG (até 512KB) via
  `POST /templates/me/logo`; o back valida tipo/extensão/tamanho e
  sanitiza o SVG por whitelist (sem script, handler de evento,
  referência externa, DOCTYPE/XXE, CSS embutido em `<style>`/atributo
  `style` — cor/forma vêm de atributo de apresentação — e no máximo
  32 elementos `<use>`) antes de hospedar no provedor
  plug-and-play; logo raster também sobe sem EXIF/XMP/texto embutido.
  O upload só hospeda e retorna `{logoImageUrl}`;
  persistir é o `PUT /templates/me` (salvar invalida o cache do
  público). Campos: `logoImageUrl`, `logoImageAlt` (máx. 80, padrão
  derivado do nome), `logoImageHeight` (24–96px, proporção
  preservada) e `logoAlignment` (`left`/`center`). Sem logo em
  imagem, a navbar mostra texto/iniciais; remover no editor volta à
  logo em texto.
- Editor: "Descartar" pede confirmação no diálogo do produto
  (`ConfirmAction`, como a remoção de preset próprio da biblioteca)
  e volta ao último estado
  salvo no servidor (sem refetch), limpando o rascunho local;
  desabilitado sem alterações pendentes. O rascunho local só é
  restaurado se partiu do estado atual do servidor — rascunho
  velho nunca mascara foto/contatos já salvos. Salvar sem tocar
  preserva foto, contatos (inclusive item ainda sem link) e
  demais personalizações. Na seção Publicações o editor envia só
  `postId` + ordem; título/descrição/imagem são derivados do post
  atual na leitura, então post com texto longo não quebra o salvar.
- Alinhamento por seção (migrations V18/V29, `textAlignment` e
  `titleAlignment` left/center/right/justify, null = padrão atual):
  título e texto têm controles independentes na barra compacta do
  preview (ex.: título à direita com texto justificado), cada um com
  opção "Padrão" para voltar à herança; vale no editor e no público,
  inclusive no mobile. Seções antigas sem os campos renderizam como
  antes.
- Largura das caixas de título/texto por seção (migration V35,
  `titleWidthPercent`/`textWidthPercent` de 40 a 100, null = padrão
  atual): sliders percentuais livres na mesma barra do alinhamento,
  com preview imediato e botão "Padrão" para voltar; a caixa é
  posicionada pelo alinhamento (centro/direita) e vale no hero e em
  todas as seções, sem overflow no mobile. Fora de 40–100 a API
  recusa com 422; portfólios existentes não mudam.
- Edição inline no preview: clicar/tocar (ou focar e pressionar
  Enter/Espaço) no título de qualquer seção, no título principal,
  no nome/texto da logo, nos itens da barra de navegação
  (`navProjectsLabel`/`navPostsLabel`/`navAboutLabel`/
  `navContactLabel`, migration V18, null = texto padrão) e no
  botão de contato edita no lugar. Enter ou sair do campo
  confirma, Esc cancela restaurando o texto anterior e texto
  vazio não confirma (erro legível, edição continua aberta).
  No mobile os itens da navbar descem para uma linha própria no
  editor para continuarem editáveis; no público a navbar segue
  como antes.
- Biblioteca de seções prontas (etapa 1): aba "Biblioteca" no painel
  esquerdo do editor, carregada sob demanda (code splitting; quem
  só visita o portfólio não baixa o código). Categorias (Sobre,
  Projetos, Habilidades, Experiência, Depoimentos, Publicações,
  Contato), busca sem acento/caixa e miniatura em wireframe de cada
  preset. Adicionar arrastando para a lista de seções (na posição
  soltada) ou para a página, ou clicando em adicionar — alternativa
  para mobile/teclado; pelo clique a seção entra antes do contato.
  Cada preset monta uma seção comum do modelo atual (nenhum campo
  novo no back): conteúdo de exemplo editável inline, herdando
  tema/fontes/cores, e portfólios antigos abrem e salvam sem
  migração. Limite de 20 seções respeitado na biblioteca, na
  duplicação e no back; Publicações só existe uma vez. Na lista de
  seções: arrastar pela alça reordena (setas continuam como
  alternativa), duplicar cria cópia independente logo abaixo,
  ocultar/mostrar e remover valem para qualquer seção menos o
  hero. Desfazer/refazer na barra do editor e por Ctrl+Z/Ctrl+Y
  (digitação contínua agrupada num passo), com rascunho local
  acompanhando o estado; salvar/descartar limpam o histórico.
  Referências de UX pesquisadas: Wix Studio (Add Elements >
  Sections por categoria, arrastar seção para a página, reordenar
  e ações por seção), Webflow (painel Add com layouts prontos,
  navigator/estrutura ao lado do canvas, atalhos desfazer/duplicar)
  e Framer (biblioteca de componentes com miniaturas e inserção
  por arrastar). Decisões: estrutura em lista ao lado do canvas
  (como o navigator), inserção por arrastar e por clique, preset
  como seção comum em vez de modelo de blocos novo — componentes
  menores dentro das seções ficam para a etapa 2.
- Biblioteca etapa 2: blocos internos nas seções de texto (Sobre e
  personalizadas) — texto, imagem, botão/CTA, divisor, lista e
  card — adicionáveis pela biblioteca (arrastar, toque ou clique;
  sem seção de texto, cria uma), editáveis pelo lápis do item,
  reordenáveis e removíveis como itens comuns. Modelo: item com
  `kind` (migration V22 aditiva; null = item legado, portfólios
  antigos intactos), limite de 30 itens por seção. Seção própria
  vira preset reutilizável do usuário (botão na lista de seções,
  nome, busca e remoção na biblioteca; até 30 presets, guardados
  como JSON validado sem ids/postId em `_portfolio_preset`, só o
  dono vê/apaga; hero e publicações não viram preset). Miniaturas
  da biblioteca renderizam o conteúdo real do preset em escala no
  cliente, sem custo no servidor. Mobile: arrastar por toque
  (pointer events) para adicionar seção/bloco/preset e reordenar
  seções pela alça, com toque simples no botão de adicionar e
  setas como alternativas sempre disponíveis.

## Identificador público (#570)

- O portfólio (`_template`), os presets (`_portfolio_preset`) e as
  notificações ganham `public_id` (UUID, migration V44 com
  backfill). `PortfolioResponse` e o resultado de busca de
  portfólios expõem `publicId` no lugar do `id` numérico;
  `PortfolioPresetResponse` idem, e excluir preset
  (`DELETE /templates/me/presets/{id}`) resolve o `publicId`.
- Seções e itens não expõem mais `id`: eles vivem dentro do
  documento do próprio portfólio, o salvamento substitui a lista
  inteira e nenhuma rota os endereça — o identificador era só eco.
  O item de publicação segue com `postId` interno e `postPublicId`
  para os links (#536).

## Remoção da navbar legada (#795)

- O `PUT /templates/navbar` saiu com toda a cadeia do objeto `Navbar`
  embutido no `_template` (`NavbarRequest`, `TemplateService.saveNavbar`,
  `PortfolioPayloadMapper.toNavbar`, o `@Embedded` e a classe `Navbar`):
  ele era o único escritor dessas colunas e nenhum caminho as lia — as
  consultas e projeções do portfólio não selecionam nenhuma delas e a
  resposta nunca teve campo `navbar`. A navbar atual é plana e salva
  junto no `PUT /templates/me` (campos `pf_*`, rótulos e `showNavbar`).
- Migration V55 (contração): apaga as 18 colunas legadas do `_template`
  e a tabela `_template_sections` (itens da navbar legada). Os dados
  eram inalcançáveis por qualquer leitura, então nada se perde de fato.
- Front: `saveNavbar`/`useSaveNavbar` e os tipos `Navbar`/`Template`
  legados removidos; o tipo vivo é `Portfolio`.
- Consumidores da tabela legada fora do módulo de portfólio: o expurgo
  de contas (#763) apagava `_template_sections` antes do template em
  `UserRepository`/`PurgeExpiredAccounts` e a retenção em
  `PortfolioRetention` — os três passos saíram junto, senão o job de
  expurgo quebraria na primeira conta após a V55.
- Regressão: `endpointNavbarRemovidoResponde404` em
  `PortfolioIntegrationTest`; a validação de fonte do catálogo segue
  coberta pelo `PUT /templates/me` no mesmo teste, e o teto de 20 itens
  da navbar legada morreu com o objeto (`LimitsIntegrationTest`).
