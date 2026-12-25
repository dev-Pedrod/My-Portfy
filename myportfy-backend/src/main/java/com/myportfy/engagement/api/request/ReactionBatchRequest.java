package com.myportfy.engagement.api.request;

import java.util.List;
import java.util.UUID;

/**
 * Lote de reações (#787): o estado desejado por alvo ao fim da
 * janela do cliente — não os cliques. {@code type} nulo é "sem
 * reação"; {@code at} é o instante do cliente em epoch millis, o
 * desempate anti-ressurreição entre aparelhos.
 */
public record ReactionBatchRequest(List<Item> reactions) {

    public record Item(String target, UUID id, String type, Long at) {}
}
