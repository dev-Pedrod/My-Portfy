package com.myportfy.content.api.request;

import java.util.List;
import java.util.UUID;

/**
 * Lote de impressões do feed (#621): os publicIds dos posts
 * efetivamente exibidos na tela, no máximo 20 por lote. Id
 * desconhecido é ignorado item a item no registro.
 */
public record PostImpressionsRequest(List<UUID> postIds) {}
