package com.myportfy.identity.application;
import com.myportfy.identity.api.UserMapper;
import com.myportfy.identity.domain.UserRegisteredEvent;
import com.myportfy.media.application.EmailService;
import com.myportfy.media.application.ImageStorageService;
import com.myportfy.media.infrastructure.email.UserRegisteredEmailListener;
import com.myportfy.identity.api.CurrentUserProvider;

import com.myportfy.identity.domain.User;
import com.myportfy.identity.domain.Gender;
import com.myportfy.identity.api.UserGetDto;
import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.identity.infrastructure.UserRepository;
import com.myportfy.identity.application.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class UserServiceCreateTest {

    private UserService service;
    private UserRepository userRepository;
    private EmailService emailService;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        emailService = mock(EmailService.class);
        // Publisher síncrono com o listener real: mesmo caminho da produção.
        var listener = new com.myportfy.media.infrastructure.email.UserRegisteredEmailListener(emailService);
        org.springframework.context.ApplicationEventPublisher publisher = event -> {
            if (event instanceof com.myportfy.identity.domain.UserRegisteredEvent registered) {
                listener.onUserRegistered(registered);
            }
        };
        service = new UserService(userRepository, mock(PostRepository.class),
                new BCryptPasswordEncoder(), mock(ImageStorageService.class), mock(com.myportfy.media.application.ImageCleanupService.class),
                publisher,
                new com.myportfy.identity.api.CurrentUserProvider(),
                new com.myportfy.shared.infrastructure.cache.DistributedCache(
                        new com.myportfy.shared.infrastructure.cache.CacheProperties(null),
                        new com.fasterxml.jackson.databind.ObjectMapper(),
                        new io.micrometer.core.instrument.simple.SimpleMeterRegistry(),
                        io.micrometer.tracing.Tracer.NOOP),
                mock(com.myportfy.identity.application.RefreshTokenService.class),
                mock(com.myportfy.identity.application.TokenVersionRegistry.class));
    }

    private User femaleUser() {
        User user = new User();
        user.setUsername("maria");
        user.setFullName("Maria Silva");
        user.setEmail("maria@example.com");
        user.setPassword("Senha123");
        user.setGender(Gender.FEMALE);
        return user;
    }

    @Test
    void createFemininoSemFotoPadraoEGenderPersistido() {
        when(emailService.canDeliverToAnyRecipient()).thenReturn(true);
        User user = femaleUser();

        boolean emailSent = service.create(user);

        assertThat(emailSent).isTrue();
        // Sem avatar masculino fixo: foto null, front escolhe pelo gênero.
        assertThat(user.getProfilePictureURL()).isNull();
        assertThat(user.getGender()).isEqualTo(Gender.FEMALE);
        verify(userRepository).saveAndFlush(user);
    }

    @Test
    void falhaDeEmailNaoDerrubaCadastroERetornaFalse() {
        doThrow(new RuntimeException("provedor fora do ar"))
                .when(emailService).sendAccountConfirmation(any(User.class));
        User user = femaleUser();

        boolean emailSent = service.create(user);

        assertThat(emailSent).isFalse();
        verify(userRepository).saveAndFlush(user);
    }

    @Test
    void remetenteDeTesteRetornaFalseMesmoSemExcecao() {
        // Envio não lançou, mas o provedor não entrega a qualquer
        // destinatário (ex.: onboarding@resend.dev).
        when(emailService.canDeliverToAnyRecipient()).thenReturn(false);

        assertThat(service.create(femaleUser())).isFalse();
    }

    @Test
    void userGetDtoExpoeGenderParaAutorNoFeed() {
        User user = femaleUser();
        user.setId(7L);

        UserGetDto dto = com.myportfy.identity.api.UserMapper.toDto(user);

        assertThat(dto.getGender()).isEqualTo(Gender.FEMALE);
        assertThat(dto.getProfilePictureURL()).isNull();
    }
}
