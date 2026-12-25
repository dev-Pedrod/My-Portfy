package com.myportfy.content.api.controller;

import com.myportfy.account.application.UserService;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.content.api.request.PostCreateRequest;
import com.myportfy.content.api.request.PostImageCropRequest;
import com.myportfy.content.api.request.PostImageOrderRequest;
import com.myportfy.content.api.request.PostImpressionsRequest;
import com.myportfy.content.api.request.PostUpdateRequest;
import com.myportfy.content.api.response.FeedPage;
import com.myportfy.content.api.response.MinePostResponse;
import com.myportfy.content.api.response.PostImageResponse;
import com.myportfy.content.api.response.PostMapper;
import com.myportfy.content.api.response.PostResponse;
import com.myportfy.content.application.CategoryService;
import com.myportfy.content.application.LoadFeed;
import com.myportfy.content.application.ManagePostImage;
import com.myportfy.content.application.ManagePostImages;
import com.myportfy.content.application.PostService;
import com.myportfy.content.application.PublishPost;
import com.myportfy.content.application.RegisterImpressions;
import com.myportfy.content.domain.Post;
import com.myportfy.media.application.ImageConversion;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

@RestController
@RequestMapping("/posts")
public class PostController {

    private final PostService postService;
    private final LoadFeed loadFeed;
    private final PublishPost publishPost;
    private final ManagePostImage postImage;
    private final ManagePostImages postImages;
    private final CategoryService categoryService;
    private final UserService userService;
    private final CurrentUserProvider currentUser;
    private final RegisterImpressions registerImpressions;

    public PostController(
            PostService postService,
            LoadFeed loadFeed,
            PublishPost publishPost,
            ManagePostImage postImage,
            ManagePostImages postImages,
            CategoryService categoryService,
            UserService userService,
            CurrentUserProvider currentUser,
            RegisterImpressions registerImpressions) {
        this.currentUser = currentUser;
        this.postService = postService;
        this.loadFeed = loadFeed;
        this.publishPost = publishPost;
        this.postImage = postImage;
        this.postImages = postImages;
        this.categoryService = categoryService;
        this.userService = userService;
        this.registerImpressions = registerImpressions;
    }

    /**
     * Lote de impressões do feed (#621): os posts efetivamente
     * exibidos na tela de quem lê, até 20 por lote. Sem corpo de
     * resposta; id desconhecido é ignorado item a item.
     */
    @PostMapping("/impressions")
    public ResponseEntity<Void> impressions(@RequestBody PostImpressionsRequest request) {
        registerImpressions.register(request);
        return ResponseEntity.noContent().build();
    }

    /**
     * Feed por cursor (keyset, sem COUNT) com filtros opcionais
     * combináveis: {@code search} (ou {@code q}) busca em
     * título/conteúdo/descrição; {@code categoryId} e {@code category}
     * (nome exato, ex.: Projetos) filtram por categoria. A resposta
     * traz {@code content} + {@code nextCursor} (null = acabou);
     * {@code size} padrao 20, maximo 50.
     */
    @GetMapping("")
    public ResponseEntity<FeedPage> getAll(
            @RequestParam(name = "cursor", required = false) String cursor,
            @RequestParam(name = "size", required = false) Integer size,
            @RequestParam(name = "search", required = false) String search,
            @RequestParam(name = "q", required = false) String q,
            @RequestParam(name = "categoryId", required = false) Long categoryId,
            @RequestParam(name = "category", required = false) String category,
            @RequestParam(name = "scope", required = false) String scope,
            @RequestParam(name = "sort", required = false) String sort) {
        String term = (search != null && !search.isBlank()) ? search : q;
        FeedPage page = loadFeed.feed(cursor, size, term, categoryId, category, scope, sort);
        // Feed logado é pessoal (Seguindo, reações, silenciados e
        // bloqueados): cache privado, nunca compartilhado.
        if (currentUser.id() != null || (scope != null && scope.equalsIgnoreCase("following"))) {
            return ResponseEntity.ok()
                    .cacheControl(
                            org.springframework.http.CacheControl.noCache().cachePrivate())
                    .body(page);
        }
        return ResponseEntity.ok(page);
    }
    /** Posts do usuário logado, com busca opcional (seletor de destaques). */
    @GetMapping("/mine")
    public ResponseEntity<List<MinePostResponse>> getMine(
            @RequestParam(name = "search", required = false) String search) {
        return ResponseEntity.ok(publishPost.findMine(search));
    }

