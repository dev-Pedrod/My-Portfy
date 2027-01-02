package com.myportfy.content.application;

import com.myportfy.content.infrastructure.PostRepository;
import com.myportfy.social.application.UserActivityService;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Limpeza dos posts totalmente vazios (#1042): a criação aceita o
 * post sem título, sem texto e sem foto porque as fotos sobem
 * depois, em chamadas separadas — quando o upload é abandonado, o
 * post vazio fica para trás. Passadas 24h ele é acidente, não
 * rascunho (post de foto de verdade recebe a imagem na mesma
 * sessão), e sai na varredura diária. A exclusão segue o caminho
 * da exclusão manual: some o post e as atividades dele.
 */
@Service
public class PurgeEmptyPosts {

    static final int MAX_AGE_HOURS = 24;

    private final PostRepository postRepository;
    private final UserActivityService activities;
    private final PostCacheEviction cacheEviction;

    public PurgeEmptyPosts(
            PostRepository postRepository, UserActivityService activities, PostCacheEviction cacheEviction) {
        this.postRepository = postRepository;
        this.activities = activities;
        this.cacheEviction = cacheEviction;
    }

    @Transactional
    public int purge() {
        List<Long> abandonedIds =
                postRepository.findEmptyPostIdsCreatedBefore(LocalDateTime.now().minusHours(MAX_AGE_HOURS));
        for (Long postId : abandonedIds) {
            postRepository.deleteById(postId);
            activities.postDeleted(postId);
        }
        if (!abandonedIds.isEmpty()) {
            cacheEviction.evictPublicViews();
        }
        return abandonedIds.size();
    }
}
