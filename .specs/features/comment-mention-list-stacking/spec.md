# Lista de sugestões de @ dos comentários por cima da publicação seguinte Specification

**Approved**: 2026-12-31 - user: "Aprovo a spec da #1187: a lista de @ dos comentários aparece inteira por cima de tudo, abaixo do campo, e abre acima só quando não cabe abaixo. Pode implementar e abrir o PR com auto-merge."

Issue: #1187


## Problem Statement

Ao digitar `@` num comentário, a lista de sugestões de usuários abre abaixo do campo, mas parte dela fica atrás da publicação seguinte, com os textos sobrepostos. A issue registra o defeito no computador e, no teste publicado de 2026-12-31, também no celular.

Causa, medida na `dev` `dc890b90` com a stack local:

- A lista dos comentários (`SuggestionList` sem `anchorRef`) é `position: absolute`, `top: calc(100% + 0.4rem)` e `z-index: 60`, dentro do `Wrap` do `MentionTextarea`.
- O feed e o perfil usam a lista virtualizada (`features/feed/components/VirtualPostList/index.tsx`): cada publicação fica num `div` com `position: absolute` e `transform: translateY(...)`. Qualquer `transform` cria um contexto de empilhamento (stacking context). O `z-index: 60` da lista só vale dentro do contexto da própria publicação.
- As publicações seguintes são irmãs posicionadas e pintadas depois, então cobrem o que passa da caixa da publicação anterior, qualquer que seja o `z-index` interno. Medido no computador (1440x900): a lista vai de 614 a 794, e `elementFromPoint` no meio e no fim dela devolve a publicação seguinte. No celular (390x844) acontece o mesmo, de 578 a 758.
- No post aberto no computador, o campo de comentário fica no rodapé da coluna, e o modal (`DIV` "Publicação", `overflow: hidden`, de 24 a 876) corta a lista, que vai de 855 a 1035: só uma faixa verde aparece.
- Quando o campo está perto do fim da tela (resposta no feed, edição de comentário, post aberto no celular), a lista abaixo do campo sai pela borda inferior da viewport. Isso não é empilhamento: um portal não resolve sozinho.

## Goals

- [ ] No computador e no celular, a lista de sugestões dos comentários, das respostas e da edição de comentário aparece inteira, por cima da publicação seguinte e fora do corte do modal do post aberto.
- [ ] Teclado, clique e toque continuam funcionando, e a lista continua ligada ao campo para leitores de tela como hoje.
- [ ] A lista acompanha o campo quando a página ou o modal rola com ela aberta.
- [ ] Teste de regressão que falha sem a correção.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Lista do composer de publicação (`RichTextEditor`) | Já usa o portal da #1179, acima da marcação; não muda |
| Balão "Carregando" nos comentários | Não existe hoje nos comentários; seria comportamento novo |
| Novos atributos de combobox no campo de comentário | O campo de comentário hoje não tem `aria-expanded`, `aria-controls` nem `aria-activedescendant`; acrescentar é melhoria separada |
| Backend e contrato da API | A mudança é só de apresentação |

---

## Must never

| # | Must never | Criterion |
| --- | --- | --- |
| N1 | A lista dos comentários fica atrás da publicação seguinte ou cortada pelo modal | CML-01, CML-02, CML-03 |
| N2 | A lista em portal deixa de acompanhar o campo ao rolar | CML-06 |
| N3 | Escolher opção por clique, toque ou teclado deixa de funcionar, ou o campo perde o foco ao escolher | CML-04, CML-05 |
| N4 | A lista do composer de publicação muda de posição ou de comportamento | CML-08 |
| N5 | A lista aparece acima do campo quando cabe abaixo | CML-07 |

## External behavior

None - a busca de usuários usa a API do próprio produto, sem terceiro.

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Mecanismo | Portal para `document.body` com `position: fixed`, reaproveitando o portal e o reposicionamento da #1179 (`useAnchorBox`), ancorado no `Wrap` do campo | Tira a lista do contexto de empilhamento da publicação virtualizada e do `overflow: hidden` do modal, sem mexer no feed nem em `PostComments/index.tsx` | y - settled by the codebase and the prototype measurement |
| Posição quando cabe abaixo | Abaixo do campo, com a mesma largura e o mesmo recuo lateral de 0.4rem de hoje | O pedido manda manter a lista abaixo do campo como hoje nos comentários | y - pedido da demanda |
| Quando não cabe abaixo | Abrir acima do campo só quando a lista inteira não cabe abaixo e há mais espaço acima; senão, ficar abaixo com a altura limitada ao espaço disponível | Sem isso, a lista continua invisível ou parcial no rodapé do modal do post aberto no computador e nas respostas e edições perto do fim da tela, e o critério "aparece inteira" não se cumpre nesses casos | y - "Aprovo a spec da #1187: a lista de @ dos comentários aparece inteira por cima de tudo, abaixo do campo, e abre acima só quando não cabe abaixo. Pode implementar e abrir o PR com auto-merge." |
| Camada | `z-index: 150`, o mesmo da lista flutuante da #1179 | Fica acima do modal do post aberto (100) e do menu inferior do celular (60), e abaixo dos diálogos (200) | y - settled by the codebase |
| Arquivos | `MentionTextarea.tsx` e `SuggestionList.tsx`, em `shared/mentions` | O PR #1175 mexe em `PostComments/index.tsx`; concentrar aqui evita conflito | y - condição da demanda |
| aria | Manter `role="listbox"`, `aria-label="Sugestões"` e `aria-selected` das opções depois de mover a lista para o portal | O portal não muda a árvore de acessibilidade desses papéis | y - settled by the codebase |

