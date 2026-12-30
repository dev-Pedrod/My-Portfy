package com.myportfy.content.api.projection;

import com.myportfy.content.api.response.PostResponse;
import java.util.List;

/**
 * API pública do content para renderizar posts já escolhidos por
 * outra leitura (#1141): quem pagina ids com ranking próprio (a
 * busca global) recebe cada post no {@link PostResponse} do feed,
 * sem projeção paralela para divergir e sem importar a
 * infrastructure do content — a implementação é detalhe interno
 * do módulo.
 */
public interface FeedPostProjection {

    /**
     * Projeção completa dos posts dos {@code ids} dados, na ordem
     * deles: autor, categorias, minha reação, resumo, favorito,
     * contador de visualizações e galeria, como no feed. Id sem
     * post correspondente fica fora da lista. Sem o estado de
     * seguir do autor: a superfície consumidora não o exibe (#925).
     *
     * @param ids ids da página, na ordem de exibição
     * @param viewerId id de quem olha, ou -1 para anônimo
     */
    List<PostResponse> projectByIds(List<Long> ids, long viewerId);
}
