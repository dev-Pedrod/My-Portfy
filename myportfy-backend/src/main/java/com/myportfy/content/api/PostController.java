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
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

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
     * Feed paginado com filtros opcionais combináveis: {@code search}
     * (ou {@code q}) busca em título/conteúdo/descrição; {@code categoryId}
     * e {@code category} (nome exato, ex.: Projetos) filtram por categoria.
     * Sem parâmetros, mantém a listagem atual.
     */
    @GetMapping("")
    public ResponseEntity<Page<?>> getAll(Pageable pageable,
                                          @RequestParam(required = false) String search,
                                          @RequestParam(required = false) String q,
                                          @RequestParam(required = false) Long categoryId,
                                          @RequestParam(required = false) String category){
       String term = (search != null && !search.isBlank()) ? search : q;
       return ResponseEntity.ok(postService.findAll(pageable, term, categoryId, category));
    }
    /** Posts do usuário logado, com busca opcional (seletor de destaques). */
    @GetMapping("/mine")
    public ResponseEntity<List<PostGetDto>> getMine(
            @RequestParam(required = false) String search) {
        return ResponseEntity.ok(postService.findMine(search));
    }

    @GetMapping("/{id}")
    public ResponseEntity<PostGetDto> getById(@PathVariable Long id){
        PostGetDto dto = PostMapper.toDto(postService.findById(id));
        String myReactionType = postService.myReactionType(id);
        dto.setReactedByMe(myReactionType != null);
        dto.setMyReactionType(myReactionType);
        return ResponseEntity.ok(dto);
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
    public ResponseEntity<Post> UpdatePost(@Valid @RequestBody PostUpdateDto object, @PathVariable Long id) {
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

    @GetMapping("/by-title/{title}")
    public ResponseEntity<List<PostGetDto>> getByTitle(@PathVariable String title) {
        return ResponseEntity.ok(postService.findByTitle(title)
                .stream()
                .map(PostMapper::toDto)
                .collect(Collectors.toList()));
    }

    @GetMapping("/by-author/{idAuthor}")
    public ResponseEntity<List<PostGetDto>> getByAuthor(@PathVariable Long idAuthor) {
        return ResponseEntity.ok(postService.findByAuthor(idAuthor)
                .stream()
                .map(PostMapper::toDto)
                .collect(Collectors.toList()));
    }

    @GetMapping("/by-content/{content}")
    public ResponseEntity<List<PostGetDto>> getByContent(@PathVariable String content) {
        return ResponseEntity.ok(postService.findByContent(content)
                .stream()
                .map(PostMapper::toDto)
                .collect(Collectors.toList()));
    }

    @DeleteMapping("/delete-image/{id}")
    public ResponseEntity<Void> deleteImage(@PathVariable Long id) {
        postService.deleteImage(postService.findById(id), currentUser.id());
        return ResponseEntity.noContent().build();
    }
}
