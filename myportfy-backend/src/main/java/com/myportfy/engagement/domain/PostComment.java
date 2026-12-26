package com.myportfy.engagement.domain;

import com.myportfy.account.domain.User;
import com.myportfy.content.domain.Post;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "post_comments")
public class PostComment {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Identificador público opaco (#571): nasce na criação e é o
    // identificador do comentário nas respostas e nas rotas; o id
    // numérico interno e as FKs não mudam.
    @Column(name = "public_id", nullable = false, unique = true)
    private java.util.UUID publicId;

    @PrePersist
    void assignPublicId() {
        if (publicId == null) {
            publicId = java.util.UUID.randomUUID();
        }
    }

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "post_id", nullable = false)
    private Post post;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "author_id", nullable = false)
    private User author;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id")
    private PostComment parent;

    // Raiz do fio (#606): comentários planos têm root_id = a raiz
    // (a própria linha, quando raiz) e parent_id só diz quem foi
    // respondido. A coluna é nullable no DDL (V47) porque a raiz é
    // escrita em dois passos na mesma transação — o id só existe
    // após o primeiro insert; linha commitada está sempre populada.
    @Column(name = "root_id")
    private Long rootId;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String path;

    @Column(nullable = false)
    private int depth;

    @Column(name = "image_url", length = 1024)
    private String imageUrl;

    // Fora do caminho de escrita da entidade (#665): quem escreve é
    // só o update atômico do repositório de reações; a edição do
    // comentário nunca regrava o contador lido.
    @Column(nullable = false, updatable = false)
    private int reactionCount;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "edited_at")
    private Instant editedAt;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @Column(name = "hidden_at")
    private Instant hiddenAt;
}
