package com.myportfy.content.api;

import com.myportfy.identity.domain.User;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.validator.constraints.Length;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.HashSet;
import java.util.Set;

@NoArgsConstructor
@Getter @Setter
public class PostCreateDto {
    @Length(max = 50, message = "O tamanho máximo do título é de 50 caracteres.")
    private String title;

    @Length(max = 12000, message = "O tamanho máximo é de 1500 caracteres.")
    @NotNull(message = "O conteúdo não pode estar vazio.")
    @NotBlank(message = "O conteúdo não pode estar em branco.")
    private String content;

    @Length(max = 100, message = "O tamanho máximo da descrição é de 100 caracteres.")
    private String description;
    private User author;
    private Set<Long> categoriesId = new HashSet<>();
}
