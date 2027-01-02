package com.myportfy.account.application;

import com.myportfy.account.api.response.AuthorResponse;
import com.myportfy.account.api.response.UserSuggestionResponse;
import com.myportfy.account.infrastructure.UserRepository;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.shared.text.AccentFold;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Buscas públicas de usuários e projeções de autor, sempre em projeção. */
@Service
public class SearchUsers {

    private final UserRepository userRepository;
    private final CurrentUserProvider currentUser;

    public SearchUsers(UserRepository userRepository, CurrentUserProvider currentUser) {
        this.userRepository = userRepository;
        this.currentUser = currentUser;
    }

    @Transactional(readOnly = true)
    public List<UserSuggestionResponse> suggestions(String q) {
        // Sem acento dos dois lados (#1200): o termo vai dobrado em
        // Java e a coluna pela função accent_fold da consulta, como
        // na busca global (#1195).
        String term = AccentFold.foldTerm(sanitize(q));
        long viewerId = currentUser.id() == null ? -1L : currentUser.id();
        return userRepository.findSuggestions(term, viewerId, Instant.now(), PageRequest.of(0, 8));
    }

    /**
     * Criadores para conhecer fora do feed (#1061): a reserva do
     * cartão quando a derivação dos posts carregados fica vazia.
     * Teto de 5, no mesmo formato do autor do post; por construção
     * ninguém da lista é seguido por quem olha, então o
     * {@code followedByMe} vai sempre falso (no feed ele nasce do
     * payload; aqui a query já exclui os seguidos).
     */
    @Transactional(readOnly = true)
    public List<AuthorResponse> discover() {
        long viewerId = currentUser.id() == null ? -1L : currentUser.id();
        List<AuthorResponse> creators =
                userRepository.findDiscoverableCreators(viewerId, Instant.now(), PageRequest.of(0, 5));
        creators.forEach(creator -> creator.setFollowedByMe(Boolean.FALSE));
        return creators;
    }

    @Transactional(readOnly = true)
    public Map<Long, AuthorResponse> authorProjections(Collection<Long> userIds) {
        if (userIds == null || userIds.isEmpty()) {
            return Map.of();
        }
        return userRepository.findAuthorProjections(userIds).stream()
                .collect(Collectors.toMap(AuthorResponse::getId, response -> response));
    }

    private static String sanitize(String term) {
        return term == null ? "" : term.trim().replace("%", "").replace("_", "");
    }
}
