# Contribuindo com o My-Portfy

Este guia resume o fluxo de contribuição do projeto: como uma
mudança nasce, anda e entra. Ele aponta para as regras completas
em vez de repeti-las; em caso de divergência, vale o documento
linkado.

## Antes de começar

- Leia o [AGENTS.md](AGENTS.md), a
  [constituição](docs/specs/constitution.md) e a skill da área da
  sua mudança em `.agents/skills/` (o AGENTS.md tem a tabela de
  qual skill ler para cada situação).
- Para subir o projeto do zero, siga o
  [guia de configuração](docs/guia-de-configuracao.md).

## O trabalho começa numa issue

- Toda issue nasce com labels, incluindo **exatamente uma** label
  de status do kanban: `pending`, `in progress`, `in testing` ou
  `blocked`. A label anda junto com o trabalho: pegou, vira
  `in progress`; PR aberto e em verificação, `in testing`;
  travou por fator externo, `blocked`.
- Issue que muda o schema do banco carrega o plano de migration
  no corpo desde a criação.
- A fila é serial: bugs e segurança primeiro, depois da mais
  antiga para a mais nova, e um contribuidor trabalha numa issue
  de cada vez, para não gerar conflito.

## Branch e pull request

- Crie a branch a partir da `dev` e abra o PR de volta para a
  `dev`. Nunca abra PR direto para a `master`: a promoção da
  `dev` para a `master` é decisão do mantenedor.
- O PR segue o checklist do template do repositório
  (`.github/pull_request_template.md`).
- Commits conventional em inglês, um assunto por commit, sem
  co-author e sem atribuição de IA em commit, PR ou código
  (regras completas na seção "Git e commits" do AGENTS.md).

## Portões de qualidade obrigatórios

Nenhum deles é opcional, nem para mudança pequena:

- **Code review pós-feature**: o diff inteiro passa pelas skills
  `code-review` e `clean-code` antes de commit/push
  (seção "Code review obrigatório pós-feature" do AGENTS.md).
- **Bug corrigido tem teste de regressão**: a correção entra no
  mesmo PR com o teste que reproduz o defeito, falhando sem ela e
  passando com ela (seção "Teste de regressão obrigatório" do
  AGENTS.md).
- **Mudança de UI tem jornada E2E**: feature ou mudança de tela
  cria ou edita a jornada Playwright correspondente no mesmo PR
  (seção "E2E obrigatório em mudança de UI" do AGENTS.md e
  [docs/e2e.md](docs/e2e.md)).
- **Testar como usuário**: fluxo novo ou corrigido só está
  pronto depois de navegado como usuário real no ambiente
  publicado, em todos os cenários, com conta de verdade. Suíte
  verde não substitui essa navegação (seção "Testar como usuário"
  do AGENTS.md).
- **Formatação e guardas do CI**: Spotless com Palantir Java
  Format no back e Prettier no front; as guardas executáveis do
  CI (contratos de resposta da API, textos visíveis ao usuário,
  sem diálogo nativo) precisam ficar verdes.

## Design e produto

Decisão de design e de produto é do mantenedor. Mudança visual é
proposta com prints de desktop e de celular e só é implementada
depois da aprovação dele. A identidade visual descrita no
AGENTS.md não muda sem ele aprovar.

## Padrões do projeto e decisões do mantenedor

- **Padrões do projeto** valem para todo contribuidor: os portões
  acima, a minimização das respostas e o `publicId`, a identidade
  visual, os commits conventional sem atribuição de IA e o fluxo
  de issue, branch e PR deste guia.
- **Decisões do mantenedor** são só dele: aprovar design e
  produto, promover a `dev` para a `master`, o auto-merge nos PRs
  dele para a `dev`, a autoria dos commits do trabalho dele e as
  aprovações de produção. Quem contribui não precisa operar nada
  disso, só respeitar os padrões do projeto.
