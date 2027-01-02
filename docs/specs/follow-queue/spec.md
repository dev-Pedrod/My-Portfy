# Spec — #792 — Seguir em lote no front (otimista, flush de 10s)

Seguir/deixar de seguir deixa de ser uma mutation por clique e
passa a funcionar como as reações (#788): uma fila local
persistente de **estado desejado** por pessoa, clique 100%
síncrono e otimista, envio em lote para
`POST /users/follows/batch` (contrato da #791) e reconciliação
por item com o resumo autoritativo do servidor.

## Comportamento

- **Fila PRÓPRIA e separada da de reações** — decisão do João:
  outro módulo (`features/social/follows/`), outra chave de
  persistência, outro endpoint e outro bucket. O desenho é o
  mesmo da fila de reações (irmão estrutural), sem compartilhar
  estado nem transporte.
- **Item da fila** (um por pessoa): `{ userId: publicId, username,
desired: boolean, base: boolean, at }`. Seguir → desseguir →
  seguir colapsam num item; `desired === base` remove o item —
  zero tráfego.
- **Persistência**: localStorage `myportfy:follow-queue:v1`,
  teto de 200 alvos, validade de **24h**. Logout e expiração de
  sessão limpam a fila (gesto pendente não vaza entre contas).
- **Clique**: síncrono em todas as superfícies com botão de
  seguir — perfil público (cabeçalho), barra social do
  portfólio, sugestões do feed ("Criadores para conhecer"),
  busca e listas de seguidores/seguindo (todas passam pelo
  `FollowButton`). Somem o `disabled` por mutation pendente, o
  `await` e qualquer toast do caminho de seguir (o toast de erro
  de seguir já tinha saído na #790; aqui o caminho some).
- **Flush**: timer de **10s**, lote de **20 itens**,
  `visibilitychange` para hidden, `online` e, no `pagehide`,
  `fetch` keepalive sem reconciliação (o item fica na fila e
  confirma no próximo acesso). Transporte normal pelo cliente
  axios (401 ganha refresh do interceptor).
- **Reconciliação por item**: `APPLIED` adota o resumo do
  servidor daquele alvo (`following` + `followerCount`);
  `DISCARDED` reverte só aquele alvo, em silêncio.
- **Erros do lote inteiro**: rede/5xx mantém itens e tela (tenta
  no próximo ciclo); 401 limpa a fila junto com a sessão; 403
  com código `EMAIL_NOT_CONFIRMED` reverte o lote e **dispara o
  aviso inline** de confirmação de e-mail — decisão do João.
- **Clique sem e-mail confirmado (#1068)**: com a pendência
  conhecida pelo "me", o clique nem entra na fila nem vira o
  botão — o aviso dispara na hora, pelo mesmo evento do 403,
  com o texto da ação de seguir e a caixa compartilhada da
  escrita (menta suave, X no canto superior, reenvio como
  texto sublinhado). O 403 do lote segue como rede de
  segurança para o estado desatualizado.
- **Contadores**: o contador de seguidores exibido (cabeçalho do
  perfil e barra do portfólio) é o do servidor ajustado pelo meu
  delta a partir da `base` gravada
  (`count + (desired?1:0) − (base?1:0)`), via o mesmo hook que o
  botão usa — botão e contador nunca divergem.
- **Reload com fila pendente**: a superfície mostra o `desired`
  sobre o dado do servidor até o primeiro flush confirmar ou
  reverter.
- **Bloquear/silenciar NÃO são lote**: continuam imediatos nos
  endpoints unitários. Bloquear descarta o gesto pendente
  daquela pessoa na fila (`discardPendingFollowByUsername`): o
  servidor remove os follows ao bloquear e descartaria o item
  do lote com `INTERACTION_NOT_ALLOWED` — descartar na hora
  mantém o botão honesto sem esperar o flush.

## Decisões de desenho

- **Chave da fila é o publicId** (contrato do lote), não o
  username do caminho unitário. O item guarda também o username
  para a invalidação de cache por superfície na reconciliação
  (perfil/portfólio do alvo e feed Seguindo, como a mutation
  unitária fazia). `FollowButton` ganha a prop `userPublicId`;
  todas as superfícies atuais têm o publicId (autor do post,
  resultado da busca, item da lista, dono do perfil/portfólio).
  Sem publicId, o botão mostra o estado do servidor e o clique
  não enfileira (degradação explícita, espelhando o
  `publicId?: string` opcional do tipo `User` compartilhado).
- **`useFollowUiStore` removida**: o override otimista por
  username existia para sincronizar os botões de uma pessoa; a
  fila + eventos por alvo fazem esse papel agora (a store de
  bloqueio/silêncio, separada, fica).
- **`useToggleFollow` removido** junto: era o hook do caminho
  unitário. Os wrappers `followUser`/`unfollowUser` de
  `api/follow.ts` ficam sem chamadores no caminho de seguir até
  a remoção da #793, como decidido.
- **Aviso de e-mail**: o componente é espelhado
  (`FollowEmailNotice`), não compartilhado com o das reações —
  cada fila tem seu provider e seu estado de aviso, e as filas
  são módulos independentes por decisão. Como o botão de seguir
  mora em superfícies variadas (não há um "componente do post"
  único), o aviso é instância única renderizada pelo provider
  da fila em posição fixa, com os tokens do tema.
- **Corrida clique × flush numa fila booleana**: o gesto
  durante o voo que volta exatamente à `base` colapsa o item
  (é a semântica de estado desejado); a resposta do voo em
  andamento vira o estado exibido. É o mesmo compromisso da
  fila de reações nesse gesto — com dois estados, não existe
  terceiro `desired` para o ramo `superseded` alcançar por
  toggle (o ramo fica como rede de segurança do passe).

## Constituição (como esta spec a respeita)

Segue `docs/specs/constitution.md`: identidade visual intocada
(aviso inline usa tokens do tema, sem emoji, ícone react-icons);
performance no cliente (gestos colapsam, no máximo 1 requisição
por ciclo); contrato do lote é o da #791 sem invenção de campo;
arquivos de lógica abaixo do teto de 300 linhas do front.
