package com.myportfy.social.api.request;

import java.util.List;
import java.util.UUID;

/**
 * Lote de seguir (#791): o estado desejado por pessoa ao fim da
 * janela do cliente — não os cliques. {@code userId} é o publicId
 * de quem se quer (des)seguir; {@code following} é o estado final;
 * {@code at} é o instante do cliente em epoch millis, o desempate
 * anti-ressurreição entre aparelhos.
 */
public record FollowBatchRequest(List<Item> items) {

    public record Item(UUID userId, Boolean following, Long at) {}
}
