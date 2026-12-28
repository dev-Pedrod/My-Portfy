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
import java.util.ArrayList;
import java.util.List;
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

    /** Reserva do nome quando nem o provedor nem o username têm trecho de letras aproveitável (#983). */
    private static final String FALLBACK_FULL_NAME = "Usuário";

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
        String fullName = fitFullName(profile.name(), username);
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

    /**
     * Nome completo dentro da mesma régua do cadastro comum
     * (#983): o nome do provedor válido pelo {@link NameValidator}
     * é mantido como veio (aparado); fora da régua — ponto, hífen,
     * dígitos, mais de 55 caracteres —, é reescrito de forma
     * determinística com os trechos de letras que ele tem. Sem
     * trecho aproveitável no nome, o nome sai do username sugerido;
     * sem nada, cai na reserva fixa. Nenhum caminho grava nome que
     * a edição de perfil recusaria, que era o que travava a conta.
     */
    String fitFullName(String providerName, String username) {
        if (providerName != null && NameValidator.validateName(providerName.trim())) {
            return providerName.trim();
        }
        String fromProvider = lettersOnlyName(providerName);
        if (NameValidator.validateName(fromProvider)) {
            return fromProvider;
        }
        String fromUsername = lettersOnlyName(username);
        if (NameValidator.validateName(fromUsername)) {
            return fromUsername;
        }
        return FALLBACK_FULL_NAME;
    }

    /**
     * Trechos de letras do texto bruto, ligados por espaço simples:
     * separador é qualquer sequência sem letra nem apóstrofo, e o
     * apóstrofo interno sobrevive como separador de trecho
     * ({@code D'Ávila}). O resultado é cortado no teto da régua,
     * sem terminar em separador.
     */
    private static String lettersOnlyName(String raw) {
        if (raw == null) {
            return "";
        }
        List<String> words = new ArrayList<>();
        for (String token : raw.split("[^\\p{L}']+")) {
            String word = token.replaceAll("'+", "'").replaceAll("^'+|'+$", "");
            if (!word.isEmpty()) {
                words.add(word);
            }
        }
        String joined = String.join(" ", words);
        if (joined.length() > 55) {
            joined = joined.substring(0, 55).replaceAll("[ ']+$", "");
        }
        return joined;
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
