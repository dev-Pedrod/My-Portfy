# Arquitetura do front-end

Estrutura feature-based em `myportfy-frontend/src`:

```text
src/
├── features/   auth, feed, engagement, portfolio, notifications, profile
├── shared/     ui (botão, modal, toast, tokens), api, lib, types
├── routes/     composição das rotas, home e shell (navbar/sidebar)
└── assets/     imagens
```

Cada feature é dona das suas telas, componentes, hooks e estado, e
expõe uma API pública pelo `index.ts`. Feature não importa interno de
outra feature; o que é genérico sobe para `shared/`.

## Estado

- **Servidor (TanStack Query):** feed, categorias, comentários,
  reações, notificações, portfólio e usuário atual, com `staleTime`
  por tipo de dado, invalidação precisa por query key e optimistic
  update com rollback em reação e comentário. Retry só em leitura e
  nunca em 4xx; mutação nunca repete sozinha.
- **Cliente (Zustand):** sessão (`features/auth/store.ts`), UI do
  feed (filtro/busca) e rascunho do editor de portfólio persistido
  localmente com o dono, limpo ao salvar.
- Hooks por feature (`useFeed`, `useComments`, `useReactions`,
  `useNotifications`, `usePortfolio`, `useCurrentUser`) encapsulam
  chamada, cache e atualização otimista. Componente só apresenta:
  nenhuma chamada HTTP fora de `shared/api`, das `api/` das features
  e dos hooks.
- Cliente HTTP único em `shared/api/client.ts`: cookie httpOnly,
  401 encerra a sessão e volta ao login; 403 nunca desloga.

## Rotas e bundle

Home é eager; feed, editor/portfólio público, auth e conta são
lazy (`React.lazy` + `Suspense` com a tela de carregamento
original), para o chunk inicial não carregar o app inteiro.

Trocar de página abre a página nova no topo (#841): o roteador
zera a rolagem quando muda a página de fundo
(`useScrollToTopOnPageChange`, com a restauração automática do
navegador em `manual`). O modal da publicação (`/post/:id`) não
é troca de página — a página de fundo é a mesma, então abrir e
fechar o modal preserva a rolagem dela; trocar de aba ou de
ordenação dentro da mesma página muda só a query (`?aba=`,
`?scope=`, `?sort=`) e também não rola. O grupo do perfil é uma
página só para a rolagem (#1069): a chave (`pageScrollKey`)
junta `/u/:username` e os atalhos `/profile` e `/settings`
(que redirecionam para a aba do próprio perfil), então trocar
de aba — inclusive chegando pelo atalho — preserva a posição;
perfil de outra pessoa é outra chave e abre no topo. As páginas
embutidas como aba (Editar perfil, Configurações) não rolam ao
montar; soltas, abrem no topo como qualquer página.
