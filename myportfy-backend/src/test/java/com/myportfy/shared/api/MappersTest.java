package com.myportfy.shared.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.myportfy.account.api.request.PasswordRequest;
import com.myportfy.account.api.request.UserCreateRequest;
import com.myportfy.account.api.response.UserMapper;
import com.myportfy.account.domain.Gender;
import com.myportfy.account.domain.User;
import com.myportfy.content.api.response.PostMapper;
import com.myportfy.content.domain.Category;
import com.myportfy.content.domain.Post;
import java.util.Set;
import org.junit.jupiter.api.Test;

class MappersTest {

    @Test
    void userDtoNaoExpoeSenhaNemEmail() {
        User user = new User();
        user.setId(1L);
        java.util.UUID publicId = java.util.UUID.randomUUID();
        user.setPublicId(publicId);
        user.setUsername("maria");
        user.setFullName("Maria Silva");
        user.setEmail("maria@example.com");
        user.setPassword("hash");
        user.setGender(Gender.FEMALE);

        var dto = UserMapper.toResponse(user);

        assertThat(dto.getUsername()).isEqualTo("maria");
        assertThat(dto.getGender()).isEqualTo(Gender.FEMALE);
        // #567: a resposta expõe o publicId e nunca o id numérico.
        assertThat(dto.getPublicId()).isEqualTo(publicId);
        assertThat(dto.getId()).isNull();
    }

    @Test
    void userCreateExtraiSenhaDoDtoAninhado() {
        UserCreateRequest dto = new UserCreateRequest();
        dto.setUsername("maria");
        dto.setEmail("maria@example.com");
        PasswordRequest password = new PasswordRequest();
        // PasswordRequest só tem getter; o ModelMapper antigo lia via reflexão.
        org.springframework.test.util.ReflectionTestUtils.setField(password, "password", "Senha123");
        dto.setPassword(password);

        assertThat(UserMapper.toEntity(dto).getPassword()).isEqualTo("Senha123");
    }

    @Test
    void postDtoIncluiAutorECategorias() {
        User author = new User();
        author.setUsername("maria");
        Category category = new Category();
        category.setName("Tecnologia");
        Post post = new Post();
        post.setTitle("Oi");
        post.setAuthor(author);
        post.setCategories(Set.of(category));

        var dto = PostMapper.toResponse(post);

        assertThat(dto.getAuthor().getUsername()).isEqualTo("maria");
        assertThat(dto.getCategories()).extracting("name").containsExactly("Tecnologia");
    }
}
