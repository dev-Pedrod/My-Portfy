# Quebra de linha nas sugestões de # e @ do composer (#1186) Specification

**Approved**: 2026-12-31 - user: "Aprovo a spec da #1186: categoria e menção no editor só com as letras verdes, sem fundo; Enter e Tab escolhem a opção, Shift+Enter quebra a linha também nos comentários; sem tecla alternativa no celular; e corrigir o espaço que some depois da categoria. Pode implementar e abrir o PR com auto-merge."

Issue: #1186

## Problem Statement

No editor de conteúdo de "Criar publicação" e "Editar publicação", as sugestões de `#` e de `@` tratam mal a linha nova. Reproduzido na `dev` atual (`bb55ae07`, depois dos PRs #1180 e #1189), no computador e no celular, na stack local:

1. Com o `#` ou o `@` sozinho no início de uma linha nova, escolher uma opção (seta e Enter, Tab ou clique) junta essa linha à de cima. A quebra some. Com texto antes da marcação na mesma linha, a quebra fica.
2. Com a lista aberta, Enter, Shift+Enter e Tab escolhem a opção. Shift+Enter não quebra a linha.
3. Se a linha anterior não termina com espaço, digitar `#` ou `@` no início da linha nova não abre a lista. Vale para Enter (`<div>`) e para Shift+Enter (`<br>`), na criação e na edição. Com espaço no fim da linha anterior, a lista abre.

### Causas

- **Item 1.** `positionAt` (`shared/rich-text/editor-dom.ts`) devolve o fim do nó de texto anterior quando o índice é igual ao tamanho desse nó (`remaining <= node.length`). Com a marcação no primeiro caractere do nó seguinte, o início do trecho apagado cai antes da quebra, e `deleteContents` remove a quebra junto com a marcação. Há um segundo ponto igual: depois de inserir a opção, o editor acrescenta um espaço e `decorateCompletedTag` transforma a marcação concluída em chip usando `positionAt` no início dela. No protótipo, corrigir só a inserção da opção manteve a quebra, mas o chip foi parar no fim da linha de cima. Os dois pontos precisam da posição do caractere, que usa o nó seguinte quando o índice cai no fim de um nó e existe outro depois.
- **Item 2.** `handleKey` (`shared/mentions/suggestions.ts`) trata `key === 'Enter'` sem olhar `shiftKey`, escolhe a opção e devolve verdadeiro, e o editor chama `preventDefault`. O mesmo tratador é usado pelo `MentionTextarea` dos comentários.
- **Item 3.** O gatilho é testado sobre `textBeforeCaret`, que usa `Range.toString()`. Essa string não inclui `<br>` nem a troca de bloco, então "indicar" e "#" viram "indicar#", e a expressão `/(^|\s)([#@])([\p{L}\p{N}._-]*)$/u` não encontra separador antes da marcação.

## Goals

- [ ] Escolher uma opção com a marcação no início de qualquer linha mantém as quebras e deixa a opção nessa linha.
- [ ] O comportamento de Enter, Shift+Enter e Tab com a lista aberta fica definido pelo João e coberto por teste.
- [ ] `#` e `@` no início de uma linha nova abrem a lista, com ou sem espaço no fim da linha anterior, na criação e na edição.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Posição da lista junto ao caractere | Já resolvida pelos PRs #1180 e #1189; esta demanda não muda a ancoragem |
| Lista de `@` dos comentários atrás da publicação seguinte | É a #1187 |
| Backend e contrato da API | A mudança é só no editor do frontend |
| Estilo das categorias e menções no post publicado e nos comentários | O pedido trata do chip dentro do editor; o post publicado já mostra só as letras verdes (`a.tag-link`, sem fundo) |

---

## Must never

| # | Must never | Criterion |
| --- | --- | --- |
| N1 | Escolher uma opção remove ou desloca uma quebra de linha | BRK-01, BRK-02, BRK-03 |
| N2 | A opção escolhida no início de uma linha vai parar na linha de cima | BRK-02 |
| N3 | A lista deixa de abrir quando há espaço antes da marcação, ou abre no meio de uma palavra (`a#b`, `email@dominio`) | BRK-06, BRK-07 |
| N4 | A posição da lista e do balão junto ao caractere muda | BRK-09 |
| N5 | A categoria ou menção dentro do editor aparece com fundo verde | BRK-14 |

## External behavior

None - a busca de usuários usa a API do próprio produto; as categorias já estão no cliente.

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Item 2, teclas com a lista aberta | Enter e Tab escolhem a opção, como hoje; Shift+Enter fecha a lista e quebra a linha, mantendo o `#` ou o `@` digitado como texto | É o padrão da maioria dos editores com menção, mantém o atalho de escolha e dá uma saída explícita para quebrar a linha | y - "Aprovo a spec da #1186: categoria e menção no editor só com as letras verdes, sem fundo; Enter e Tab escolhem a opção, Shift+Enter quebra a linha também nos comentários; sem tecla alternativa no celular; e corrigir o espaço que some depois da categoria. Pode implementar e abrir o PR com auto-merge." |
| Item 2 nos comentários | A mesma regra de Shift+Enter vale no `MentionTextarea`, porque o tratador de teclas é compartilhado | Evita que a mesma tecla faça coisas diferentes em campos parecidos | y - "Shift+Enter quebra a linha também nos comentários" |
| Item 2 no celular | Sem mudança extra: o teclado virtual não tem Shift+Enter; para quebrar a linha com a lista aberta, a pessoa fecha a lista tocando fora e usa Enter | Não há tecla alternativa confiável no teclado virtual | y - "sem tecla alternativa no celular" |
| Separadores do gatilho | Quebra de bloco (Enter) e `<br>` (Shift+Enter) contam como separador, como o espaço | Pedido do item 3 | y - pedido na issue #1186 |
| Índice da marcação | A quebra conta como separador sem entrar na contagem de caracteres usada para achar a marcação no DOM | Inserir `\n` ou trocar por espaço desloca o índice e faria a inserção apagar o caractere errado | y - settled by the codebase |

**Open questions:** none - all resolved or logged above.

## Answers

- Aprovação da spec, 2026-12-31 09:26 (UTC-3): "Aprovo a spec da #1186: categoria e menção no editor só com as letras verdes, sem fundo; Enter e Tab escolhem a opção, Shift+Enter quebra a linha também nos comentários; sem tecla alternativa no celular; e corrigir o espaço que some depois da categoria. Pode implementar e abrir o PR com auto-merge." - criteria BRK-10, BRK-11, BRK-14, BRK-15
- Comentário do João sobre `desktop-item1-escolher-inicio-linha-depois.png`, marcação 1: "ok, mas isso nao deve ficar com esse backgroud verde, apenas as letras devem ficar, como antes." - criteria BRK-14
- Pedido: issue #1186 e comentário de 2026-12-31 08:40 (UTC-3): "Observado também no ambiente publicado depois do PR #1189: em \"Editar publicação\", com o texto existente sem espaço no fim, criar uma linha nova e digitar `#` no começo dela não abre a lista (item 3 desta issue)." - criteria BRK-01, BRK-04, BRK-05, BRK-08

## User Stories

### P1: Escolher opção no início de uma linha mantém a quebra ⭐ MVP

**Acceptance Criteria**:

1. **BRK-01** WHEN the author picks a suggestion while the `#` or `@` is the first character of a line created with Enter or Shift+Enter THEN the system SHALL keep every line break of the content
2. **BRK-02** WHEN the author picks a suggestion while the `#` or `@` is the first character of a line THEN the system SHALL place the chosen category or mention at the start of that same line
3. **BRK-03** WHEN the author picks a suggestion by ArrowDown followed by Enter, by Tab, or by click or tap THEN the system SHALL keep the line breaks in each of these ways
4. **BRK-04** WHEN the author picks a suggestion in "Editar publicação" with the marker at the start of a line THEN the system SHALL keep the line breaks, as in "Criar publicação"

### P1: Enter e Shift+Enter com a lista aberta ⭐ MVP

**Acceptance Criteria**:

1. **BRK-10** WHEN the suggestion list is open and the author presses Enter or Tab THEN the system SHALL pick the active option
2. **BRK-11** WHEN the suggestion list is open and the author presses Shift+Enter THEN the system SHALL close the list, keep the typed `#` or `@` as text, and insert a line break, so the next typed text starts on the new line

### P1: Quebra de linha como separador do gatilho ⭐ MVP

**Acceptance Criteria**:

1. **BRK-05** WHEN the author types `#` or `@` as the first character of a new line and the previous line does not end with a space THEN the system SHALL open the suggestion list, in "Criar publicação" and "Editar publicação", on mobile and desktop
2. **BRK-06** WHEN the author types `#` or `@` at the start of the content, after a space, or at the start of a new line after a previous line ending with a space THEN the system SHALL keep opening the suggestion list as today
3. **BRK-07** WHEN the `#` or `@` comes right after a letter or digit on the same line THEN the system SHALL not open the suggestion list
4. **BRK-08** WHEN the list opens for a marker at the start of a new line and the author picks an option THEN the system SHALL replace only the marker and its query, keeping the line break and the previous line
5. **BRK-09** The change SHALL keep the suggestion list and the "Carregando" balloon just above the line of the `#` or `@` being typed, aligned to the character, as delivered by #1179

### P1: Chip do editor só com as letras verdes ⭐ MVP

**Acceptance Criteria**:

1. **BRK-14** WHEN a `#` category or `@` mention is shown inside the editor of "Criar publicação" or "Editar publicação", picked from the list or typed, THEN the system SHALL show it with green letters only, without background, padding or rounded corners, as the published post shows it

Causa: o estilo `.tag-chip` em `shared/rich-text/editor-styles.ts` define `background: mintHighlight` (`rgba(160, 243, 208, 0.55)`), `padding: 0 4px` e `border-radius: 6px`. Não é estado de seleção, foco nem efeito do protótipo: a `dev` atual mostra o mesmo fundo ao escolher uma categoria e ao digitar uma categoria no meio da linha. O fundo existe desde a criação do chip, em `f3404ef8` (2026-12-20 11:12, UTC-3, "fix(feed): show hashtag and mention suggestions while typing"). `9abaf9fe` só moveu o estilo de arquivo e `509ae3ba` (#872) só trocou a cor literal pelo token. No post publicado, `a.tag-link` tem fundo transparente e só as letras verdes.

### P1: Espaço depois da opção escolhida ⭐ MVP

**Acceptance Criteria**:

1. **BRK-15** WHEN the author picks a category or mention from the suggestion list and then keeps typing THEN the system SHALL keep the space inserted after the chosen option, so the next text does not stick to it

Causa: `pickSuggestion` insere um espaço comum depois do chip e deixa o cursor depois dele. No Chrome, a próxima letra digitada substitui esse espaço comum em vez de entrar depois dele. O espaço digitado pelo usuário depois de uma tag vira `&nbsp;` e não é substituído. A correção insere o espaço depois do chip como `\u00a0`, igual ao que o navegador faz e ao que a categoria digitada já grava.

### P1: Regressão e jornada E2E ⭐ MVP

**Acceptance Criteria**:

1. **BRK-12** The change SHALL include regression tests named with #1186 that fail on the current code for items 1, 2 and 3 and pass with the fix
2. **BRK-13** The change SHALL update the composer E2E journey in the same PR with the three items, on desktop and mobile

**Independent Test**: Reproduzir os três itens na `dev` e no código corrigido, na criação e na edição, e rodar a jornada E2E.

---

## Design inline

- `editor-dom.ts`: posição do caractere que começa no índice, avançando para o nó seguinte quando o índice cai no fim de um nó e há outro depois; texto até o cursor com as quebras registradas à parte, na contagem sem quebras.
- `RichTextEditor.tsx`: usar a posição do caractere no início do trecho apagado em `pickSuggestion` e em `decorateCompletedTag`; calcular o gatilho sobre o texto com quebras e descontar as quebras anteriores ao início da marcação.
- `editor-styles.ts`: `.tag-chip` fica sem fundo, sem padding e sem raio, mantendo a cor `mintDark` das letras.
- `RichTextEditor.tsx`: o espaço inserido depois da opção escolhida é `\u00a0`.
- `MentionTextarea.tsx`: repassa `shiftKey` ao `handleKey`.
- `suggestions.ts`: `handleKey` recebe `shiftKey`; com a lista aberta, Shift+Enter fecha a lista e devolve falso, para o editor quebrar a linha.

## Sources

- #1186 - objetivo, três itens e critérios
- `/workspace/demandas/quebra-linha-1186/` - prints antes e depois do protótipo, celular e computador
- `myportfy-frontend/src/shared/rich-text/editor-dom.ts`, `RichTextEditor.tsx`, `shared/mentions/suggestions.ts`, `MentionTextarea.tsx`

---

## Proofs and build

**Run frontend**: `cd myportfy-frontend && npx vitest run src/shared/mentions src/shared/rich-text src/features/feed/components/PostModal --reporter=verbose`
**Run e2e**: `cd myportfy-frontend && npx playwright test e2e/post-composer-suggestions.spec.ts --reporter=list`
**Build**: `(cd myportfy-frontend && npm test && npm run build) && python3 scripts/check-no-emoji.py && python3 scripts/check-no-native-dialogs.py && python3 scripts/check-no-em-dash.py`
