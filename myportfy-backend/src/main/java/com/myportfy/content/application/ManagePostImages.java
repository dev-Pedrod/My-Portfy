package com.myportfy.content.application;

import static com.myportfy.account.domain.Role.ADMIN;

import com.myportfy.account.application.ConfirmedUser;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.content.api.request.PostImageFrameRequest;
import com.myportfy.content.api.response.PostImageResponse;
import com.myportfy.content.domain.Post;
import com.myportfy.content.domain.PostImage;
import com.myportfy.content.infrastructure.PostImageRepository;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.media.application.ImageCleanupService;
import com.myportfy.media.application.ImageConversion;
import com.myportfy.media.application.ImageStorageService;
import com.myportfy.media.application.ImageUploadValidation;
import com.myportfy.platform.infrastructure.cache.DistributedCache;
import com.myportfy.shared.domain.AuthorizationException;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.shared.domain.ObjectNotFoundException;
import java.io.ByteArrayInputStream;
import java.math.BigDecimal;
import java.net.URI;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

/**
 * Galeria da publicação (#559): adicionar, remover, reordenar e
 * ajustar o recorte das imagens. A capa (posição 0) se reflete em
 * {@code _post.imageurl} em toda operação, para os consumidores de
 * imagem única seguirem lendo a mesma foto.
 */
@Service
@Slf4j
public class ManagePostImages {

    /** Teto de imagens por publicação, imposto no back (a 6ª é 422). */
    static final int MAX_IMAGES_PER_POST = 5;

    private static final String AUTHORIZATION_EXCEPTION_MESSAGE =
            "Você não pode alterar a postagem de outras pessoas...";
    private static final String POST_NOT_FOUND_MESSAGE = "Nenhuma postagem encontrada...";
    private static final String IMAGE_NOT_FOUND_MESSAGE = "Imagem não encontrada...";

    private final PostRepository postRepository;
    private final PostImageRepository imageRepository;
    private final PostService postService;
    private final ImageStorageService imageStorageService;
    private final ImageCleanupService imageCleanup;
    private final ConfirmedUser confirmedUser;
    private final CurrentUserProvider currentUser;
    private final DistributedCache cache;

    public ManagePostImages(
            PostRepository postRepository,
            PostImageRepository imageRepository,
            PostService postService,
            ImageStorageService imageStorageService,
            ImageCleanupService imageCleanup,
            ConfirmedUser confirmedUser,
            CurrentUserProvider currentUser,
            DistributedCache cache) {
        this.postRepository = postRepository;
        this.imageRepository = imageRepository;
        this.postService = postService;
        this.imageStorageService = imageStorageService;
        this.imageCleanup = imageCleanup;
        this.confirmedUser = confirmedUser;
        this.currentUser = currentUser;
        this.cache = cache;
    }

    /**
     * Adiciona uma imagem ao fim da galeria. O teto é conferido sobre
     * a contagem atual dentro da transação, com a linha do post
     * travada: uploads concorrentes do mesmo post não furam o teto.
     */
    @Transactional
    public PostImageResponse addImage(String postRef, MultipartFile file) {
        User user = confirmedUser.require();
        Post post = lockPost(postRef);
        requireEditableByAuthor(post, user.getId());
        long count = imageRepository.countByPostId(post.getId());
        if (count >= MAX_IMAGES_PER_POST) {
            throw InteractionException.unprocessable(
                    "POST_IMAGE_LIMIT_REACHED", "A publicação já tem o máximo de 5 imagens.");
        }
        ImageUploadValidation.PostImageUpload upload = ImageUploadValidation.validatePostImageUpload(file);
        // Foto guardada nunca passa de 12 MP (#1106): raster acima do
        // teto é reduzido preservando formato e proporção. GIF fica
        // fora — animação intacta, com os tetos próprios da validação.
        byte[] stored = "gif".equals(upload.extension())
                ? upload.bytes()
                : ImageConversion.limitPixels(upload.bytes(), upload.extension());
        URI uri = imageStorageService.uploadFile(
                new ByteArrayInputStream(stored), "POST-" + UUID.randomUUID(), upload.contentType());
        PostImage image = new PostImage(post, uri.toString(), (int) count);
        imageRepository.saveAndFlush(image);
        syncCover(post);
        cache.evictByPrefix("portfolio:public:");
        log.info("Image added to post gallery: post {} position {}", post.getId(), image.getPosition());
        return PostImageResponse.from(image);
    }

    /** Remove uma imagem, recompacta as posições e promove a próxima capa. */
    @Transactional
    public void removeImage(String postRef, String imageRef) {
        User user = confirmedUser.require();
        Post post = findPost(postRef);
        boolean admin = currentUser.hasRole(ADMIN);
        PostVisibility.requireNotHiddenFromStranger(post, user.getId(), admin);
        PostVisibility.requireNotHidden(post, admin);
        if (!admin && !post.getAuthor().getId().equals(user.getId())) {
            throw new AuthorizationException(AUTHORIZATION_EXCEPTION_MESSAGE);
        }
        PostImage target = findImage(post.getId(), imageRef);
        List<PostImage> gallery = imageRepository.findByPostIdOrderByPositionAsc(post.getId());
        // Invariante (#1042): remover a última foto de um post sem
        // título nem texto o deixaria totalmente vazio — 422.
        if (gallery.size() == 1) {
            PostPreparation.requireNotEmpty(post.getTitle(), post.getContent(), false);
        }
        imageRepository.delete(target);
        imageRepository.flush();
        // Recompacta em ordem crescente: cada posição de destino foi
        // desocupada pela anterior, sem colidir com o unique.
        int position = 0;
        for (PostImage image : gallery) {
            if (image.getId().equals(target.getId())) {
                continue;
            }
            if (image.getPosition() != position) {
                image.setPosition(position);
            }
            position++;
        }
        syncCover(post);
        imageCleanup.deleteIfUnreferenced(target.getImageUrl());
        cache.evictByPrefix("portfolio:public:");
        log.info("Image removed from post gallery: post {}", post.getId());
    }

