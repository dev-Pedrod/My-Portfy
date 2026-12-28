package com.myportfy.authentication.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.myportfy.account.application.ExternalUserRegistration;
import com.myportfy.account.domain.ReservedUsernames;
import com.myportfy.authentication.infrastructure.ExternalIdentityRepository;
import com.myportfy.platform.api.validation.NameValidator;
import java.util.Set;
import org.junit.jupiter.api.Test;

/**
 * Régua da sugestão de username do login social (#963): a mesma do
 * cadastro comum — {@link NameValidator} + {@link ReservedUsernames}.
 * Base curta ou reservada avança para o sufixo numérico, como a
 * colisão já fazia.
 */
class ExternalAccountCreatorTest {

    private ExternalAccountCreator creatorWithUsernamesInUse(Set<String> inUse) {
        ExternalUserRegistration registration = mock(ExternalUserRegistration.class);
        when(registration.usernameInUse(anyString())).thenAnswer(invocation -> {
            String candidate = invocation.getArgument(0);
            return inUse.contains(candidate.toLowerCase());
        });
        return new ExternalAccountCreator(
                registration, mock(ExternalIdentityRepository.class), mock(ExternalProfilePictureImporter.class));
    }

    private static ExternalProfile profile(String email) {
        return new ExternalProfile("provider-1", "Nome Provedor", email, true, null);
    }

    @Test
    void baseDeDoisCaracteresGeraUsernameDeTresOuMais() {
        ExternalAccountCreator creator = creatorWithUsernamesInUse(Set.of());

        String suggested = creator.suggestUsername(profile("ab@provedor.com"));

        assertThat(suggested).isEqualTo("ab2");
        assertThat(suggested.length()).isGreaterThanOrEqualTo(3);
        assertThat(NameValidator.validateUsername(suggested)).isTrue();
    }

    @Test
    void emailDeNomeReservadoNaoGeraUsernameReservado() {
        ExternalAccountCreator creator = creatorWithUsernamesInUse(Set.of());

        String fromFeed = creator.suggestUsername(profile("feed@provedor.com"));
        String fromAdmin = creator.suggestUsername(profile("admin@provedor.com"));

        assertThat(fromFeed).isEqualTo("feed2");
        assertThat(fromAdmin).isEqualTo("admin2");
        assertThat(ReservedUsernames.isReserved(fromFeed)).isFalse();
        assertThat(ReservedUsernames.isReserved(fromAdmin)).isFalse();
    }

    @Test
    void baseSemConteudoNaoCaiNoReservadoUser() {
        ExternalAccountCreator creator = creatorWithUsernamesInUse(Set.of());

        String suggested = creator.suggestUsername(profile("@provedor.com"));

        assertThat(suggested).isEqualTo("user2");
        assertThat(NameValidator.validateUsername(suggested)).isTrue();
        assertThat(ReservedUsernames.isReserved(suggested)).isFalse();
    }

    @Test
    void baseValidaLivreSegueSemSufixo() {
        ExternalAccountCreator creator = creatorWithUsernamesInUse(Set.of());

        assertThat(creator.suggestUsername(profile("maria.fake@provedor.com"))).isEqualTo("maria.fake");
    }

    @Test
    void colisaoComUsernameExistenteSegueComSufixo() {
        ExternalAccountCreator creator = creatorWithUsernamesInUse(Set.of("maria.fake"));

        assertThat(creator.suggestUsername(profile("maria.fake@provedor.com"))).isEqualTo("maria.fake2");
    }

    @Test
    void reservadoOcupadoAvancaDoisSufixos() {
        ExternalAccountCreator creator = creatorWithUsernamesInUse(Set.of("feed2"));

        assertThat(creator.suggestUsername(profile("feed@provedor.com"))).isEqualTo("feed3");
    }
}
