package com.myportfy.content.api.request;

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

    /**
     * Conteúdo opcional (#1042): post só com foto (ou só com
     * título) é válido; ausente/vazio normaliza para null no
     * {@code PostPreparation}. O teto segue o da regra de texto
     * puro (1500), com a folga do formato rico no fio.
     */
    @Length(max = 12000, message = "O tamanho máximo é de 1500 caracteres.")
    private String content;

    private Set<Long> categoriesId = new HashSet<>();

    /**
     * Exceção à preferência da conta sobre quem vê o contador de
     * visualizações (#852). Opcional: ausente, o post nasce
     * seguindo a conta do autor.
     */
    private com.myportfy.account.domain.ViewCountVisibility viewCountVisibilityOverride;
}