**Open questions:** none - all resolved or logged above.

## Answers

- Pedido: "A lista de sugestões de `@` nos comentários deve aparecer inteira, por cima do conteúdo seguinte do feed." - criteria CML-01, CML-02, CML-03
- Q1 quando a lista não cabe abaixo do campo: "Aprovo a spec da #1187: a lista de @ dos comentários aparece inteira por cima de tudo, abaixo do campo, e abre acima só quando não cabe abaixo. Pode implementar e abrir o PR com auto-merge." - criteria CML-07, CML-12 / Assumptions
- Condição: "Concentre a correção em `MentionTextarea`, no componente da lista ou em `shared/mentions`." - Assumptions

## User Stories

### P1: Lista dos comentários inteira e por cima ⭐ MVP

**User Story**: As a person mentioning someone in a comment, I want the suggestion list fully visible above the next post, so that I can read and pick a user.

**Acceptance Criteria**:

1. **CML-01** WHEN the user types `@` in a new comment, a reply or a comment edit in the feed THEN the system SHALL show the whole suggestion list above the next post, on desktop (1440x900) and mobile (390x844)
2. **CML-02** WHEN the user types `@` in the comment field of the open post on desktop THEN the system SHALL show the suggestion list without clipping by the modal
3. **CML-03** WHEN the user types `@` in the comment field of the open post on mobile THEN the system SHALL show the whole suggestion list above the content below the field
4. **CML-07** WHILE the whole list fits below the field the system SHALL keep it below the field, with the same width and side inset as today
5. **CML-12** IF the whole list does not fit below the field and the space above the field is larger than the space below THEN the system SHALL open the list above the field; otherwise it SHALL keep it below, limited to the available space

**Independent Test**: Type `@` in a comment, a reply and a comment edit in the feed and in the open post, on desktop and mobile, and check with `elementFromPoint` that every visible point of the list belongs to the list.

### P1: Escolha, teclado, rolagem e aria ⭐ MVP

**Acceptance Criteria**:

1. **CML-04** WHEN the user clicks or taps an option of the comment suggestion list THEN the system SHALL insert that mention and keep the focus in the field
2. **CML-05** WHILE the comment suggestion list is open the system SHALL keep ArrowUp, ArrowDown, Enter, Tab, Shift+Enter and Escape working as today
3. **CML-06** WHEN the page or the open post scrolls while the comment suggestion list is open THEN the system SHALL keep the list anchored to the field
4. **CML-09** WHILE the comment suggestion list is open the system SHALL keep `role="listbox"`, `aria-label="Sugestões"` and `aria-selected` on the active option

**Independent Test**: Pick by mouse, touch and keyboard, scroll the feed with the list open and compare the list and field positions, and read the aria attributes.

### P1: Regressão ⭐ MVP

**Acceptance Criteria**:

1. **CML-08** The change SHALL keep the composer suggestion list of #1179 and #1186 unchanged
2. **CML-10** The change SHALL include a regression test named with #1187 that fails on the current code, where the list stays inside the comment container, and passes with the fix
3. **CML-11** The change SHALL update the comments E2E journey in the same PR, covering comment, reply and comment edit on desktop and mobile

---

## Design (inline)

- `SuggestionList` ganha `belowAnchorRef`. Com ele, a lista vai por portal para `document.body`, com `position: fixed` e `z-index: 150`, medida pelo `useAnchorBox` já existente, que reage a rolagem (captura), redimensionamento, `selectionchange` e `visualViewport`.
- Sem a linha da marcação: a âncora é a caixa do `Wrap`, então a lista fica abaixo do campo inteiro, como hoje, e não colada ao `@`.
- `MentionTextarea` passa a referência do `Wrap` para a lista. Nada muda em `PostComments`.
- A mesma função abre acima do campo quando a lista inteira não cabe abaixo e há mais espaço acima (Q1 aprovada). A altura inteira é a `scrollHeight` da lista, que não muda quando a altura máxima é limitada, para a escolha do lado não oscilar.

## Sources

- #1187
- `/workspace/demandas/lista-comentarios-1187/` - prints de antes e da proposta
- `myportfy-frontend/src/shared/mentions/SuggestionList.tsx`, `MentionTextarea.tsx`, `features/feed/components/VirtualPostList/index.tsx`, `features/feed/components/PostDetailModal/styles.ts`

## Proofs and build

**Run frontend**: `cd myportfy-frontend && npx vitest run src/shared/mentions --reporter=verbose`
**Run e2e**: `cd myportfy-frontend && npx playwright test e2e/post-composer-suggestions.spec.ts --reporter=list`
**Build**: `(cd myportfy-frontend && npm test && npm run build)`
