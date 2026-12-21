package com.myportfy.content.api;

import com.myportfy.content.api.PostMapper;

import com.myportfy.identity.api.CurrentUserProvider;

import com.myportfy.content.domain.Post;
import com.myportfy.content.api.PostCreateDto;
import com.myportfy.content.api.PostGetDto;
import com.myportfy.content.api.PostUpdateDto;
import com.myportfy.content.application.CategoryService;
import com.myportfy.content.application.PostService;
import com.myportfy.identity.application.UserService;
import com.myportfy.media.application.ImageUtils;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/posts")
public class PostController {

    private final PostService postService;
    private final CategoryService categoryService;
    private final UserService userService;

    private final CurrentUserProvider currentUser;

    public PostController(PostService postService, CategoryService categoryService, UserService userService, CurrentUserProvider currentUser) {
        this.currentUser = currentUser;
        this.postService = postService;
        this.categoryService = categoryService;
        this.userService = userService;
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
    public ResponseEntity<FeedPage> getAll(@RequestParam(name = "cursor", required = false) String cursor,
                                          @RequestParam(name = "size", required = false) Integer size,
                                          @RequestParam(name = "search", required = false) String search,
                                          @RequestParam(name = "q", required = false) String q,
                                          @RequestParam(name = "categoryId", required = false) Long categoryId,
                                          @RequestParam(name = "category", required = false) String category,
                                          @RequestParam(name = "scope", required = false) String scope,
                                          @RequestParam(name = "sort", required = false) String sort){
       String term = (search != null && !search.isBlank()) ? search : q;
       FeedPage page = postService.feed(cursor, size, term, categoryId, category, scope, sort);
       // Feed logado é pessoal (Seguindo, reações, silenciados e
       // bloqueados): cache privado, nunca compartilhado.
       if (currentUser.id() != null
               || (scope != null && scope.equalsIgnoreCase("following"))) {
           return ResponseEntity.ok()
                   .cacheControl(org.springframework.http.CacheControl
                           .noCache().cachePrivate())
                   .body(page);
       }
       return ResponseEntity.ok(page);
    }
    /** Posts do usuário logado, com busca opcional (seletor de destaques). */
    @GetMapping("/mine")
    public ResponseEntity<List<PostGetDto>> getMine(
            @RequestParam(name = "search", required = false) String search) {
        return ResponseEntity.ok(postService.findMine(search));
    }

    @GetMapping("/{id}")
    public ResponseEntity<PostGetDto> getById(@PathVariable Long id){
        return ResponseEntity.ok(postService.detail(id));
    }

    @PostMapping
    public ResponseEntity<Long> createPost(@Valid @RequestBody PostCreateDto object){
        Post post = PostMapper.toEntity(object);
        postService.create(post, object.getCategoriesId());
        return ResponseEntity.created(ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(post.getId())
                .toUri()).body(post.getId());
    }

    @PostMapping("/upload-image/{postId}")
    public ResponseEntity<Void> uploadImage(@RequestParam(name = "file") MultipartFile image, @PathVariable Long postId) {
        String fileName = "POST-" + UUID.randomUUID();
        URI uri = postService.uploadImage(
                ImageUtils.getJpgImageFromFile(image),
                postService.findById(postId),
                fileName,
                currentUser.id());
        return ResponseEntity.created(uri).build();
    }

    @PutMapping("/{id}")
    public ResponseEntity<PostGetDto> UpdatePost(@Valid @RequestBody PostUpdateDto object, @PathVariable Long id) {
        object.setId(id);
        Post post = PostMapper.toEntity(object);
        post.getCategories().clear();
        return ResponseEntity.ok(postService.update(post, object.getCategoriesId()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deletePost(@PathVariable Long id) {
        postService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/delete-image/{id}")
    public ResponseEntity<Void> deleteImage(@PathVariable Long id) {
        postService.deleteImage(postService.findById(id), currentUser.id());
        return ResponseEntity.noContent().build();
    }
}
