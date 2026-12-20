package com.myportfy.identity.application;

import com.myportfy.identity.infrastructure.UserRepository;
import com.myportfy.shared.mentions.TextTags;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

/** Resolve @usernames do texto para ids em 1 query (sem N+1). */
@Component
public class MentionResolver {
    private final UserRepository users;

    public MentionResolver(UserRepository users) {
        this.users = users;
    }

    @Transactional(readOnly = true)
    public List<Long> mentionedIds(String plainText, Long actorId) {
        Set<String> names = TextTags.mentions(plainText).stream()
                .map(name -> name.toLowerCase(Locale.ROOT))
                .collect(Collectors.toSet());
        if (names.isEmpty()) return List.of();
        return users.findIdsByUsernames(names).stream()
                .filter(id -> !id.equals(actorId))
                .distinct()
                .toList();
    }
}
