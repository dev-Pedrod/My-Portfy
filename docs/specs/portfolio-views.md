# Spec — visualizações únicas da página pública do portfólio (#879)

Mede quantas pessoas distintas veem a página pública de cada
portfólio (`/p/:username`). É a fundação do ranking de portfólios
mais vistos e do analytics do dono (Premium) — nenhum dos dois
faz parte desta entrega, e **nenhum contador é exposto** em
resposta de API nesta entrega.

## Finalidade e privacidade

- Finalidade: audiência do portfólio público. Base: legítimo
  interesse (matriz em `docs/data-retention.md`).
- Visitante anônimo é pseudonimizado: o banco guarda só o
  SHA-256 do valor do cookie `visitor_id`; o valor cru nunca é
  persistido nem logado, e IP não é usado como identidade.
- O agregado mensal não carrega identificador nenhum.

## Registro (beacon)

- `POST /templates/{publicId}/views` → **204** sem corpo.
  Autenticação opcional (rota pública com sessão opcional, no
  padrão do detalhe do post): sessão válida registra a conta;
  sem sessão ou com sessão inválida, registra o visitante.
- A leitura pública (`GET /templates/by-username/{username}`)
  **não** conta — quem conta é o beacon, disparado pelo front
  depois da exibição efetiva da página (portfólio carregado e
  aba visível), uma vez por exibição, fire-and-forget silencioso.
  A rota do editor/preview nunca dispara.
- **Chave da visita, decidida no registro e nunca costurada
  depois:** autenticado grava `viewer_user_id`; anônimo grava
  `visitor_key` (o hash). A tabela tem CHECK de exatamente uma
  das duas chaves e índice único parcial por
  (portfólio, visitante) de cada tipo — a repetição do mesmo
  visitante no mesmo portfólio não duplica (insert condicional
  idempotente).
- **Dono não conta** no próprio portfólio.
- Portfólio inexistente, inativo ou de dono inativo → 404 (a
  mesma régua da leitura pública); id sequencial no lugar do
  publicId também é 404.
- Bucket próprio de rate limit por IP (`portfolio-view`,
  ~120/min): teto de abuso sem tocar nos buckets de leitura e
  escrita.

## Cookie `visitor_id`

- Quem chega sem o cookie recebe um valor aleatório de 128 bits
  já no `Set-Cookie` da resposta do beacon, e a visita conta por
  ele na mesma requisição.
- Atributos: httpOnly, Secure, SameSite=Lax, `Path=/`,
  validade de ~12 meses (renovada a cada emissão). Sem tabela
  de visitantes: o cookie é a identidade anônima, e só o hash
  dele toca o banco.
- **Path na raiz (#906):** quem decide se o cookie volta é o
  navegador, pelo caminho que ele vê — `/api/templates` atrás
  do proxy da Netlify, `/templates` na origem direta de
  desenvolvimento — e o servidor recebe `/templates` nos dois
  casos, sem como distinguir a topologia. Com o Path antigo
  (`/api/templates`), na origem direta o navegador nunca
  devolvia o cookie e cada exibição gerava um visitante novo.
  O custo aceito da raiz é o cookie acompanhar as demais
  chamadas à API da mesma origem: ele é opaco (128 bits
  aleatórios, sem dado pessoal), lido só pelo beacon e
  guardado no servidor apenas como hash.

## Retenção

- O detalhe (`portfolio_view`) vive ~60 dias. Cada linha do
  detalhe é um visitante único do portfólio, com o `viewed_at`
  da **primeira** exibição (a linha nunca é atualizada). O job
  diário de retenção (módulo `privacy`) consolida o detalhe
  vencido em `portfolio_view_monthly` agrupando as linhas pelo
  mês desse `viewed_at` — somando no que já houver do mês — e
  apaga o detalhe.
- **A métrica do agregado é "únicos pelo mês da primeira vista
  dentro da janela"**, e não "únicos de cada mês": quem viu em
  janeiro e em fevereiro conta só em janeiro, porque a visita
  de fevereiro não cria linha nova. E, depois que a retenção
  apaga a linha, uma nova visita do mesmo visitante cria linha
  nova e conta de novo — no mês dessa nova primeira vista.
  Quem construir ranking/analytics sobre o agregado precisa
  ler a métrica assim.
- O agregado mensal é permanente e some com o portfólio
  (cascade).

## Caso de borda aceito

A mesma pessoa deslogada e depois logada na mesma sessão conta
**1 + 1** no mês: as chaves são de naturezas diferentes e não há
costura cookie↔conta (que exigiria guardar o valor cru ou ligar
identidades). Aceito e declarado; a distorção é pequena e
limitada a quem troca de estado na mesma visita.
