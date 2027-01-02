# Validation — #1062 — Interações agrupadas por post

- Integração nova: `ProfileActivityGroupingIntegrationTest` — 6
  testes verdes: reagir + comentar vira 1 item REACTION com o
  comentário; comentar 3x vira 1 item com o comentário mais
  recente; comentar + reagir vira 1 item COMMENT; desfazer a
  primeira ação promove a restante e desfazer tudo remove o post;
  a ordem segue a primeira ação; a paginação conta posts.
- Integração existente atualizada à semântica nova e verde:
  `UserProfileIntegrationTest`,
  `ProfileActivityPrivacyIntegrationTest` e
  `BlockCheckGapsIntegrationTest`.
- Guardas verdes: `QueryBudgetIntegrationTest` (atividade do
  perfil segue 1 query), `SocialResponseContractTest` (contrato
  `activity-page` sem chave nova) e
  `ResponseMinimizationIntegrationTest`.
- Jornada E2E adicionada em `e2e/public-profile.spec.ts`
  (post aparece uma vez só nas interações) — roda no CI, sem
  execução local (sem Docker).
- Nota de implementação: o agrupamento usa anti-join +
  subquery escalar com a projeção de visíveis como tabela
  derivada; window function/union e CTE referenciado várias
  vezes se mostraram instáveis no H2 dos testes.

# Validation — #369 — Posts e interações no perfil

- Back: ArchUnit verde após mover o lote para `UserProfileRepository` (a quarentena não cresceu).
- Integração: `UserProfileIntegrationTest` verde, incluindo post e comentário do dono embutidos na interação; `QaIssues5056IntegrationTest` atualizado à regra do #368 (username editável, e-mail confirmado travado com 422).
- Vitest: PublicProfilePage — 5 testes verdes, com a prévia sem "começou a seguir".
- Jornada E2E adicionada em `e2e/public-profile.spec.ts` — escrita, não executada neste lote.
- QA visual com prints: pendente — ver relatório do lote.

# Validation — #1065 — Foto do post embutido alinhada no celular

- Vitest: `PostComponent/styles.test.ts` — a contagem das
  declarações do abraço da moldura sobe de 3 para 4 (a quarta é a
  da variante embedded, dentro da media de celular);
  `PostCover.test.tsx` — embutida, a moldura gerada ganha a
  margem da coluna (`margin:1.6rem 1.6rem 0`), sem embutir, não;
  `PublicProfilePage.test.tsx` — a foto do post das Interações
  sai embutida e a do post da seção Posts, na mesma página, não.
  Os 3 testes novos falham sem a correção e passam com ela.
- Sonda geométrica local (navegador real, API simulada, 4
  formatos × 2 larguras): nas Interações no celular a moldura
  passou a ocupar exatamente a coluna do texto (x e largura
  idênticos aos do protótipo aprovado); no PC e no feed todas as
  medidas ficaram idênticas às de antes da correção.
- Jornada E2E nova em `e2e/profile-interactions-frame.spec.ts`
  (@smoke): celular com os 4 formatos alinhados à coluna do
  texto e sonda de igualdade no PC (Interações) e no feed
  (celular e desktop) — roda no CI, sem execução local (a stack
  descartável não roda nesta VM, sem Docker).
- Build do front verde com a guarda do chunk de entrada;
  `e2e:typecheck` verde.