    /**
     * Reordena a galeria: a lista precisa ser exatamente o conjunto
     * atual de imagens do post (pelos identificadores públicos), na
     * ordem desejada. Transação única; a capa acompanha a posição 0.
     */
    @Transactional
    public List<PostImageResponse> reorder(String postRef, List<UUID> imagePublicIds) {
        User user = confirmedUser.require();
        Post post = findPost(postRef);
        requireEditableByAuthor(post, user.getId());
        List<PostImage> gallery = imageRepository.findByPostIdOrderByPositionAsc(post.getId());
        Map<UUID, PostImage> byPublicId =
                gallery.stream().collect(Collectors.toMap(PostImage::getPublicId, Function.identity()));
        if (imagePublicIds == null
                || imagePublicIds.size() != gallery.size()
                || !new HashSet<>(imagePublicIds).equals(byPublicId.keySet())) {
            throw InteractionException.unprocessable(
                    "POST_IMAGE_ORDER_MISMATCH", "A ordem deve conter exatamente as imagens atuais da publicação.");
        }
        // Duas fases para não colidir com o unique (post, position)
        // no meio do flush: primeiro posições temporárias negativas,
        // depois as definitivas.
        for (int i = 0; i < imagePublicIds.size(); i++) {
            byPublicId.get(imagePublicIds.get(i)).setPosition(-(i + 1));
        }
        imageRepository.flush();
        for (int i = 0; i < imagePublicIds.size(); i++) {
            byPublicId.get(imagePublicIds.get(i)).setPosition(i);
        }
        syncCover(post);
        cache.evictByPrefix("portfolio:public:");
        return imagePublicIds.stream()
                .map(id -> PostImageResponse.from(byPublicId.get(id)))
                .toList();
    }

    /**
     * Grava o ajuste de exibição de uma foto (#1014): o
     * enquadramento do feed (foco/escala) e o corte do post aberto.
     * Só o autor ajusta a própria foto. As faixas unitárias vêm do
     * Bean Validation do corpo; o que é relação entre campos — o
     * retângulo caber inteiro na foto — é conferido aqui, com o
     * CHECK da V63 como última linha no banco. {@code detailCrop}
     * nulo limpa o corte.
     */
    @Transactional
    public PostImageResponse updateFrame(String postRef, String imageRef, PostImageFrameRequest request) {
        User user = confirmedUser.require();
        Post post = findPost(postRef);
        requireEditableByAuthor(post, user.getId());
        PostImage image = findImage(post.getId(), imageRef);
        PostImageFrameRequest.DetailCrop crop = request.getDetailCrop();
        if (crop != null
                && (crop.getX().add(crop.getWidth()).compareTo(BigDecimal.ONE) > 0
                        || crop.getY().add(crop.getHeight()).compareTo(BigDecimal.ONE) > 0)) {
            throw InteractionException.unprocessable(
                    "POST_IMAGE_FRAME_INVALID", "O corte precisa caber inteiro dentro da foto.");
        }
        image.applyFeedFrame(request.getFocusX(), request.getFocusY(), request.getScale());
        if (crop == null) {
            image.applyDetailCrop(null, null, null, null);
        } else {
            image.applyDetailCrop(crop.getX(), crop.getY(), crop.getWidth(), crop.getHeight());
        }
        log.info("Image frame updated: post {} image {}", post.getId(), image.getId());
        return PostImageResponse.from(image);
    }

    private Post lockPost(String postRef) {
        Long postId = postService.resolvePostId(postRef);
        return postRepository
                .findByIdForUpdate(postId)
                .orElseThrow(() -> new ObjectNotFoundException(POST_NOT_FOUND_MESSAGE));
    }

    private Post findPost(String postRef) {
        return postService.findById(postService.resolvePostId(postRef));
    }

    private PostImage findImage(Long postId, String imageRef) {
        final UUID publicId;
        try {
            publicId = UUID.fromString(imageRef);
        } catch (IllegalArgumentException | NullPointerException notUuid) {
            throw new ObjectNotFoundException(IMAGE_NOT_FOUND_MESSAGE);
        }
        return imageRepository
                .findByPostIdAndPublicId(postId, publicId)
                .orElseThrow(() -> new ObjectNotFoundException(IMAGE_NOT_FOUND_MESSAGE));
    }

    /** Edição da galeria é do autor, nas mesmas regras do upload legado. */
    private void requireEditableByAuthor(Post post, Long userId) {
        boolean admin = currentUser.hasRole(ADMIN);
        PostVisibility.requireNotHiddenFromStranger(post, userId, admin);
        PostVisibility.requireNotHidden(post, admin);
        if (!post.getAuthor().getId().equals(userId)) {
            throw new AuthorizationException(AUTHORIZATION_EXCEPTION_MESSAGE);
        }
    }

    /** A capa denormalizada é sempre a URL da posição 0 (ou nenhuma). */
    private void syncCover(Post post) {
        List<PostImage> gallery = imageRepository.findByPostIdOrderByPositionAsc(post.getId());
        post.setImageURL(gallery.isEmpty() ? null : gallery.get(0).getImageUrl());
    }
}
