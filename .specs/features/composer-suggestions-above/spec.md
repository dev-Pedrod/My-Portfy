# Sugestões de # e @ acima do ponto da marcação no composer Specification

**Approved**: 2026-12-31 - user: "implemente"

**Approved**: 2026-12-31 - user: "Aprovo as listas e o balão colados ao ponto da marcação, pode abrir o PR com auto-merge."

Issue: #1179

## Problem Statement

Nos modais "Criar publicação" e "Editar publicação", digitar `#` ou `@` no conteúdo abre a lista de sugestões de categorias ou de usuários abaixo do editor. A lista passa da borda inferior do modal e fica cortada. Enquanto a busca de usuários por `@` roda (debounce de 300 ms mais a requisição), nada indica o carregamento.

Causa: a lista (`shared/mentions/SuggestionList.tsx`) é `position: absolute` com `top: calc(100% + 0.4rem)` dentro do `Wrap` do editor, e o modal (`PostModal/styles.ts`, `ContainerModal`) tem `overflow-y: auto`, que recorta descendentes fora da sua caixa. Medido na stack local: no celular (390x844) a lista vai de 555 a 735 e o modal termina em 635; no computador (1440x900) a lista vai de 581 a 761 e o modal termina em 665.

## Goals

- [ ] A lista de sugestões de `#` e de `@` abre acima do ponto da marcação, inteira e sem corte, na criação e na edição, no celular e no computador.
- [ ] Enquanto a busca de usuários está em andamento, um balão "Carregando" aparece acima do ponto da marcação, no visual do tooltip do contador de visualizações.
- [ ] Comentários e respostas mantêm o comportamento atual.

## Out of Scope

| Feature | Reason |
| ----------- | -------------- |
| Sugestões de `@` nos comentários, respostas e edição de comentário (`MentionTextarea`) | O pedido trata do modal de publicação; nos comentários a lista abre abaixo e não fica cortada na verificação local |
| Editor de texto do portfólio | Usa o mesmo `RichTextEditor`, mas sem `tags`, então não mostra sugestões |
| Mensagem para busca sem resultado ou com erro | Hoje nada aparece nesses casos; mudar isso é comportamento novo, tratado na pergunta Q2 |
| Backend e contrato da API | A mudança é só de apresentação no frontend |

---

## Must never

| # | Must never | Criterion |
| --- | --- | --- |
| N1 | A lista ou o balão fica cortado pela borda do modal ou da viewport | SUG-03, SUG-05 |
| N2 | A lista aberta acima impede escolher uma opção por clique, toque ou teclado | SUG-09, SUG-10 |
| N3 | O balão "Carregando" continua visível depois que a busca termina, falha ou é cancelada | SUG-07, SUG-08 |
| N4 | Os comentários passam a abrir a lista acima ou a mostrar o balão sem decisão | SUG-13 |
| N5 | A lista fica fora de posição depois de rolar o modal ou abrir o teclado do celular | SUG-11 |

## External behavior

None - a busca de usuários usa a API do próprio produto (`GET /users/suggestions`), sem terceiro; as categorias já estão carregadas no cliente.

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Portal ou posição relativa | Portal para `document.body` com `position: fixed`, ancorado na linha do # ou @ digitado e reposicionado em rolagem, redimensionamento e mudança da `visualViewport` | Só abrir para cima dentro do modal não basta: no celular a lista de 180px começa 7px acima do topo do modal e seria cortada pelo topo, e ainda cobriria o cabeçalho. Tirar o `overflow` do modal quebraria a rolagem do modal com fotos. O portal deixa a lista sair do modal sem corte | y - settled by the codebase and the prototype measurement |
| Escopo do portal | Só o `RichTextEditor` que recebe `tags`, isto é, o composer de publicação; `MentionTextarea` segue com a lista abaixo, dentro do próprio campo | Mantém comentários intactos | y - settled by the codebase |
| Estilo do balão | Balão do tooltip do contador de visualizações (`ViewCount` e `ViewChipTip`): fundo `surface`, borda `border`, raio 1rem, sombra `cardHover`, texto 1.3rem em negrito, com um spinner pequeno antes de "Carregando" | Reaproveita o balão existente | y - settled by the codebase |
| Quando o balão aparece | Do momento em que `@` dispara a busca, incluindo o debounce de 300 ms, até a resposta chegar; `#` filtra categorias locais e não mostra balão | Categoria não faz busca no servidor | y - settled by the codebase |
| Teclado | Mantém setas, Enter, Tab e Esc; acrescenta `role="combobox"`, `aria-expanded`, `aria-controls` e `aria-activedescendant` no campo, e `id` nas opções | Hoje o campo não expõe a lista para leitores de tela | y - settled by the codebase |

