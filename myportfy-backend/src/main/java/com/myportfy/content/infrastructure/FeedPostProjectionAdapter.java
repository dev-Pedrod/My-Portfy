package com.myportfy.content.infrastructure;

import com.myportfy.content.api.projection.FeedPostProjection;
import com.myportfy.content.api.response.PostResponse;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.util.List;
import org.springframework.stereotype.Repository;

/**
 * Adaptador da API pública {@link FeedPostProjection}: delega à
 * projeção do feed ({@link FeedQueryRepository#projectByIds}),
 * detalhe interno do content. O {@link EntityManager} é o
 * compartilhado da transação corrente — dentro da transação de
 * leitura do chamador, é a mesma sessão que ele usaria direto,
 * com as mesmas consultas e o mesmo orçamento.
 */
@Repository
public class FeedPostProjectionAdapter implements FeedPostProjection {

    @PersistenceContext
    private EntityManager em;

    @Override
    public List<PostResponse> projectByIds(List<Long> ids, long viewerId) {
        return FeedQueryRepository.projectByIds(em, ids, viewerId);
    }
}
