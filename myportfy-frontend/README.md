# MyPortfy — Front-end

Interface web do My-Portfy (plataforma de portfólios): home, login,
cadastro, feed, recuperação de senha e o template público de
portfólio.

## Stack

- React 19 + TypeScript (modo `strict`)
- Vite (dev server, build e preview) — substituiu o Create React App
- styled-components 6 (tema em `src/assets/styles/theme.ts`)
- react-router-dom 7
- axios 1
- Vitest + Testing Library

O gerenciador de pacotes é o **npm** (`package-lock.json`); o antigo
`yarn.lock` foi removido na migração para o Vite. Não use yarn neste
projeto para não gerar lockfiles divergentes.

## Como rodar

Requer Node 20+ (desenvolvido com Node 24).

```bash
npm install
npm run dev        # http://localhost:3000
```

Outros scripts:

```bash
npm run build      # typecheck (tsc --noEmit) + build em dist/
npm run preview    # serve o build de produção
npm test           # Vitest (run único)
npm run typecheck  # apenas o TypeScript
```

## Configuração

A URL da API é definida pela variável `VITE_API_BASE_URL`
(veja `.env.example`). Sem ela, o front usa `http://localhost:8080`.

## Autenticação

A sessão é mantida pelo cookie **httpOnly** `myportfy_token`,
definido pelo back-end no login (`POST /login`) e limpo no
`POST /auth/logout`. O front não lê nem guarda o token: o axios usa
`withCredentials: true` e o navegador envia o cookie. No
`localStorage` ficam apenas os dados públicos do usuário
(`my-portfy:_current`), para restaurar a interface após um reload;
se o cookie expirar, a API responde 401/403 e o front desloga.

Mensagens de feedback (sucesso/erro) são exibidas por um toast em
memória (`src/contexts/toast.tsx`), sem uso de `localStorage`.

## Rotas

| Rota                    | Descrição                                  |
| ----------------------- | ------------------------------------------ |
| `/`                     | Home                                       |
| `/signin`               | Login                                      |
| `/signup`               | Cadastro                                   |
| `/forgot`               | Esqueci a senha                            |
| `/reset-password/:token`| Definir nova senha                         |
| `/feed`                 | Feed (requer login)                        |
| `/test`, `/test/:id`    | Template do portfólio em modo de edição    |
| `/:username`            | Portfólio público (somente leitura)        |

Limitação conhecida: a API atual só resolve o template pelo id
numérico (`GET /templates/:id`), então `/:username` ainda renderiza
o template genérico sem buscar os dados do usuário. Quando existir
um endpoint por username, a busca deve ser feita em
`src/portfolio/portfolio-components/p-navbar` (ou no template).

## Identidade visual

Fundo claro `#FCFCFC`, verde-menta `#A0F3D0`/`#5CEBAE` como cor de
destaque, navy `#101522` para texto, carmesim `#DC143C` para erros,
Montserrat nos títulos e Open Sans no texto. Como o menta puro não
tem contraste suficiente para texto sobre fundo claro, textos e
links usam o menta escuro `#0E7A4F` (contraste AA) e o texto sobre
fundos em menta é sempre navy. Os tokens ficam em
`src/assets/styles/theme.ts`.

## Notas da migração

- `font-picker-react` (incompatível com React 19 e dependente de uma
  chave da Google Fonts embutida no código) e `react-color` foram
  substituídos por controles nativos (`select` de fontes e
  `input type="color"`) no editor da navbar do portfólio.
- O componente de teste `IconPicker`, que importava todos os pacotes
  do `react-icons` e era renderizado até no portfólio público, foi
  removido: ele colocava ~30 MB no bundle. Se o seletor de ícones
  voltar, deve usar um conjunto curado de ícones.
- Feed e template do portfólio são carregados sob demanda
  (`React.lazy` nas rotas).
