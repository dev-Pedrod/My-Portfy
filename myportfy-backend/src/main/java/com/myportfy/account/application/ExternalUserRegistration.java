package com.myportfy.account.application;

import static java.time.LocalDateTime.now;

import com.myportfy.account.domain.ReservedUsernames;
import com.myportfy.account.domain.User;
import com.myportfy.account.domain.UserRegisteredEvent;
import com.myportfy.account.infrastructure.UserRepository;
import com.myportfy.platform.api.validation.NameValidator;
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
        return email != null && userRepository.existsByEmailIgnoreCase(email);
    }

    @Transactional(readOnly = true)
    public boolean usernameInUse(String username) {
        return username != null && userRepository.existsByUsernameIgnoreCase(username);
    }

    /**
     * Conta sem senha, e-mail confirmado só quando o provedor
     * declara o e-mail verificado; sem verificação, publica o
     * evento de cadastro e o fluxo normal de confirmação por
     * e-mail assume. Sem {@code @Transactional} de propósito, como
     * o {@code UserService.create}: o saveAndFlush commita antes do
     * e-mail, então falha do provedor de e-mail nunca desfaz o
     * cadastro.
     *
     * <p>A gravação confere a mesma régua do cadastro comum
     * (#963): username válido pelo {@link NameValidator} e fora de
     * {@link ReservedUsernames}. A sugestão já nasce dentro da
     * régua; candidato fora dela é defeito de quem chamou e a
     * gravação recusa em vez de persistir username inválido. O nome
     * completo segue a mesma guarda (#983): válido pelo
     * {@link NameValidator} ou a gravação recusa.
     */
    public User createExternalUser(String username, String fullName, String email, boolean emailVerified) {
        if (!NameValidator.validateUsername(username) || ReservedUsernames.isReserved(username)) {
            throw new ExternalRegistrationException("Username sugerido fora da régua do cadastro.");
        }
        if (!NameValidator.validateName(fullName)) {
            throw new ExternalRegistrationException("Nome fora da régua do cadastro.");
        }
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
