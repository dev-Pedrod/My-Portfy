package com.myportfy.account.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import com.myportfy.account.domain.User;
import com.myportfy.account.infrastructure.UserRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.context.ApplicationEventPublisher;

/**
 * Guarda da gravação do cadastro externo (#963): username fora da
 * régua do cadastro comum (inválido pelo {@code NameValidator} ou
 * reservado) é recusado e nunca chega ao repositório. A mesma
 * guarda vale para o nome completo (#983).
 */
class ExternalUserRegistrationTest {

    private final UserRepository userRepository = mock(UserRepository.class);
    private final ExternalUserRegistration registration =
            new ExternalUserRegistration(userRepository, mock(ApplicationEventPublisher.class));

    @Test
    void usernameCurtoDemaisERecusadoSemGravar() {
        assertThatThrownBy(() -> registration.createExternalUser("ab", "Nome", "ab@provedor.com", true))
                .isInstanceOf(ExternalRegistrationException.class);

        verify(userRepository, never()).saveAndFlush(any());
    }

    @Test
    void usernameComFormatoInvalidoERecusadoSemGravar() {
        assertThatThrownBy(() -> registration.createExternalUser("a..b", "Nome", "ab@provedor.com", true))
                .isInstanceOf(ExternalRegistrationException.class);

        verify(userRepository, never()).saveAndFlush(any());
    }

    @Test
    void usernameReservadoERecusadoSemGravar() {
        assertThatThrownBy(() -> registration.createExternalUser("feed", "Nome", "feed@provedor.com", true))
                .isInstanceOf(ExternalRegistrationException.class);
        assertThatThrownBy(() -> registration.createExternalUser("admin", "Nome", "admin@provedor.com", true))
                .isInstanceOf(ExternalRegistrationException.class);

        verify(userRepository, never()).saveAndFlush(any());
    }

    @Test
    void nomeForaDaReguaERecusadoSemGravar() {
        assertThatThrownBy(() -> registration.createExternalUser(
                        "cecilia.xavier", "cecilia.xavier", "cecilia@provedor.com", true))
                .isInstanceOf(ExternalRegistrationException.class);
        assertThatThrownBy(() -> registration.createExternalUser("user2", "User 2", "user@provedor.com", true))
                .isInstanceOf(ExternalRegistrationException.class);
        assertThatThrownBy(
                        () -> registration.createExternalUser("maria.fake", "A".repeat(56), "maria@provedor.com", true))
                .isInstanceOf(ExternalRegistrationException.class);

        verify(userRepository, never()).saveAndFlush(any());
    }

    @Test
    void usernameValidoGravaComoAntes() {
        User created = registration.createExternalUser("maria.fake", "Maria Fake", "maria@provedor.com", true);

        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        verify(userRepository).saveAndFlush(saved.capture());
        assertThat(saved.getValue().getUsername()).isEqualTo("maria.fake");
        assertThat(created.getUsername()).isEqualTo("maria.fake");
        assertThat(created.getIsEmailEnabled()).isTrue();
    }
}
