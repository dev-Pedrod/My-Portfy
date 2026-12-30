# Spec — denúncia e moderação

- Alvos: post e comentário. Motivos fechados: spam, assédio, ódio,
  conteúdo sexual, violência, desinformação, direitos autorais,
  outro; detalhe opcional de até 1000 caracteres, sanitizado (sem
  HTML). `POST /reports` exige login, e-mail confirmado e rate limit
  de conteúdo; não denuncia o próprio conteúdo (422); duplicada
  aberta do mesmo denunciante/alvo é 409; alvo inexistente é 404.
  `DELETE /reports/{publicId}` retira a própria denúncia aberta
  (endereçada pelo publicId desde a #757; id sequencial ou
  desconhecido é 404); caso sem denúncias abertas fecha como
  descartado. `GET /reports/me` lista as denúncias do próprio
  usuário nas Configurações ("Minhas denúncias", #757), em
  projeção enxuta com o recorte do conteúdo denunciado.
- Privacidade: denunciante anônimo para o denunciado e fora da fila
  (a fila mostra só agregados); autor não é notificado da denúncia,
  só da consequência (ocultado/restaurado/removido, notificação
  `MODERATION` + e-mail em 1h, com caminho de contestação); contagem
  de denúncias não é pública.
- Modelo (V34): `content_report` sem FK para o alvo, com snapshot do
  conteúdo denunciado (sobrevive à exclusão), índice parcial único de
  1 denúncia aberta por denunciante/alvo; `moderation_case` agrupa
  denúncias do mesmo alvo (único parcial para caso aberto);
  `moderation_log` registra ações humanas e automáticas com os
  componentes do score; `reporter_reputation` guarda a confiança do
  denunciante. Visibilidade por coluna `hidden_at` no post/comentário,
  filtrada nas queries existentes (feed, detalhe, perfil, salvos,
  busca, portfólio público, comentários, atividade) sem join com
  denúncia: oculto some para terceiros (link direto é 404) e o autor
  continua vendo com aviso (`hidden=true`). Oculto é inexistente
  para quem não é o autor também por id: comentários/respostas/quem
  reagiu de post oculto e respostas de comentário oculto são 404
  (inclusive anônimo), e comentar, responder, reagir (post e
  comentário) e favoritar conteúdo oculto de terceiro são 404.
  Autor não edita post/comentário oculto (409, admin mantém acesso),
  para o conteúdo sob análise não mudar nem voltar sem nova revisão.
  Denunciar conteúdo oculto responde o mesmo 404 de id inexistente e
  denúncia repetida é idempotente (mesmo recibo), sem oráculo de
  existência/estado de moderação
  genérico; o autor continua lendo e interagindo no próprio.
- Score de risco determinístico e explicável, recalculado a cada
  denúncia a partir de 1 query de agregados indexada:
  `severidade × (0,5 + confiança média) × (1 + ln(1 + velocidade/hora))
  × (1 + ln(1 + alcance)/4) × (1 + 0,5 × casos actioned anteriores do
  autor, teto 4)`. Severidade: violência/sexual/ódio 5, assédio 4,
  spam/direitos autorais 3, desinformação 2, outro 1. Componentes
  gravados no caso e no log. Confiança aprende com a decisão
  (+0,05 actioned, −0,03 dismissed, entre 0,1 e 0,95), decai para o
  neutro em 90 dias e tem teto 0,2 para conta com menos de 7 dias
  (anti-brigading: conta nova também não conta como denunciante
  confiável).
- Fila admin (`/moderacao`, só `Role.ADMIN`): casos agrupados por
  alvo, ordenados por risco, 1 query de projeção keyset
  `(risk_score desc, first_reported_at, id)`, com snapshot, motivo
  mais comum, componentes, SLA por faixa (extremo ou score ≥ 50: 4h;
  ≥ 25: 24h; ≥ 10: 72h; senão 7 dias) e ações descartar, ocultar,
  remover (post some; comentário soft-delete), restaurar e histórico.
  Caso endereçado pelo publicId (#1117, V67): as rotas
  `/moderation/cases/{publicId}/...` respondem 404 para id
  sequencial ou publicId desconhecido, e as respostas da fila e do
  histórico não carregam nenhum id sequencial — o caso sai pelo
  próprio `publicId` e o alvo pelo `targetPublicId` dele; o id
  interno só vive no cursor opaco da paginação.
  Remover comentário sincroniza a contribuição do autor no post
  como a exclusão normal (#842): decrementa o `comment_count` e
  ressincroniza a escada (flag `commented` e delta no
  `engagement_score` a partir dos comentários vivos do autor);
  autor desativado não sofre delta nenhum — a contribuição dele já
  foi revertida na desativação (#833).
  Caso resolvido não aceita outra ação (409), exceto restaurar alvo
  que continua oculto: `GET /moderation/cases?hidden=true` expõe os
  resolvidos ocultos (seção "Ocultos aguardando restauração" na tela)
  e `restore` neles desoculta, registra log e notifica o autor, para
  ocultação manual por engano ter caminho de volta. Descartar caso
  auto-ocultado (ou a retirada de todas as denúncias dele) também
  desoculta e notifica: conteúdo nunca fica oculto para sempre sem
  decisão humana de manter oculto.
- Ocultação automática só em caso extremo, com todas as condições
  juntas: motivo grave (severidade ≥ 4), score acima do limiar
  configurável (`MODERATION_AUTO_HIDE_SCORE`, padrão 20 na escala do
  score), mínimo de denunciantes distintos confiáveis
  (`MODERATION_AUTO_HIDE_MIN_TRUSTED`, padrão 5) e velocidade alta
  (`MODERATION_AUTO_HIDE_VELOCITY`, padrão 10/hora). Nasce em modo
  sombra (`MODERATION_AUTO_HIDE_ENABLED=false`): registra
  `SHADOW_WOULD_HIDE` com componentes e marca o caso, sem esconder
  nada, até calibrar com decisões reais. Ativa, é temporária, nunca
  apaga nem pune, vai para o topo da fila com SLA imediato, o autor é
  notificado com contestação e volta sozinho em 24h sem revisão
  humana (`AUTO_RESTORE_24H`, job horário de manutenção).
- Fechamento automático só para alvo excluído pelo autor, denúncia
  duplicada (409) e retirada pelo denunciante. Retenção/LGPD:
  denúncias resolvidas há mais de 180 dias têm snapshot e detalhe
  anonimizados pelo job de manutenção, mantendo só o agregado do caso.
