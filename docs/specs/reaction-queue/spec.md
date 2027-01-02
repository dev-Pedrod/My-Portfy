# Spec — #788 — Fila de reações em lote no front (otimista, flush de 10s)

Reagir a post e a comentário deixa de ser uma mutation por clique e
passa a funcionar como as visualizações: uma fila local persistente
de **estado desejado** por alvo, clique 100% síncrono e otimista,
envio em lote para `POST /posts/reactions/batch` (contrato da #787)
e reconciliação por item com o resumo autoritativo do servidor.

## Comportamento

- **Item da fila** (um por alvo, post ou comentário):
  `{ target: POST|COMMENT + publicId, desired: tipo|null, base:
tipo|null, at }`. Reagir, trocar e desreagir colapsam num item;
  `desired === base` remove o item — zero tráfego.
- **Persistência**: localStorage `myportfy:reaction-queue:v1`, teto
  de 200 alvos, validade de **24h**. Logout e expiração de sessão
  limpam a fila (reação pendente não vaza entre contas).
- **Clique**: síncrono em post, comentário do fio e prévia do
  comentário relevante (que nem otimista era). Somem o
  `disabled={reacting}`, a guarda anti-clique, o `await` e o toast
  do caminho de reação.
- **Flush**: timer de **10s**, lote de **20 itens**,
  `visibilitychange` para hidden, `online` e, no `pagehide`,
  `fetch` keepalive sem reconciliação (o item fica na fila e
  confirma no próximo acesso). Transporte normal pelo cliente axios
  (401 ganha refresh do interceptor).
- **Reconciliação por item**: `APPLIED` adota o resumo do servidor
  daquele alvo; clique durante o voo não é sobrescrito — a resposta
  vira a nova `base` e o item segue com o `desired` novo;
  `DISCARDED` reverte só aquele alvo, em silêncio.
- **Erros do lote inteiro**: rede/5xx mantém itens e tela (tenta no
  próximo ciclo); 401 limpa a fila junto com a sessão; 403 com
  código `EMAIL_NOT_CONFIRMED` reverte o lote e **dispara o aviso
  inline** de confirmação de e-mail na superfície do post —
  decisão do João.
- **Clique sem e-mail confirmado (#1068)**: com a pendência
  conhecida pelo "me", o clique nem entra na fila nem pinta a
  reação — o aviso inline dispara na hora, pelo mesmo evento do
  403, com o texto da ação de interagir e a caixa compartilhada
  da escrita (menta suave, X no canto superior, reenvio como
  texto sublinhado). O 403 do lote segue como rede de segurança
  para o estado desatualizado.
- **Reload com fila pendente**: a superfície mostra o `desired`
  sobre o dado do servidor, com o contador ajustado só pelo meu
  delta a partir da `base` gravada
  (`count + (desired?1:0) − (base?1:0)`); o primeiro flush do ciclo
  confirma ou reverte.
- **Adoção de prop sem eco (#830)**: a superfície do post espelha o
  display no cache de onde a prop nasce; o hook só adota prop que
  difira do último display exibido. Prop igual ao display é o eco
  da própria pintura — adotá-la na reversão de um `DISCARDED`
  (ex.: o `STALE` do reenvio pós-keepalive) desfazia a reversão e
  prendia a adoção e o espelho num loop infinito de render (barra
  piscando e página branca). Com a guarda, a reversão assenta no
  estado do servidor.
- **Bandeja de tipos no toque (#830)**: hover e foco só abrem a
  bandeja para mouse e teclado. No toque, os eventos sintéticos de
  mouseenter/foco do Safari iOS abriam a bandeja sob o dedo e o
  navegador engolia o click — reagir exigia dois toques. Toque
  curto reage de primeira; no toque, a bandeja é só do toque longo.

## Constituição (como esta spec a respeita)

Segue `docs/specs/constitution.md`: identidade visual intocada
(aviso inline usa tokens do tema, sem emoji fora das reações, ícone
react-icons); performance no cliente (gestos colapsam, no máximo 1
requisição por ciclo); contrato do lote é o da #787 sem invenção de
campo; arquivos de lógica abaixo do teto de 300 linhas do front.
