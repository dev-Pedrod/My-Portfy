# Plan — #372 — Reação Engraçado e contador em emoji empilhado

Back: `ReactionType.FUNNY` e a lista de tipos da projeção do feed
inclui FUNNY. Front: `ReactionType` e `REACTION_OPTIONS` ganham
FUNNY/Engraçado; `ReactionIcon` passa a renderizar o emoji de cada
tipo e `ReactionTypeIcons` empilha com margem negativa e z-index
crescente. O guard `scripts/check-no-emoji.py` abre exceção só para
`ReactionIcon/index.tsx`.
