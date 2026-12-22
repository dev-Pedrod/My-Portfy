package com.myportfy.integration;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.myportfy.content.domain.Category;
import com.myportfy.content.domain.Post;
import com.myportfy.content.infrastructure.CategoryRepository;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.identity.domain.User;
import java.time.LocalDateTime;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Regressao: detalhe do post fora de transacao, sem proxy lazy. */
class PostDetailLazyIntegrationTest extends IntegrationTestSupport {
    @Autowired
    PostRepository postRepository;

    @Autowired
    CategoryRepository categoryRepository;

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void detalhePostAutorCategoriasSemLazy() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        User author = new User();
        author.setUsername("detail-" + suffix);
        author.setFullName("Autor Detalhe");
        author.setEmail("detail-" + suffix + "@example.com");
        author.setPassword(new BCryptPasswordEncoder().encode(PASSWORD));
        author.setIsEmailEnabled(true);
        author = userRepository.saveAndFlush(author);
        Category category = new Category();
        category.setName("Detalhe " + suffix);
        category.setCreatedAt(LocalDateTime.now());
        category = categoryRepository.saveAndFlush(category);
        Post post = new Post();
        post.setTitle("Post detalhe");
        post.setContent("Conteudo detalhe");
        post.setAuthor(author);
        post.setCategories(Set.of(category));
        post.setCreatedAt(LocalDateTime.now());
        post = postRepository.saveAndFlush(post);
        try {
            mockMvc.perform(get("/posts/" + post.getId()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.author.username").value(author.getUsername()))
                    .andExpect(jsonPath("$.categories[0].name").value(category.getName()));
            mockMvc.perform(get("/categories/" + category.getId())).andExpect(status().isOk());
            mockMvc.perform(get("/users/by-username/" + author.getUsername())
                            .cookie(login(author.getUsername()).cookie()))
                    .andExpect(status().isOk());
        } finally {
            postRepository.deleteById(post.getId());
            categoryRepository.deleteById(category.getId());
            userRepository.deleteById(author.getId());
        }
    }
}
