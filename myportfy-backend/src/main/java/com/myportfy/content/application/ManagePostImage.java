package com.myportfy.content.application;

import static com.myportfy.account.domain.Role.ADMIN;

import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.content.domain.Post;
import com.myportfy.content.domain.PostImage;
import com.myportfy.content.infrastructure.PostImageRepository;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.media.application.ImageCleanupService;
import com.myportfy.media.application.ImageConversion;
import com.myportfy.media.application.ImageStorageService;
import com.myportfy.platform.infrastructure.cache.DistributedCache;
import com.myportfy.shared.domain.AuthorizationException;
import java.awt.image.BufferedImage;
import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Imagem da publicação: troca e remoção com limpeza da anterior. */
@Service
@Slf4j
public class ManagePostImage {

    private static final String UPDATE_AUTHORIZARTION_EXCEPTION_MESSAGE =
            "Você não pode alterar a postagem de outras pessoas...";

    private final PostRepository postRepository;
    private final PostImageRepository postImageRepository;
    private final ImageStorageService imageStorageService;
    private final ImageCleanupService imageCleanup;
    private final CurrentUserProvider currentUser;
    private final DistributedCache cache;

    public ManagePostImage(
            PostRepository postRepository,
            PostImageRepository postImageRepository,
            ImageStorageService imageStorageService,
            ImageCleanupService imageCleanup,
            CurrentUserProvider currentUser,
            DistributedCache cache) {
        this.postRepository = postRepository;
        this.postImageRepository = postImageRepository;
        this.imageStorageService = imageStorageService;
        this.imageCleanup = imageCleanup;
        this.currentUser = currentUser;
        this.cache = cache;
    }

    @Transactional
    public URI uploadImage(BufferedImage image, Post post, String fileName, Long userLoggedInId) {
        PostVisibility.requireNotHiddenFromStranger(post, userLoggedInId, currentUser.hasRole(ADMIN));
        PostVisibility.requireNotHidden(post, currentUser.hasRole(ADMIN));
        if (!post.getAuthor().getId().equals(userLoggedInId)) {
            log.error("Authorization exception for user {} on delete post", userLoggedInId);
            throw new AuthorizationException(UPDATE_AUTHORIZARTION_EXCEPTION_MESSAGE);
        }
        URI uri = imageStorageService.uploadFile(ImageConversion.getInputStream(image, "jpg"), fileName, "image");

        String previous = post.getImageURL();
        post.setImageURL(uri.toString());
        postRepository.saveAndFlush(post);
        // O fluxo legado é de imagem única: a galeria (#559) é
        // substituída pela nova foto na posição 0, para imageurl e
        // post_image nunca divergirem.
        replaceGallery(post, uri.toString(), previous);
        cache.evictByPrefix("portfolio:public:");
        log.info("Image added to post: {}", post.getId());
        return uri;
    }

    @Transactional
    public void deleteImage(Post post, Long userLoggedInId) {
        PostVisibility.requireNotHiddenFromStranger(post, userLoggedInId, currentUser.hasRole(ADMIN));
        PostVisibility.requireNotHidden(post, currentUser.hasRole(ADMIN));
        if (!currentUser.hasRole(ADMIN) && !post.getAuthor().getId().equals(userLoggedInId)) {
            log.error("Authorization exception for user {} on delete image from post", userLoggedInId);
            throw new AuthorizationException(UPDATE_AUTHORIZARTION_EXCEPTION_MESSAGE);
        }

        // URL inteira: cada provedor extrai sua chave/public_id dela
        // (o antigo substring dos últimos 41 chars só servia pro S3).
        String previous = post.getImageURL();
        post.setImageURL(null);
        postRepository.saveAndFlush(post);
        // Sem imagem no fluxo legado = galeria vazia (#559).
        replaceGallery(post, null, previous);
        cache.evictByPrefix("portfolio:public:");
        log.info("Image deleted from post: {}", post.getId());
    }

    /**
     * Substitui a galeria pela foto única do fluxo legado (ou por
     * nenhuma, na remoção) e agenda a limpeza das URLs que saíram.
     */
    private void replaceGallery(Post post, String newUrl, String previousCover) {
        List<PostImage> gallery = postImageRepository.findByPostIdOrderByPositionAsc(post.getId());
        List<String> removedUrls = new ArrayList<>();
        gallery.forEach(image -> removedUrls.add(image.getImageUrl()));
        if (previousCover != null && !removedUrls.contains(previousCover)) {
            removedUrls.add(previousCover);
        }
        postImageRepository.deleteAll(gallery);
        postImageRepository.flush();
        if (newUrl != null) {
            postImageRepository.save(new PostImage(post, newUrl, 0));
            removedUrls.remove(newUrl);
        }
        imageCleanup.deleteIfUnreferenced(removedUrls);
    }

    // Post ocultado pela moderação não é editável pelo autor: editar
    // mudaria o conteúdo sob análise e ele voltaria sem nova revisão
    // ao ser restaurado. Admin mantém acesso para moderar.
    // Oculto de terceiro é inexistente (404 genérico, igual ao id
}
