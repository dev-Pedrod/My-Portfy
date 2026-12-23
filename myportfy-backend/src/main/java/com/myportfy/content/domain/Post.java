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

    @Column(nullable = false)
    private int reactionCount;

    @Column(nullable = false)
    private int commentCount;
    // Ocultado pela moderação: some das listagens e do link direto
    // para terceiros; o autor continua vendo com aviso.
    @Column(name = "hidden_at")
    private java.time.Instant hiddenAt;

    @JsonIgnore
    @ManyToMany(fetch = FetchType.LAZY, cascade = CascadeType.REFRESH)
    private Set<Category> categories = new HashSet<>();
}
