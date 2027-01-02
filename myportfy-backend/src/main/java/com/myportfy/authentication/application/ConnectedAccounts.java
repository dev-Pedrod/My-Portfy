package com.myportfy.authentication.application;

import com.myportfy.account.application.UserService;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.domain.ExternalIdentity;
import com.myportfy.authentication.domain.ExternalProvider;
import com.myportfy.authentication.infrastructure.ExternalIdentityRepository;
import com.myportfy.shared.domain.InteractionException;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Contas conectadas do usuário logado: lista os vínculos e
 * desvincula. Desvincular o último meio de entrada é recusado —
 * conta sem senha e com um único vínculo ficaria sem como entrar;
 * com senha ou outro vínculo, o desvínculo é livre.
 */
@Service
public class ConnectedAccounts {

    private final ExternalIdentityRepository identities;
    private final UserService users;
    private final CurrentUserProvider currentUser;

    public ConnectedAccounts(
            ExternalIdentityRepository identities, UserService users, CurrentUserProvider currentUser) {
        this.identities = identities;
        this.users = users;
        this.currentUser = currentUser;
    }

    @Transactional(readOnly = true)
    public List<ExternalIdentity> listMine() {
        return identities.findAllByUserIdOrderByCreatedAtAsc(currentUser.id());
    }

    @Transactional
    public void unlink(ExternalProvider provider) {
        Long userId = currentUser.id();
        // Lock pessimista na linha do usuário: dois unlinks
        // concorrentes da mesma conta serializam aqui, e a contagem
        // de vínculos da segunda chamada já enxerga a remoção da
        // primeira — sem o lock, ambas liam count == 2 e a conta sem
        // senha ficava sem nenhum meio de entrada (#509).
        User user = users.findByIdForUpdate(userId);
        boolean hasPassword = user.getPassword() != null && !user.getPassword().isBlank();
        if (!hasPassword && identities.countByUserId(userId) <= 1) {
            throw new InteractionException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "LAST_LOGIN_METHOD",
                    "Este é seu único meio de entrada. Defina uma senha ou conecte outro provedor antes de desconectar.");
        }
        identities.deleteByUserIdAndProvider(userId, provider);
    }
}
