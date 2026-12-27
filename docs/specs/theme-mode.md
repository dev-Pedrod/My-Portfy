# Modo de aparência (claro/escuro)

Issue #873, sobre a tokenização da #872. O tema claro é o padrão e a
identidade original do produto; o escuro é uma paleta própria,
aprovada pelo João em 2026-12-26 — não um dark genérico.

## Modos e resolução

- Três modos: **Claro**, **Escuro** e **Sistema**
  (`ThemeMode = 'light' | 'dark' | 'system'`).
- A escolha mora **só nas Configurações**, no cartão **Aparência**:
  sol (FiSun) para Claro e lua (FiMoon) para Escuro, em ícone;
  "Sistema" em texto. Não há atalho na navbar nem em outra tela.
- **Primeiro acesso é sempre no claro**: sem preferência gravada, o
  modo é `light`, mesmo que o sistema esteja em escuro.
- "Sistema" segue o `prefers-color-scheme` do dispositivo **ao
  vivo** (listener de `matchMedia`): mudou no sistema, muda no site
  sem recarregar.
- A preferência persiste **no aparelho**, em
  `localStorage['myportfy:theme-mode']` (`light`/`dark`/`system`).
  Não vai ao servidor nem acompanha a conta: é do dispositivo.
  Valor gravado inválido cai para `light`.
- Quem resolve é o `ThemeModeProvider`
  (`src/shared/ui/styles/theme-mode.tsx`): guarda o modo, resolve a
  paleta (`theme` ou `darkTheme`) e alimenta o `ThemeProvider` do
  styled-components. Componentes leem `useThemeMode()` quando
  precisam do modo resolvido (logo, artes, toast).

## Paleta escura (sálvia D)

Os mesmos nomes de token do tema claro, com valores por papel —
nenhum componente escolhe cor por modo; quem troca é o tema.

| Papel | Claro | Escuro |
| --- | --- | --- |
| Fundo (`background`) | `#FCFCFC` | `#0D1220` |
| Superfície (`surface`) | `#FFFFFF` | `#161E30` |
| Preenchimento principal (`mint`) | `#A0F3D0` | `#5A9E85` |
| Texto/link/foco (`mintStrong`/`mintDark`/`focusRing`) | `#5CEBAE`/`#0E7A4F` | `#8FC3AB` |
| Texto (`text`/`navy`) | `#101522` | `#EEF3F1` |
| Superfície navy sólida (`navySurface`/`footerBackground`) | `#101522` | `#0A0E18` |
| Carmesim (`crimson`) | `#DC143C` | `#DC143C` (não muda) |

- A família `#45B07F/#6FC7A5` foi testada e **rejeitada** pelo João;
  a sálvia aprovada é `#5A9E85` (preenchimento) e `#8FC3AB`
  (texto/link/foco, um degrau acima).
- `navy` vira cor de primeiro plano no escuro (é o papel dele nos
  usos de texto); fundo navy sólido usa `navySurface`.
- Tokens "sobre mídia" (selo, bolinha e controle sobre foto) **não
  mudam**: foto é foto nos dois modos.
- Manchas das telas de autenticação (`blob`/`blobStrong`/`pageWash`):
  menta no claro; no escuro, tons navy **mais claros** que o fundo
  (`#1E293D`/`#232E47`/`#161E30`) — a versão mais escura ficou
  invisível no QA do João.
- Elipse atrás da ilustração de autenticação
  (`welcomeArtFrom`/`welcomeArtTo`): no escuro, a variante clara
  `#1E293D → #161E30`.

## Marca e ilustrações

