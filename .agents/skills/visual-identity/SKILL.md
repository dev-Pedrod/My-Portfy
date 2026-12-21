---
name: visual-identity
description: Identidade visual clara menta/navy do My-Portfy. Leia em toda mudança de UI/front junto com playwright-e2e; inclui QA visual com bot navegando no site e reportando prints desktop/mobile.
---

# Identidade visual (clara, menta/navy)

Regra central: **botão de cor escura não acontece.** Navy é cor de
texto, nunca fundo de botão. Interface genérica escura de IA é
regressão, não modernização.

## Paleta (tokens em `shared/ui/styles/theme.ts`)

| Uso | Cor |
|---|---|
| Fundo da página | `#FCFCFC` |
| Superfície/card | `#FFFFFF` |
| Texto principal (navy) | `#101522` |
| Menta | `#A0F3D0` |
| Menta forte (fundo de ação) | `#5CEBAE` |
| Menta escuro (texto/link AA sobre claro) | `#0E7A4F` |
| Menta suave (hover/fundo leve) | `#E4FBF1` |

Nunca hex solto em componente: use o token do tema. Fundo escuro só
onde não é ação nem leitura principal (backdrop de foto, rodapé) —
e mesmo assim com justificativa no PR.

## Tipografia

- Títulos e botões: **Montserrat** (`theme.font.family.heading`).
- Texto corrido: **Open Sans** (`theme.font.family.body`).
- UI em pt-BR, sem emoji em nenhum lugar: ícone `react-icons` no
  lugar (guard `scripts/check-no-emoji.py` no CI).

## Botões (sempre `shared/ui/styles/button-styles.ts`)

- **Primário**: fundo menta forte `#5CEBAE`, texto navy; hover
  menta `#A0F3D0`. Nunca navy/preto de fundo, nunca texto branco
  sobre menta (contraste insuficiente).
- **Secundário**: superfície branca, borda do tema, texto navy;
  hover fundo menta suave e borda menta forte.
- **Ghost**: transparente, texto navy; hover menta suave com texto
  menta escuro.
- **Chip/segmentado ativo**: menta ou menta forte com texto navy —
  o estado ativo nunca inverte para fundo navy.
- **Perigo**: só ação destrutiva confirmada; fundo claro avermelhado
  com texto vermelho escuro, ou vermelho com texto branco apenas no
  botão final de confirmação destrutiva.
- **Desabilitado**: fundo `#E7ECE9`, texto `#6B7686`, sem hover.
- **Focus**: anel visível `focusRing` (#0E7A4F) em `:focus-visible`,
  nunca removido sem substituto.
- Alturas dos tokens `theme.controls` (small/medium/large); botões
  lado a lado com o mesmo tamanho. Alvo de toque mínimo de 44px no
  mobile.

## Contraste e mobile

- Texto normal AA (4.5:1) e texto grande/UI 3:1, conferidos nos
  pares reais (navy sobre menta forte, menta escuro sobre branco).
- Toda tela nova ou alterada conferida no viewport mobile: sem
  overflow horizontal, sem texto cortado, menu/drawer utilizável.
- Ilustrações flat estilo unDraw e tela de carregamento original
  são parte da identidade: não trocar por genérico.

## QA visual com bot (além do Playwright)

Playwright prova jornada e baseline; o QA visual prova a tela como
o usuário vê. Em mudança de UI relevante, um bot navega no site
publicado (ou preview) e reporta **prints desktop e mobile** das
telas tocadas, conferindo:

1. Identidade: fundo claro, botões menta/navy conforme acima,
   tipografia, nenhum emoji, nenhum botão escuro.
2. Layout: overflow horizontal, texto cortado, alinhamento de
   botões lado a lado, estados hover/focus/desabilitado.
3. Jornada curta da tela alterada (abrir, agir, voltar), sem
   publicar conteúdo em nome de usuário real sem autorização.

Feedback de usuário encontrado na navegação só é reportado com
texto exato entre aspas, autor/@username e link, lido por inteiro;
nunca resumir de memória nem inventar. Print sem conferência não é
QA: o relatório diz o que foi olhado e o que estava errado/certo.
