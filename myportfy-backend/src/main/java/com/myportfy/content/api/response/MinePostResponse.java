package com.myportfy.content.api.response;

import java.util.UUID;

/**
 * Post do dono para o seletor de destaques do editor (#618): só os
 * campos que o seletor lê, em projeção direta — sem entidade, sem
 * autor e sem categorias.
 */
public record MinePostResponse(
        UUID publicId, String title, String content, String imageURL, int reactionCount, int commentCount) {}