**Open questions:** none - all resolved or logged above.

## Answers

- Pedido: "a lista de categorias e usuarios esta carregando dentro do modal e sendo cortado.. deveria abrir em cima.. e deveria mostrar um tooltip carregando enquanto esta buscando.." - criteria SUG-01, SUG-02, SUG-03, SUG-04, SUG-06, SUG-07
- Q1 a Q4, recomendações apresentadas com os prints da proposta (fallback quando falta espaço acima, estados vazio e de erro, comentários, lista cobrindo o cabeçalho do modal), aprovadas juntas: "implemente" - criteria SUG-05, SUG-08, SUG-13, SUG-03
  - Q1: "limitar a altura da lista ao espaço disponível acima, com rolagem interna; se couber menos de uma opção, abrir abaixo do editor" - criteria SUG-05
  - Q2: "manter como hoje, nada aparece quando a busca volta vazia ou falha" - criteria SUG-08
  - Q3: "manter a lista abaixo nos comentários" - criteria SUG-13
  - Q4: "aceitar que a lista cubra o cabeçalho do modal e a linha do título enquanto aberta" - criteria SUG-03
- Ajuste após a implementação, sobre o print desktop-criar-usuario-acima.png: "veja que o popup esta sendo exibido bem longe do de onde esta sendo a marcacao de vdd.." - criteria SUG-01, SUG-02, SUG-03, SUG-04, SUG-05, SUG-06, SUG-11, SUG-16
- Aprovação dos prints finais, com as listas e o balão colados ao ponto da marcação, para abrir o PR: "Aprovo as listas e o balão colados ao ponto da marcação, pode abrir o PR com auto-merge." - criteria SUG-01, SUG-02, SUG-03, SUG-04, SUG-06, SUG-16
- Teste como usuário no ambiente publicado, depois do merge do PR #1180: com o `#` ou o `@` logo no início de uma linha nova, depois de Enter ou Shift+Enter, a lista e o balão "Carregando" abriam cerca de 28px acima, presos ao fim da linha anterior, e no computador também alinhados ao fim dessa linha. Causa: quando a marcação é o primeiro caractere de um nó de texto depois de `<br>` ou de um bloco, a posição medida caía no fim do nó de texto anterior. Critério novo SUG-17 - criteria SUG-17

## User Stories

### P1: Lista de sugestões acima do ponto da marcação, sem corte ⭐ MVP

**User Story**: As an author writing a post, I want the category and user suggestions to open just above the line of the # or @ being typed, fully visible, so that I can read and pick them.

**Why P1**: É o defeito relatado.

**Acceptance Criteria**:

1. **SUG-01** WHEN the author types `#` in the content of "Criar publicação" or "Editar publicação" THEN the system SHALL show the category suggestion list just above the line of the # or @ being typed
2. **SUG-02** WHEN the author types `@` in the content of "Criar publicação" or "Editar publicação" and the user search returns results THEN the system SHALL show the user suggestion list just above the line of the # or @ being typed
3. **SUG-03** WHILE a suggestion list is open just above the line of the # or @ being typed the system SHALL show the whole list, without clipping by the modal or the viewport
4. **SUG-04** WHILE the viewport is mobile (390px wide) or desktop (1440px wide) the system SHALL open the suggestion list just above the line of the # or @ being typed without clipping
5. **SUG-05** IF the space just above the line of the # or @ being typed is smaller than the list THEN the system SHALL limit the list height to that space with internal scrolling, and IF less than one option fits above THEN the system SHALL open the list below the line of the # or @ being typed
6. **SUG-11** WHEN the modal scrolls or the mobile keyboard changes the visible viewport while the list is open THEN the system SHALL keep the list anchored just above the line of the # or @ being typed

