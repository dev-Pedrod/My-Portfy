package com.myportfy.content.api.response;

import static com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.myportfy.account.api.response.AuthorResponse;
import com.myportfy.engagement.api.response.ReactionSummary;
import com.myportfy.shared.api.response.ResponseBase;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@JsonInclude(NON_NULL)
public class PostResponse extends ResponseBase {
    /**
     * Id interno herdado, usado só pelos cursores keyset (feed e
     * salvos): nunca serializado (#569) — quem sai da API é o
     * {@code publicId}.
     */
    @com.fasterxml.jackson.annotation.JsonIgnore
    private Long id;

    /** Identificador público opaco (#474): o identificador de link do post. */
    private java.util.UUID publicId;

    private String title;
    private String content;
    private String ImageURL;
    /** Galeria ordenada por posição (#559); {@code ImageURL} segue como a capa (posição 0). */
    private List<PostImageResponse> images = new ArrayList<>();

    /**
     * Versão do locking otimista (#665): sai da API só onde a
     * edição precisa dela — resposta do update e detalhe lido pelo
     * autor. Nas demais superfícies fica null e some do JSON.
     */
    private Long version;

    private AuthorResponse author;
    private List<PostCategoryResponse> categories = new ArrayList<>();
    private int reactionCount;
    /** Resumo agrupado das reações (emoji + contagem, contagem desc) ao lado do contador (#855). */
    private List<ReactionSummary> reactionSummary = new ArrayList<>();

    private boolean reactedByMe;
    /** O meu emoji de reação neste post (o grafema canonizado), ou null quando não reagi (#855). */
    private String myReaction;

    private int commentCount;
    /**
     * Pessoas únicas que viram o post (#621): sai da API só quando
     * quem olha pode ver o contador — o autor sempre; os demais,
     * quando a visibilidade efetiva é PUBLIC (#852: o override do
     * post, quando existe; senão, a preferência da conta do autor,
     * cujo padrão é ONLY_AUTHOR). Fora isso fica null e some do
     * JSON — o número não sai do servidor.
     */
    private Integer viewCount;

    /**
     * Override de visibilidade do contador neste post (#852): sai
     * só para o autor, que é quem edita a exceção; para os demais
     * fica null e some do JSON.
     */
    private com.myportfy.account.domain.ViewCountVisibility viewCountVisibilityOverride;

    /** Salvo por quem olha (privado, sem contador público). */
    private boolean favoritedByMe;
    /** Ocultado pela moderação (só o autor recebe o post assim). */
    private boolean hidden;
    /**
     * Comentário relevante da publicação (#644): só a resposta do
     * feed preenche, resolvido em lote dentro do próprio caso de uso
     * (1 query para a página). Nas demais superfícies fica null e
     * some do JSON.
     */
    private com.myportfy.engagement.api.response.CommentResponse topComment;
}
