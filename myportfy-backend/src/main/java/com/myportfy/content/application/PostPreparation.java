package com.myportfy.content.application;

import com.myportfy.content.domain.Category;
import com.myportfy.content.domain.Post;
import com.myportfy.content.domain.RichTextSanitizer;
import com.myportfy.content.domain.TextTags;
import com.myportfy.shared.domain.InteractionException;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import lombok.extern.slf4j.Slf4j;

/** Normalização de conteúdo e resolução de categorias do post. */
@Slf4j
final class PostPreparation {

    private PostPreparation() {}

    static void normalizeContent(Post object) {
        object.setContent(normalizedText(object.getContent()));
        object.setTitle(
                object.getTitle() == null
                        ? ""
                        : object.getTitle().replaceAll("\\s+", " ").trim());
    }

    /**
     * Texto do post (#1042): ausente, vazio, só espaços ou só
     * marcação sem texto puro normaliza para {@code null} — um
     * estado só no banco, nunca string vazia — e pula a
     * sanitização. Com texto, sanitiza no servidor e o limite de
     * 1500 é de texto puro, sem contar a marcação de formatação.
     */
    private static String normalizedText(String rawContent) {
        if (rawContent == null || RichTextSanitizer.plainText(rawContent).isBlank()) {
            return null;
        }
        String sanitized = RichTextSanitizer.sanitize(rawContent.trim());
        if (RichTextSanitizer.plainLength(sanitized) > 1500) {
            throw InteractionException.unprocessable(
                    "POST_CONTENT_LENGTH", "O conteúdo deve ter no máximo 1500 caracteres.");
        }
        return sanitized;
    }

    /**
     * Invariante do post (#1042): título, texto ou foto — nunca os
     * três vazios ao mesmo tempo. Vale na edição (a criação aceita
     * o post vazio porque as fotos sobem depois, em chamadas
     * separadas; o resíduo é recolhido pela limpeza diária).
     */
    static void requireNotEmpty(String title, String content, boolean hasImage) {
        boolean hasTitle = title != null && !title.isBlank();
        boolean hasText =
                content != null && !RichTextSanitizer.plainText(content).isBlank();
        if (!hasTitle && !hasText && !hasImage) {
            throw InteractionException.unprocessable("POST_EMPTY", "A publicação está vazia.");
        }
    }

    static void addCategories(
            CategoryService categoryService, Post object, Set<Long> categoriesId, boolean fallbackToBase) {
        // Hashtags existentes mandam: #Tecnologia vincula a categoria e
        // dispensa seleção manual. Sem hashtag válida, vale o fluxo antigo.
        List<Category> fromHashtags =
                categoryService.resolveHashtags(TextTags.hashtags(RichTextSanitizer.plainText(object.getContent())));
        if (!fromHashtags.isEmpty()) {
            object.getCategories().clear();
            // Teto de categorias vinculadas; hashtag excedente
            // continua texto comum na publicação.
            object.getCategories()
                    .addAll(fromHashtags.stream()
                            .limit(PublishPost.MAX_CATEGORIES)
                            .toList());
            return;
        }
        Set<Long> ids = categoriesId == null ? Set.of() : categoriesId;
        if (ids.size() > PublishPost.MAX_CATEGORIES) {
            throw new InteractionException(
                    org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY,
                    "TOO_MANY_CATEGORIES",
                    "A publicação aceita no máximo " + PublishPost.MAX_CATEGORIES + " categorias.");
        }
        List<Category> categories = ids.isEmpty() ? List.of() : categoryService.findAllById(new ArrayList<>(ids));
        if (!categories.isEmpty()) {
            object.getCategories().addAll(categories);
        } else if (fallbackToBase) {
            log.info("No valid category, adding base category to post");
            object.getCategories().add(categoryService.findOrCreateBaseCategory());
        }
    }
}
