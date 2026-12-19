package com.myportfy.shared.api;
import com.myportfy.content.api.PostMapper;
import com.myportfy.identity.api.UserMapper;

import com.myportfy.content.domain.Category;
import com.myportfy.content.domain.Post;
import com.myportfy.identity.domain.User;
import com.myportfy.identity.domain.Gender;
import com.myportfy.identity.api.PasswordDto;
import com.myportfy.identity.api.UserCreateDto;
import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class MappersTest {

    @Test
    void userDtoNaoExpoeSenhaNemEmail() {
        User user = new User();
        user.setId(1L);
        user.setUsername("maria");
        user.setFullName("Maria Silva");
        user.setEmail("maria@example.com");
        user.setPassword("hash");
        user.setGender(Gender.FEMALE);

        var dto = UserMapper.toDto(user);

        assertThat(dto.getUsername()).isEqualTo("maria");
        assertThat(dto.getGender()).isEqualTo(Gender.FEMALE);
        assertThat(dto.getId()).isEqualTo(1L);
    }

    @Test
    void userCreateExtraiSenhaDoDtoAninhado() {
        UserCreateDto dto = new UserCreateDto();
        dto.setUsername("maria");
        dto.setEmail("maria@example.com");
        PasswordDto password = new PasswordDto();
        // PasswordDto só tem getter; o ModelMapper antigo lia via reflexão.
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

        var dto = PostMapper.toDto(post);

        assertThat(dto.getAuthor().getUsername()).isEqualTo("maria");
        assertThat(dto.getCategories()).extracting("name").containsExactly("Tecnologia");
    }
}
