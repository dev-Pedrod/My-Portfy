package com.myportfy.content.api.request;

import com.myportfy.shared.api.response.ResponseBase;
import jakarta.validation.constraints.NotBlank;
import java.util.HashSet;
import java.util.Set;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.validator.constraints.Length;

@Getter
@Setter
@NoArgsConstructor
public class PostUpdateRequest extends ResponseBase {

    @Length(max = 50, message = "O tamanho máximo é de 50 caracteres.")
    private String title;

    @NotBlank(message = "O conteúdo não pode estar em branco.")
    @Length(max = 12000, min = 1, message = "O tamanho deve ser entre 1 e 1500 caracteres.")
    private String content;

    private Set<Long> categoriesId = new HashSet<>();

    /**
     * Versão que a tela de edição carregou (#665). Opcional: front
     * antigo não manda e a edição segue sem a checagem do cliente —
     * o {@code @Version} da entidade continua protegendo no flush.
     */
    private Long version;
}