    /**
     * Leitura pública do post: só pelo identificador público opaco
     * (UUID, #474); id sequencial é 404 (#592). A abertura por quem
     * já viu o post conta como retorno (#621), registrada fora da
     * transação de leitura.
     */
    @GetMapping("/{id}")
    public ResponseEntity<PostResponse> getById(@PathVariable String id) {
        try {
            PostResponse detail = postService.detailByPublicId(UUID.fromString(id));
            postService.registerReturn(detail.getId());
            return ResponseEntity.ok(detail);
        } catch (IllegalArgumentException notUuid) {
            throw new com.myportfy.shared.domain.ObjectNotFoundException("Nenhuma postagem encontrada...");
        }
    }

    @PostMapping
    public ResponseEntity<String> createPost(@Valid @RequestBody PostCreateRequest object) {
        Post post = PostMapper.toEntity(object);
        publishPost.create(post, object.getCategoriesId());
        // O corpo e a Location expõem só o publicId (#569): o id
        // sequencial não sai da API.
        return ResponseEntity.created(ServletUriComponentsBuilder.fromCurrentRequest()
                        .path("/{id}")
                        .buildAndExpand(post.getPublicId())
                        .toUri())
                .body(post.getPublicId().toString());
    }

    @PostMapping("/upload-image/{postId}")
    public ResponseEntity<Void> uploadImage(
            @RequestParam(name = "file") MultipartFile image, @PathVariable String postId) {
        String fileName = "POST-" + UUID.randomUUID();
        URI uri = postImage.uploadImage(
                ImageConversion.getJpgImageFromFile(image),
                postService.findById(postService.resolvePostId(postId)),
                fileName,
                currentUser.id());
        return ResponseEntity.created(uri).build();
    }

    @PutMapping("/{id}")
    public ResponseEntity<PostResponse> UpdatePost(
            @Valid @RequestBody PostUpdateRequest object, @PathVariable String id) {
        object.setId(postService.resolvePostId(id));
        Post post = PostMapper.toEntity(object);
        post.getCategories().clear();
        return ResponseEntity.ok(publishPost.update(post, object.getCategoriesId()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deletePost(@PathVariable String id) {
        publishPost.delete(postService.resolvePostId(id));
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/delete-image/{id}")
    public ResponseEntity<Void> deleteImage(@PathVariable String id) {
        postImage.deleteImage(postService.findById(postService.resolvePostId(id)), currentUser.id());
        return ResponseEntity.noContent().build();
    }

    /**
     * Galeria da publicação (#559): adiciona uma imagem ao fim da
     * galeria (uma por chamada; o front sobe em sequência, na ordem
     * escolhida). Post e imagem são endereçados pelo publicId.
     */
    @PostMapping("/{postId}/images")
    public ResponseEntity<PostImageResponse> addImage(
            @PathVariable String postId, @RequestParam(name = "file") MultipartFile file) {
        return ResponseEntity.status(HttpStatus.CREATED).body(postImages.addImage(postId, file));
    }

    /** Remove uma imagem da galeria e recompacta as posições. */
    @DeleteMapping("/{postId}/images/{imageId}")
    public ResponseEntity<Void> removeImage(@PathVariable String postId, @PathVariable String imageId) {
        postImages.removeImage(postId, imageId);
        return ResponseEntity.noContent().build();
    }

    /** Reordena a galeria com o conjunto exato de imagens, na ordem dada. */
    @PutMapping("/{postId}/images/order")
    public ResponseEntity<List<PostImageResponse>> reorderImages(
            @PathVariable String postId, @Valid @RequestBody PostImageOrderRequest request) {
        return ResponseEntity.ok(postImages.reorder(postId, request.getImageIds()));
    }

    /** Ajuste de recorte (foco/escala) de uma imagem da galeria. */
    @PatchMapping("/{postId}/images/{imageId}")
    public ResponseEntity<PostImageResponse> updateImageCrop(
            @PathVariable String postId,
            @PathVariable String imageId,
            @Valid @RequestBody PostImageCropRequest request) {
        return ResponseEntity.ok(postImages.updateCrop(postId, imageId, request));
    }
}
