package com.myportfy.content.api.response;

import static com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * Categoria dentro da resposta do post. O nome é o que o front
 * exibe; o {@code id} só sai nas projeções de lista (feed, busca,
 * perfil, salvos), onde o link da hashtag no texto do post abre a
 * busca filtrada pela categoria (#1196) — esse é o consumidor
 * identificado do id (categorias são a exceção conhecida à regra
 * do publicId). Nas respostas montadas da entidade (detalhe do
 * post), o id vai nulo e some do JSON: o detalhe não tem esse
 * consumidor (ResponseMinimizationIntegrationTest).
 */
@JsonInclude(NON_NULL)
public record PostCategoryResponse(Long id, String name) {}
