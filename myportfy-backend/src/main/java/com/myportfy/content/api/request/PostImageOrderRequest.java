package com.myportfy.content.api.request;

import jakarta.validation.constraints.NotEmpty;
import java.util.List;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Nova ordem da galeria (#559): os {@code imageIds} são os
 * identificadores públicos (UUID) das imagens e precisam ser
 * exatamente o conjunto atual do post, na ordem desejada.
 */
@NoArgsConstructor
@Getter
@Setter
public class PostImageOrderRequest {

    @NotEmpty(message = "A ordem das imagens não pode estar vazia.")
    private List<UUID> imageIds;
}
