package com.myportfy.content.domain;
import com.myportfy.identity.domain.User;
import com.myportfy.shared.domain.DomainEntity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import jakarta.persistence.*;
import java.util.HashSet;
import java.util.Set;

import static com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL;

@Setter @Getter
@Entity(name = "_post")
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(NON_NULL)
public class Post extends DomainEntity{

    private String title;
    @Column(columnDefinition = "TEXT")
    private String content;
    private String description;
    // LAZY como as demais associações: o feed busca os autores da página
    // em lote (projeção), sem um select de usuário por post.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "User_id")
    private User author;
    private String ImageURL;
    @Column(nullable=false) private int reactionCount;
    @Column(nullable=false) private int commentCount;
    // Ocultado pela moderação: some das listagens e do link direto
    // para terceiros; o autor continua vendo com aviso.
    @Column(name = "hidden_at") private java.time.Instant hiddenAt;

    @JsonIgnore
    @ManyToMany(fetch = FetchType.LAZY, cascade = CascadeType.REFRESH)
    private Set<Category> categories = new HashSet<>();
}
