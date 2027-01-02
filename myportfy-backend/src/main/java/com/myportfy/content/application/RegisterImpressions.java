package com.myportfy.content.application;

import com.myportfy.account.application.ConfirmedUser;
import com.myportfy.content.api.request.PostImpressionsRequest;
import com.myportfy.content.infrastructure.PostViewRepository;
import com.myportfy.shared.domain.InteractionException;
import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Registro das impressões do feed (#621): o cliente reporta, em
 * lotes de até 20, os posts que ficaram efetivamente visíveis na
 * tela — aparecer no retorno da API não conta como visto. O
 * registro é idempotente por pessoa/post (a linha de
 * {@code post_view} é única) e o contador público é de pessoas
 * únicas. Lote atrasado (fila offline do cliente) é aceito sem
 * limite de idade.
 *
 * <p>Complexidade: 1 insert em conjunto + 1 update em conjunto por
 * lote, independente do tamanho.</p>
 */
@Service
public class RegisterImpressions {

    static final int MAX_BATCH = 20;

    private final ConfirmedUser confirmedUser;
    private final PostViewRepository views;

    public RegisterImpressions(ConfirmedUser confirmedUser, PostViewRepository views) {
        this.confirmedUser = confirmedUser;
        this.views = views;
    }

    @Transactional
    public void register(PostImpressionsRequest request) {
        var user = confirmedUser.require();
        if (request == null || request.postIds() == null || request.postIds().isEmpty()) {
            return;
        }
        List<UUID> ids = request.postIds();
        if (ids.size() > MAX_BATCH || ids.stream().anyMatch(id -> id == null)) {
            throw new InteractionException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "IMPRESSION_BATCH_INVALID",
                    "O lote de impressões aceita até " + MAX_BATCH + " publicações.");
        }
        views.registerImpressions(user.getId(), List.copyOf(new LinkedHashSet<>(ids)), Instant.now());
    }
}
