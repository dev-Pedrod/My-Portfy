---
name: network-performance
description: Performance de rede do My-Portfy (round-trips, cache HTTP, payload, timeout/retry, tempo real). Leia antes de criar endpoint, integração externa, polling ou chamada entre serviços.
---

# Performance de rede

Topologia real: Netlify (front + proxy `/api`) → Render free
(back, dorme) → Neon Postgres em São Paulo e Redis Upstash em
Oregon. Distância física é latência por round-trip: já medimos
cache longe custando mais que a query perto. Cada ida e volta
conta, e se mede, não se estima.

## Regras

1. **Conte round-trips, não só bytes.** Uma tela = o mínimo de
   chamadas; nada de waterfall (chamada que só começa depois da
   outra sem depender dela) nem N+1 de HTTP (uma chamada por
   item da lista). Agregue no endpoint ou busque em paralelo.
2. **Cache na camada certa.** Dado igual para todo mundo: cache
   HTTP (`Cache-Control`/ETag) e CDN na borda antes de Redis;
   Redis só depois da query certa (ver
   `high-performance-persistence`). Dado pessoal nunca em chave
   ou resposta pública compartilhada.
3. **Payload enxuto e comprimido.** DTO só com o que a tela
   exibe, paginação em lista, compressão (gzip/brotli) ativa e
   imagem no tamanho de exibição, comprimida no cliente. Campo
   novo em resposta de lista é custo multiplicado por item.
4. **Conexão reaproveitada.** Keep-alive e pool dimensionados
   (Hikari enxuto no free tier, cliente HTTP com pool), nunca
   abrir conexão nova por requisição nem prender conexão durante
   chamada externa lenta.
5. **Timeout sempre, retry com critério.** Toda chamada externa
   (Brevo, Cloudinary, Redis) tem timeout curto e explícito.
   Retry só em falha transitória e operação idempotente, com
   backoff exponencial + jitter e teto de tentativas; retry sem
   jitter vira tempestade sincronizada contra provedor free.
6. **Tempo real pelo custo certo.** Atualização esporádica:
   polling com intervalo e pausa em aba oculta. Fluxo
   servidor→cliente: SSE. Bidirecional de verdade: WebSocket.
   Não abra socket permanente para o que um polling espaçado ou
   a invalidação do TanStack Query resolve.
7. **Distância app↔banco/cache se mede.** Antes de adicionar
   camada remota, meça o round-trip da região real do deploy;
   camada longe pode ser mais lenta que ir direto. Cold start do
   Render free é fato do ambiente: não mascare com retry infinito
   no cliente.
8. **Falha de rede é estado da UI.** Loading, erro com retry
   manual e dado velho sinalizado; 401/403/5xx nunca derrubam a
   sessão nem mostram erro cru (ver `code-review`).

## Checklist antes de commit

- [ ] Round-trips da tela contados, sem waterfall nem N+1 HTTP?
- [ ] Cache HTTP/CDN avaliado antes de cache novo no servidor?
- [ ] Payload só com campos exibidos, lista paginada?
- [ ] Timeout explícito; retry idempotente com backoff + jitter?
- [ ] Polling/SSE/WS escolhido pelo custo, não por hábito?
- [ ] Latência medida na topologia real (regiões do deploy)?
