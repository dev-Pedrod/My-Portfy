package com.myportfy.authentication.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.myportfy.account.application.ExternalUserRegistration;
import com.myportfy.account.domain.ReservedUsernames;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.domain.ExternalProvider;
import com.myportfy.authentication.infrastructure.ExternalIdentityRepository;
import com.myportfy.platform.api.validation.NameValidator;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

/**
 * Régua da sugestão de username do login social (#963): a mesma do
 * cadastro comum — {@link NameValidator} + {@link ReservedUsernames}.
 * Base curta ou reservada avança para o sufixo numérico, como a
 * colisão já fazia.
 *
 * <p>E a régua do nome completo (#983): nome do provedor válido é
 * mantido como veio; fora da régua, é reescrito com os trechos de
 * letras que ele tem — nenhum caminho grava nome que a edição de
 * perfil recusaria, travando a conta.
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

    @Test
    void nomeDoProvedorDentroDaReguaEMantidoComoVeio() {
        ExternalAccountCreator creator = creatorWithUsernamesInUse(Set.of());

        assertThat(creator.fitFullName("Maria D'Ávila", "maria.davila")).isEqualTo("Maria D'Ávila");
        assertThat(creator.fitFullName("  João Pedro  ", "joao.pedro")).isEqualTo("João Pedro");
    }

    @Test
    void nomeDoProvedorForaDaReguaEReescritoComOsTrechosDeLetras() {
        ExternalAccountCreator creator = creatorWithUsernamesInUse(Set.of());

        assertThat(creator.fitFullName("João P. Silva", "joao.silva")).isEqualTo("João P Silva");
        assertThat(creator.fitFullName("Anne-Marie Souza", "anne.souza")).isEqualTo("Anne Marie Souza");
        assertThat(creator.fitFullName("User 123", "user")).isEqualTo("User");
    }

    @Test
    void nomeDoProvedorLongoDemaisECortadoDentroDaRegua() {
        ExternalAccountCreator creator = creatorWithUsernamesInUse(Set.of());

        String fitted = creator.fitFullName("A".repeat(40) + " " + "B".repeat(40), "nome.longo");

        assertThat(fitted.length()).isLessThanOrEqualTo(55);
        assertThat(NameValidator.validateName(fitted)).isTrue();
    }

    @Test
    void semNomeAproveitavelONomeSaiDoUsername() {
        ExternalAccountCreator creator = creatorWithUsernamesInUse(Set.of());

        assertThat(creator.fitFullName(null, "cecilia.xavier")).isEqualTo("cecilia xavier");
        assertThat(creator.fitFullName("123 !!!", "user2")).isEqualTo("user");
    }

    @Test
    void semNomeNemUsernameAproveitavelCaiNaReservaValida() {
        ExternalAccountCreator creator = creatorWithUsernamesInUse(Set.of());

        assertThat(NameValidator.validateName(creator.fitFullName(null, "123"))).isTrue();
    }

    @Test
    void criacaoGravaNomeDentroDaRegua() {
        ExternalUserRegistration registration = mock(ExternalUserRegistration.class);
        when(registration.usernameInUse(anyString())).thenReturn(false);
        when(registration.createExternalUser(anyString(), anyString(), anyString(), anyBoolean()))
                .thenReturn(new User());
        ExternalAccountCreator creator = new ExternalAccountCreator(
                registration, mock(ExternalIdentityRepository.class), mock(ExternalProfilePictureImporter.class));

        creator.createAccount(
                ExternalProvider.GOOGLE,
                new ExternalProfile("provider-1", "João P. Silva 123", "joao@provedor.com", true, null));

        ArgumentCaptor<String> fullName = ArgumentCaptor.forClass(String.class);
        verify(registration).createExternalUser(anyString(), fullName.capture(), anyString(), anyBoolean());
        assertThat(fullName.getValue()).isEqualTo("João P Silva");
        assertThat(NameValidator.validateName(fullName.getValue())).isTrue();
    }
}
