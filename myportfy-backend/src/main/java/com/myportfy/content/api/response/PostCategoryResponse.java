package com.myportfy.content.api.response;

/**
 * Categoria dentro da resposta do post (#926): nesta superfície o
 * front só exibe o nome. O {@code id} sequencial segue existindo só
 * na rota de categorias ({@link CategoryResponse}), onde há uma
 * leitura dele como chave de sugestão.
 */
public record PostCategoryResponse(String name) {}
