package com.myportfy.account.application;

import com.myportfy.account.api.response.AuthorResponse;
import com.myportfy.account.api.response.UserSuggestionResponse;
import com.myportfy.account.infrastructure.UserRepository;
import com.myportfy.authentication.application.CurrentUserProvider;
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

    private static final String USER_NOT_FOUND_MESSAGE = "Não encontrei nenhum usuário..";

    private final UserRepository userRepository;
    private final CurrentUserProvider currentUser;

    public SearchUsers(UserRepository userRepository, CurrentUserProvider currentUser) {
        this.userRepository = userRepository;
        this.currentUser = currentUser;
    }

    @Transactional(readOnly = true)
    public List<UserSuggestionResponse> suggestions(String q) {
        String term = sanitize(q);
        long viewerId = currentUser.id() == null ? -1L : currentUser.id();
        return userRepository.findSuggestions(term, viewerId, Instant.now(), PageRequest.of(0, 8));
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
