package com.myportfy.content.domain;

import static com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.myportfy.account.domain.User;
import com.myportfy.shared.domain.DomainEntity;
import jakarta.persistence.*;
import java.util.HashSet;
import java.util.Set;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.ColumnDefault;

@Setter
@Getter
@Entity(name = "_post")
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(NON_NULL)
public class Post extends DomainEntity {

    // Identificador público opaco (#474): nasce na criação e é o
    // identificador de link nas leituras públicas; o id numérico
    // interno e as FKs não mudam.
    @Column(name = "public_id", nullable = false, unique = true)
    private java.util.UUID publicId;

    @PrePersist
    void assignPublicId() {
        if (publicId == null) {
            publicId = java.util.UUID.randomUUID();
        }
    }

    private String title;

    @Column(columnDefinition = "TEXT")
    private String content;
    // LAZY como as demais associações: o feed busca os autores da página
    // em lote (projeção), sem um select de usuário por post.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "User_id")
    private User author;

    private String ImageURL;

    // Locking otimista da edição do dono (#665): incrementa a cada
    // update da entidade; salvar com a versão defasada vira 409
    // EDIT_CONFLICT em vez de sobrescrever a edição concorrente.
    @Version
    private Long version;

    // Contadores fora do caminho de escrita da entidade (#665):
    // updatable=false tira as colunas do UPDATE do flush — quem
    // escreve é só o update atômico dos repositórios de interação;
    // o insert segue gravando o 0 inicial.
    @Column(nullable = false, updatable = false)
    private int reactionCount;

    @Column(nullable = false, updatable = false)
    private int commentCount;

    // Alcance e profundidade (#621), escritos só pelos updates
    // atômicos de PostRepository/PostViewRepository: pessoas únicas
    // que viram, retornos ao detalhe, salvamentos e a soma das
    // contribuições da escada de profundidade (teto por pessoa).
    @Column(name = "view_count", nullable = false, updatable = false)
    @ColumnDefault("0")
    private int viewCount;

    // Exceção por post à preferência da conta sobre quem vê o
    // contador (#852): null segue a conta do autor; PUBLIC mostra
    // neste post; ONLY_AUTHOR oculta neste post. A visibilidade
    // efetiva é resolvida na projeção de leitura.
    @Enumerated(EnumType.STRING)
    @Column(name = "view_count_visibility_override", length = 20)
    private com.myportfy.account.domain.ViewCountVisibility viewCountVisibilityOverride;

    @Column(name = "return_count", nullable = false, updatable = false)
    @ColumnDefault("0")
    private int returnCount;

    @Column(name = "favorite_count", nullable = false, updatable = false)
    @ColumnDefault("0")
    private int favoriteCount;

    @Column(name = "engagement_score", nullable = false, updatable = false)
    @ColumnDefault("0")
    private int engagementScore;
    // Ocultado pela moderação: some das listagens e do link direto
    // para terceiros; o autor continua vendo com aviso.
    @Column(name = "hidden_at")
    private java.time.Instant hiddenAt;

    @JsonIgnore
    @ManyToMany(fetch = FetchType.LAZY, cascade = CascadeType.REFRESH)
    private Set<Category> categories = new HashSet<>();
}