- A logo tem as cores gravadas no SVG, então cada variante é um
  arquivo de **mesma geometria**: `BrandLogo`/`BrandLogoMark`
  (`src/shared/ui/BrandLogo`) escolhem `logo.svg`/`logo-m.svg` no
  claro e `logo-dark.svg`/`logo-m-dark.svg` no escuro — no escuro,
  o wordmark PORTFY vai em `#8FC3AB`/`#5A9E85`. A arte da logo não
  muda; favicon e ícones do PWA seguem no fundo branco (#828).
- Ilustrações unDraw: cada arte usada tem uma cópia `*-dark.svg`
  com a **mesma geometria e só o verde remapeado**
  (`#A0F3D0 → #5A9E85`); nenhuma outra cor é invertida — o traço
  escuro do Bug e do portfolio continua escuro no modo escuro
  (aprovado assim). A escolha é do hook `useThemedArt`
  (`src/shared/ui/ThemedArt`) ou de mapa equivalente
  (TemplatesSection, SectionRenderer).
- Os avatares padrão por gênero (`shared/lib/avatar.ts`) têm
  variante escura com a mesma regra: `female_avatar-dark.svg`,
  `PeopleAvatar-dark.svg` e `neutral_avatar-dark.svg`, só com o
  verde remapeado (o masculino não tem verde na arte original —
  a variante dele é idêntica à clara). `resolveAvatarUrl(user, dark)` segue pura e com
  o mesmo comportamento no claro; quem está num componente usa o
  hook `useAvatarResolver` (`src/shared/ui/useAvatarResolver.ts`),
  que lê o modo resolvido e devolve o resolvedor já ciente do
  tema — é ele que alimenta todos os lugares onde o avatar padrão
  aparece (feed, comentários, reações, notificações, busca,
  listas sociais, barras de navegação e perfil). A foto real do
  usuário é a mesma nos dois temas: o escuro troca **só** o avatar
  padrão de quem não tem foto.

## Controles do navegador e toast

- `color-scheme` do documento acompanha o modo resolvido
  (radio/checkbox/select/scrollbar/autofill nativos no tema).
- `accent-color` global no verde do tema (`mintDark`) para
  radio/checkbox; autofill com fundo e texto do tema, sem o
  branco/amarelo padrão do navegador.
- Toasts (Sonner) recebem `theme` pelo modo resolvido — o
  `theme="light"` fixo fazia o toast sair branco no escuro. Os
  estilos próprios do toast miram
  `[data-sonner-toast][data-styled='true']` para vencer os estilos
  base da lib nos dois modos (filete e sombra valem também no
  claro).

## Superfícies leem o tema vigente, nunca o módulo

- Estilo de componente lê o tema do `ThemeProvider` (prop do
  styled-components ou `useTheme()`), nunca o import estático
  do tema claro: o import congela os valores do claro no
  escuro. A rodada 10 achou cinco escapes (#909): véu do
  FileDrop, confete do cadastro, keyframes `pulseRing` do
  assistente de cadastro (nascem dentro do `PulseWrap`, onde há
  tema), borda de "senha válida" do UpdatePassword e o widget
  do Turnstile (parâmetro `theme` pelo modo resolvido, #929).
  No claro, nada muda: são os mesmos tokens.

## Testes

- Unidade (`theme-mode.test.tsx`): primeiro acesso claro mesmo com
  sistema escuro, modo salvo, valor inválido, "Sistema" ao vivo
  pelo listener, persistência e `color-scheme`.
- Unidade (`BrandLogo.test.tsx`, `ThemedArt.test.tsx`,
  `SettingsPage.test.tsx`): troca de arquivo por modo e o cartão
  Aparência (aria-pressed + persistência).
- Unidade (`avatar.test.ts`, `useAvatarResolver.test.tsx`):
  avatar padrão dos três gêneros nos dois temas, foto real
  inalterada no escuro e foto legada caindo no padrão dark.
- Unidade (`theme.test.ts`, `theme-escapes.test.tsx`): os
  escapes da #909 — tokens nos dois temas, fontes sem o import
  estático e o CSS gerado do véu, do confete e do anel sob
  cada tema.
- E2E (`e2e/theme-mode.spec.ts`, @smoke, desktop e mobile): abrir
  Configurações, trocar para Escuro, conferir o fundo aplicado e a
  persistência ao recarregar; voltar para Claro.
