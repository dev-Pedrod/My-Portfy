package com.myportfy.content.api.response;

/**
 * Categoria dentro da resposta do post. O nome é o que o front
 * exibe; o {@code id} entrou na #1196: o link da hashtag no texto
 * do post abre a busca filtrada pela categoria, e montar esse
 * destino é um consumidor identificado do id (categorias são a
 * exceção conhecida à regra do publicId). Fora daqui, o id
 * sequencial de categoria segue só na rota de categorias
 * ({@link CategoryResponse}).
 */
public record PostCategoryResponse(Long id, String name) {}
