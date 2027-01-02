package com.myportfy.account.application;

import static java.time.LocalDateTime.now;
import static org.springframework.transaction.annotation.Propagation.REQUIRED;

import com.myportfy.account.api.request.UserMeUpdateRequest;
import com.myportfy.account.domain.AvatarChoice;
import com.myportfy.account.domain.ReservedUsernames;
import com.myportfy.account.domain.User;
import com.myportfy.account.infrastructure.UserRepository;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.platform.api.validation.NameValidator;
import com.myportfy.shared.domain.EditConflictException;
import com.myportfy.shared.domain.ObjectNotFoundException;
import com.myportfy.shared.domain.ProfileUpdateException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Atualização do próprio perfil (PUT /users/me): unicidade de
 * username e as réguas de nome/username moram aqui; o
 * {@code UserService} só delega. Editar o perfil é escrita e
 * exige e-mail confirmado (#1057); o e-mail não muda mais por
 * aqui — a troca é o fluxo próprio da {@code EmailChange}.
 */
@Service
@Slf4j
public class ProfileUpdater {

    private static final String USER_NOT_FOUND_MESSAGE = "Não encontrei nenhum usuário..";

    private final UserRepository userRepository;
    private final CurrentUserProvider currentUser;
    private final AuthorCacheEviction cacheEviction;

    public ProfileUpdater(
            UserRepository userRepository, CurrentUserProvider currentUser, AuthorCacheEviction cacheEviction) {
        this.userRepository = userRepository;
        this.currentUser = currentUser;
        this.cacheEviction = cacheEviction;
    }

    @Transactional(propagation = REQUIRED)
    public User updateCurrentUserProfile(UserMeUpdateRequest object) {
        User user = loadCurrentUser();
        // Edição de perfil é escrita (#1057): sem e-mail confirmado
        // ela barra como as demais escritas — a exceção é a troca
        // de e-mail, que tem endpoint próprio justamente para a
        // conta não confirmada sair do beco.
        if (!Boolean.TRUE.equals(user.getIsEmailEnabled())) {
            throw new com.myportfy.shared.domain.EmailNotConfirmedException(
                    "Você precisa confirmar seu e-mail para editar o perfil.");
        }
        // Locking otimista (#665): a tela mandou a versão que
        // carregou; se a conta mudou desde então, 409 antes de
        // mutar qualquer campo. Sem versão no request (cliente
        // antigo), quem protege é o @Version no flush.
        if (object.getVersion() != null && !object.getVersion().equals(user.getVersion())) {
            log.warn("Stale profile edit for user {}", user.getId());
            throw new EditConflictException();
        }
        // Nome ALTERADO segue a mesma régua do cadastro (#983): o
        // NameValidator é a fonte única (2 a 55, letras e espaços),
        // com a mesma recusa de formato do username abaixo. O
        // INALTERADO não é revalidado — conta legada com nome fora
        // da régua atual (gravado cru pelo login social antes da
        // #983) edita bio/foto sem ser obrigada a renomear, como o
        // username na #959.
        String fullName = object.getFullName().trim();
        if (!fullName.equals(user.getFullName()) && !NameValidator.validateName(fullName)) {
            throw new ProfileUpdateException(
                    HttpStatus.UNPROCESSABLE_ENTITY, "NAME_INVALID", "Use somente letras, entre 2 e 55 caracteres.");
        }
        user.setFullName(fullName);
        if (object.getBirthDate() != null) {
            user.setBirthDate(object.getBirthDate());
        }
        if (object.getGender() != null) {
            user.setGender(object.getGender());
        }
        // Descrição do gênero (#589): mexeu no gênero ou mandou o
        // texto, a regra reaplica sobre o gênero efetivo — trocar
        // para MALE/FEMALE limpa o texto mesmo sem mandá-lo.
        if (object.getGender() != null || object.getGenderDescription() != null) {
            String candidate =
                    object.getGenderDescription() != null ? object.getGenderDescription() : user.getGenderDescription();
            user.setGenderDescription(User.normalizeGenderDescription(user.getGender(), candidate));
        }
        if (object.getShowInteractions() != null) {
            user.setShowInteractions(object.getShowInteractions());
        }
        if (object.getViewCountVisibility() != null) {
            user.setViewCountVisibility(object.getViewCountVisibility());
        }
        if (object.getBiography() != null) {
            user.setBiography(object.getBiography().trim());
        }
        // Escolha de avatar (#1166): null = não altera; "" limpa
        // (volta à bolinha); documento presente é validado e gravado
        // na forma canônica de AvatarChoice.
        if (object.getAvatarChoice() != null) {
            try {
                user.setAvatarChoice(AvatarChoice.canonicalize(object.getAvatarChoice()));
            } catch (IllegalArgumentException invalid) {
                throw new ProfileUpdateException(
                        HttpStatus.UNPROCESSABLE_ENTITY, "AVATAR_CHOICE_INVALID", "Escolha de avatar inválida.");
            }
        }
        // A comparação "mudou?" usa o valor APARADO, o mesmo da
        // validação e da unicidade abaixo (#984): reenviar o próprio
        // username com espaços nas pontas é "inalterado" — com o
        // valor cru, a comparação divergia das outras checagens e a
        // unicidade encontrava a própria linha, devolvendo 409
        // USERNAME_TAKEN para quem não trocou nada.
        String newUsername = object.getUsername() != null ? object.getUsername().trim() : null;
        if (newUsername != null && !newUsername.equalsIgnoreCase(user.getUsername())) {
            // Username ALTERADO segue a mesma régua do cadastro e da
            // disponibilidade (#959): o NameValidator é a fonte única
            // (regex estrita, 3 a 16). O INALTERADO nem chega aqui —
            // conta legada com username fora da régua atual (ex.: 2
            // caracteres, vindo do login social) edita nome/bio/foto
            // sem ser obrigada a renomear. A recusa espelha a do
            // cadastro: 422 com a mesma mensagem de formato.
            if (!NameValidator.validateUsername(newUsername)) {
                throw new ProfileUpdateException(
                        HttpStatus.UNPROCESSABLE_ENTITY,
                        "USERNAME_INVALID",
                        "Use somente letras, números e .-_ entre as letras.");
            }
            // O username novo difere do próprio ignorando a caixa, então
            // qualquer correspondência é necessariamente outra conta.
            // Nome reservado do produto entra na mesma recusa (#588).
            if (ReservedUsernames.isReserved(newUsername) || userRepository.existsByUsernameIgnoreCase(newUsername)) {
                throw new ProfileUpdateException(
                        HttpStatus.CONFLICT, "USERNAME_TAKEN", "Este nome de usuário já está em uso.");
            }
            user.setUsername(newUsername);
        }
        // O e-mail NÃO muda mais por aqui (#1057): nem confirmado
        // (a imutabilidade da #997) nem pendente — a troca é o
        // fluxo próprio com senha atual e link(s) de posse
        // (EmailChange), e o campo saiu do DTO de edição.
        user.setUpdatedAt(now());
        log.info("Updating own profile, id: {}", user.getId());
        User saved = userRepository.saveAndFlush(user);
        cacheEviction.evictAuthor(saved);
        return saved;
    }

    private User loadCurrentUser() {
        Long id = currentUser.id();
        return userRepository.findById(id).orElseThrow(() -> {
            log.error("User with id: {} not found", id);
            return new ObjectNotFoundException(USER_NOT_FOUND_MESSAGE);
        });
    }
}