**Independent Test**: Open "Criar publicação" and "Editar publicação" on mobile and desktop, type `#` and `@`, and check that the list is just above the line of the # or @ being typed and fully visible.

### P1: Balão de carregamento durante a busca ⭐ MVP

**User Story**: As an author mentioning someone, I want a loading balloon while users are being searched, so that I know suggestions are coming.

**Acceptance Criteria**:

1. **SUG-06** WHEN the author types `@` in the composer content THEN the system SHALL show a "Carregando" balloon just above the line of the # or @ being typed, in the style of the view counter tooltip, while the search is pending
2. **SUG-07** WHEN the user search finishes with results THEN the system SHALL replace the "Carregando" balloon with the suggestion list
3. **SUG-08** IF the user search finishes with no results, fails, or the author removes the `@` or leaves the field THEN the system SHALL hide the "Carregando" balloon
4. **SUG-12** WHEN the author types `#` THEN the system SHALL show the category list without the "Carregando" balloon

**Independent Test**: Type `@` with the suggestions response delayed and check the balloon just above the line of the # or @ being typed, then check it is replaced by the list.

### P1: Seleção, teclado e acessibilidade ⭐ MVP

**User Story**: As an author, I want to pick a suggestion by click, tap or keyboard as today, including with a screen reader.

**Acceptance Criteria**:

1. **SUG-09** WHEN the author clicks or taps an option in the list just above the line of the # or @ being typed THEN the system SHALL insert that category or mention, as it does today
2. **SUG-10** WHEN the suggestion list is open THEN the system SHALL keep ArrowUp, ArrowDown, Enter, Tab and Escape working as today, and the content field SHALL expose `role="combobox"`, `aria-expanded`, `aria-controls` and `aria-activedescendant` pointing at the active option
3. **SUG-13** WHEN the user types `@` in a comment, reply or comment edit THEN the system SHALL keep showing the suggestion list below the field, without the loading balloon

**Independent Test**: Pick an option by click and by keyboard in the composer, check the combobox attributes, and type `@` in a comment to confirm it is unchanged.

### P1: Regressão e jornada E2E ⭐ MVP

**Acceptance Criteria**:

1. **SUG-14** The change SHALL include a regression test named with #1179 that fails on the current code, where the list opens below the editor, and passes with the fix
2. **SUG-15** The change SHALL create or update the composer E2E journey in the same PR, covering the list just above the line of the # or @ being typed for `#` and `@` and the "Carregando" balloon, on desktop and mobile
3. **SUG-16** The system SHALL align the left edge of the suggestion list and of the "Carregando" balloon with the `#` or `@` character being typed, without crossing the viewport edge
4. **SUG-17** WHEN the `#` or `@` being typed is the first character of a new line, created with Enter or Shift+Enter, or of the first line, THEN the system SHALL place the suggestion list and the "Carregando" balloon just above the line of that `#` or `@`, with the left edge aligned to the character, in "Criar publicação" and "Editar publicação", on mobile and desktop

**Independent Test**: Run the regression test against the code before and after the fix, and run the E2E journey.

---

## Sources

- #1179 - objetivo e critérios
- `/workspace/demandas/sugestoes-composer/categorias-cortadas.png` e `usuarios-cortados.png` - o defeito atual, lista cortada abaixo do editor
- `/workspace/demandas/sugestoes-composer/proposta/` - prints do protótipo da proposta, celular e computador, criação e edição
- `myportfy-frontend/src/shared/mentions/SuggestionList.tsx`, `suggestions.ts`, `shared/rich-text/RichTextEditor.tsx`, `features/feed/components/PostModal/styles.ts`

---

## Proofs and build

**Run frontend**: `cd myportfy-frontend && npx vitest run src/shared/mentions src/shared/rich-text src/features/feed/components/PostModal --reporter=verbose`
**Run e2e**: `cd myportfy-frontend && npx playwright test e2e/post-composer-suggestions.spec.ts --reporter=list`
**Build**: `(cd myportfy-frontend && npm test && npm run build) && python3 scripts/check-no-emoji.py && python3 scripts/check-no-native-dialogs.py && python3 scripts/check-no-em-dash.py`
