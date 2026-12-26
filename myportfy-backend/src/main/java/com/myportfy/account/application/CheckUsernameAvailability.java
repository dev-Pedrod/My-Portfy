package com.myportfy.account.application;

import com.myportfy.account.api.response.UsernameAvailabilityResponse;
import com.myportfy.account.domain.ReservedUsernames;
import com.myportfy.account.infrastructure.UserRepository;
import com.myportfy.platform.api.validation.NameValidator;
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Disponibilidade de username para o cadastro (#588): normaliza como
 * o cadastro (trim + minúsculas), valida o formato pela mesma
 * {@link NameValidator}, aplica a mesma lista de reservados
 * ({@link ReservedUsernames}) e confere a existência com uma única
 * consulta de projeção mínima — sem carregar o usuário.
 */
@Service
public class CheckUsernameAvailability {

    private final UserRepository userRepository;

    public CheckUsernameAvailability(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public UsernameAvailabilityResponse check(String rawUsername) {
        String username = rawUsername == null ? "" : rawUsername.trim().toLowerCase(Locale.ROOT);
        boolean available = NameValidator.validateUsername(username)
                && !ReservedUsernames.isReserved(username)
                && !userRepository.existsByUsernameIgnoreCase(username);
        return new UsernameAvailabilityResponse(username, available);
    }
}
