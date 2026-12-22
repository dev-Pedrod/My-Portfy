package com.myportfy.account.application;

import com.myportfy.account.domain.User;
import com.myportfy.account.infrastructure.UserRepository;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.shared.domain.EmailNotConfirmedException;
import com.myportfy.shared.domain.InteractionException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/** Usuário logado com e-mail confirmado, regra comum de reagir/comentar (como publicar). */
@Component
public class ConfirmedUser {
    private final CurrentUserProvider currentUser;
    private final UserRepository users;

    public ConfirmedUser(CurrentUserProvider c, UserRepository u) {
        currentUser = c;
        users = u;
    }

    public User require() {
        return require(false);
    }
    /**
     * Igual a require(), mas com lock pessimista na linha do autor:
     * serializa contar+inserir das cotas de conteúdo por conta, para
     * criações concorrentes não furarem o teto lendo a mesma contagem.
     * Chamar dentro da transação da escrita; o lock cai no commit.
     */
    public User requireForUpdate() {
        return require(true);
    }

    private User require(boolean forUpdate) {
        Long id = currentUser.id();
        if (id == null)
            throw new InteractionException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Você precisa estar logado.");
        User user = (forUpdate ? users.findByIdForUpdate(id) : users.findById(id))
                .orElseThrow(() -> new InteractionException(
                        HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Você precisa estar logado."));
        if (!Boolean.TRUE.equals(user.getIsEmailEnabled()))
            throw new EmailNotConfirmedException("Você precisa confirmar seu e-mail para interagir.");
        return user;
    }

    public Long idOrNull() {
        return currentUser.id();
    }
}
