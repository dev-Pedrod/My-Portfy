package com.myportfy.services;

import com.myportfy.domain.User;
import com.myportfy.domain.enums.Gender;
import com.myportfy.dto.user.UserGetDto;
import com.myportfy.repositories.PostRepository;
import com.myportfy.repositories.UserRepository;
import com.myportfy.services.serviceImpl.UserServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.modelmapper.ModelMapper;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class UserServiceImplCreateTest {

    private UserServiceImpl service;
    private UserRepository userRepository;
    private IEmailService emailService;

    @BeforeEach
    void setUp() {
        service = new UserServiceImpl();
        userRepository = mock(UserRepository.class);
        emailService = mock(IEmailService.class);
        ReflectionTestUtils.setField(service, "userRepository", userRepository);
        ReflectionTestUtils.setField(service, "postRepository", mock(PostRepository.class));
        ReflectionTestUtils.setField(service, "bCryptPasswordEncoder",
                new BCryptPasswordEncoder());
        ReflectionTestUtils.setField(service, "imageStorageService",
                mock(IImageStorageService.class));
        ReflectionTestUtils.setField(service, "emailService", emailService);
        ReflectionTestUtils.setField(service, "modelMapper", new ModelMapper());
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

        UserGetDto dto = new ModelMapper().map(user, UserGetDto.class);

        assertThat(dto.getGender()).isEqualTo(Gender.FEMALE);
        assertThat(dto.getProfilePictureURL()).isNull();
    }
}
