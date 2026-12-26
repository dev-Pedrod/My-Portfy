package com.myportfy.content.api.request;

import com.myportfy.account.domain.User;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.HashSet;
import java.util.Set;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.validator.constraints.Length;

@NoArgsConstructor
@Getter
@Setter
public class PostCreateRequest {
    @Length(max = 50, message = "O tamanho máximo do título é de 50 caracteres.")
    private String title;

    @Length(max = 12000, message = "O tamanho máximo é de 1500 caracteres.")
    @NotNull(message = "O conteúdo não pode estar vazio.")
    @NotBlank(message = "O conteúdo não pode estar em branco.")
    private String content;

    private User author;
    private Set<Long> categoriesId = new HashSet<>();

    /**
     * Exceção à preferência da conta sobre quem vê o contador de
     * visualizações (#852). Opcional: ausente, o post nasce
     * seguindo a conta do autor.
     */
    private com.myportfy.account.domain.ViewCountVisibility viewCountVisibilityOverride;
}
