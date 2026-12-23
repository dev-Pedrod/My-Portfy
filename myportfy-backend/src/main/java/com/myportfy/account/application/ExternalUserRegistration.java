package com.myportfy.account.application;

import static java.time.LocalDateTime.now;

import com.myportfy.account.domain.User;
import com.myportfy.account.domain.UserRegisteredEvent;
import com.myportfy.account.infrastructure.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Cadastro de conta a partir de provedor externo (login social) e
 * as consultas de disponibilidade que ele precisa. Mora em
 * {@code account} para o módulo de autenticação não tocar o
 * repositório de usuários direto.
 */
@Service
@Slf4j
public class ExternalUserRegistration {

    private final UserRepository userRepository;
    private final ApplicationEventPublisher eventPublisher;

    public ExternalUserRegistration(UserRepository userRepository, ApplicationEventPublisher eventPublisher) {
        this.userRepository = userRepository;
        this.eventPublisher = eventPublisher;
    }

    @Transactional(readOnly = true)
    public boolean emailInUse(String email) {
        return email != null && userRepository.findByEmailIgnoreCase(email) != null;
    }

    @Transactional(readOnly = true)
    public boolean usernameInUse(String username) {
        return username != null && userRepository.findByUsernameIgnoreCase(username) != null;
    }

    /**
     * Conta sem senha, e-mail confirmado só quando o provedor
     * declara o e-mail verificado; sem verificação, publica o
     * evento de cadastro e o fluxo normal de confirmação por
     * e-mail assume. Sem {@code @Transactional} de propósito, como
     * o {@code UserService.create}: o saveAndFlush commita antes do
     * e-mail, então falha do provedor de e-mail nunca desfaz o
     * cadastro.
     */
    public User createExternalUser(String username, String fullName, String email, boolean emailVerified) {
        User user = new User();
        user.setUsername(username);
        user.setFullName(fullName);
        user.setEmail(email);
        user.setPassword(null);
        user.setIsEmailEnabled(emailVerified);
        user.setCreatedAt(now());
        user.setProfilePictureURL(null);
        userRepository.saveAndFlush(user);
        log.info("New user created via external provider: {}", user.getUsername());
        if (!emailVerified) {
            eventPublisher.publishEvent(new UserRegisteredEvent(user));
        }
        return user;
    }
}
