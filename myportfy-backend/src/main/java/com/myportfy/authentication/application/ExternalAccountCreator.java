package com.myportfy.authentication.application;

import com.myportfy.account.application.ExternalUserRegistration;
import com.myportfy.account.domain.ReservedUsernames;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.domain.ExternalIdentity;
import com.myportfy.authentication.domain.ExternalProvider;
import com.myportfy.authentication.infrastructure.ExternalIdentityRepository;
import com.myportfy.platform.api.validation.NameValidator;
import java.text.Normalizer;
import java.time.LocalDateTime;
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Cadastro a partir do perfil externo: username sugerido do e-mail
 * (com sufixo numérico em colisão), conta criada pela API pública
 * de {@code account} e vínculo gravado. A foto entra pelo importador
 * depois do commit — falha de foto nunca desfaz o cadastro.
 */
@Service
public class ExternalAccountCreator {

    private final ExternalUserRegistration registration;
    private final ExternalIdentityRepository identities;
    private final ExternalProfilePictureImporter pictures;

    public ExternalAccountCreator(
            ExternalUserRegistration registration,
            ExternalIdentityRepository identities,
            ExternalProfilePictureImporter pictures) {
        this.registration = registration;
        this.identities = identities;
        this.pictures = pictures;
    }

    @Transactional
    public User createAccount(ExternalProvider provider, ExternalProfile profile) {
        String username = suggestUsername(profile);
        String fullName = profile.name() == null || profile.name().isBlank()
                ? username
                : profile.name().trim();
        User user = registration.createExternalUser(username, fullName, profile.email(), profile.emailVerified());
        identities.save(new ExternalIdentity(
                user.getId(),
                provider,
                profile.providerUserId(),
                profile.email(),
                profile.emailVerified(),
                LocalDateTime.now()));
        // A foto baixa e sobe DEPOIS do commit: I/O externo não
        // segura a conexão do pool dentro desta transação (#506).
        String pictureUrl = profile.pictureUrl();
        if (pictureUrl != null && !pictureUrl.isBlank()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    pictures.importPicture(provider, user, pictureUrl);
                }
            });
        }
        return user;
    }

    /**
     * Sugestão a partir do e-mail (parte local) ou do nome:
     * minúsculas sem acento, separadores válidos, teto de 14
     * caracteres para caber o sufixo dentro dos 16 do username.
     *
     * <p>O candidato segue a mesma régua do cadastro comum (#963):
     * válido pelo {@link NameValidator} e fora de
     * {@link ReservedUsernames}. Base curta demais ou reservada
     * avança para o sufixo numérico, como já fazia a colisão —
     * nenhum candidato fora da régua é sugerido.
     */
    String suggestUsername(ExternalProfile profile) {
        String base = normalize(baseFrom(profile));
        if (base.length() < 2) {
            base = "user";
        }
        if (base.length() > 14) {
            base = base.substring(0, 14).replaceAll("\\.+$", "");
        }
        String candidate = base;
        int suffix = 2;
        while (!isSuggestible(candidate)) {
            String tail = String.valueOf(suffix++);
            int room = Math.min(base.length(), 16 - tail.length());
            candidate = base.substring(0, room) + tail;
        }
        return candidate;
    }

    private boolean isSuggestible(String candidate) {
        return NameValidator.validateUsername(candidate)
                && !ReservedUsernames.isReserved(candidate)
                && !registration.usernameInUse(candidate);
    }

    private static String baseFrom(ExternalProfile profile) {
        if (profile.email() != null && profile.email().contains("@")) {
            return profile.email().substring(0, profile.email().indexOf('@'));
        }
        return profile.name() == null ? "" : profile.name();
    }

    private static String normalize(String raw) {
        String lowered = Normalizer.normalize(raw, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT);
        String separated = lowered.replaceAll("[^a-z0-9]+", ".");
        return separated.replaceAll("^\\.+|\\.+$", "");
    }
}
