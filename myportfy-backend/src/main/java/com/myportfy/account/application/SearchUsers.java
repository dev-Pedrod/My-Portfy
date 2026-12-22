package com.myportfy.account.application;

import com.myportfy.account.api.response.UserResponse;
import com.myportfy.account.api.response.UserSuggestionResponse;
import com.myportfy.account.infrastructure.UserRepository;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.shared.domain.ObjectNotFoundException;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Buscas públicas de usuários e projeções de autor, sempre em projeção. */
@Service
public class SearchUsers {

    private static final int MAX_SEARCH_PAGE_SIZE = 20;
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
    public Map<Long, UserResponse> authorProjections(Collection<Long> userIds) {
        if (userIds == null || userIds.isEmpty()) {
            return Map.of();
        }
        return userRepository.findAuthorProjections(userIds).stream()
                .collect(Collectors.toMap(UserResponse::getId, response -> response));
    }

    @Transactional(readOnly = true)
    public Page<UserResponse> findByName(String name, Pageable pageable) {
        String term = sanitize(name);
        if (term.isEmpty()) {
            throw new ObjectNotFoundException(USER_NOT_FOUND_MESSAGE);
        }
        Page<UserResponse> page = userRepository.findPublicByFullNamePrefix(term, cappedSearchPage(pageable));
        if (page.getTotalElements() == 0) {
            throw new ObjectNotFoundException(USER_NOT_FOUND_MESSAGE);
        }
        return page;
    }

    @Transactional(readOnly = true)
    public Page<UserResponse> findByUsername(String username, Pageable pageable) {
        String term = sanitize(username);
        if (term.isEmpty()) {
            throw new ObjectNotFoundException("Não encontrei nenhum usuário com este nome de usuário");
        }
        Page<UserResponse> page = userRepository.findPublicByUsernamePrefix(term, cappedSearchPage(pageable));
        if (page.getTotalElements() == 0) {
            throw new ObjectNotFoundException("Não encontrei nenhum usuário com este nome de usuário");
        }
        return page;
    }

    private static String sanitize(String term) {
        return term == null ? "" : term.trim().replace("%", "").replace("_", "");
    }

    private static Pageable cappedSearchPage(Pageable pageable) {
        int size = Math.min(Math.max(pageable.getPageSize(), 1), MAX_SEARCH_PAGE_SIZE);
        return PageRequest.of(Math.max(pageable.getPageNumber(), 0), size);
    }
}
