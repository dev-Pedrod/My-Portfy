import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '../../../shared/api/query-keys';
import { getPostById } from '../api/posts';
import type { Post } from '../types/post';

/**
 * Publicação do modal de detalhe; cache curto, reação invalida o feed.
 *
 * `seed` é o post que a tela de origem (feed, salvos, perfil) já tem
 * em mãos: ele entra como dado inicial com carimbo zero, então
 * o modal pinta na hora com ele e a busca do detalhe roda em segundo
 * plano mesmo assim — é ela que registra o retorno ao post no
 * servidor e traz o que só o detalhe tem (ex.: a versão de edição do
 * autor), atualizando o post no lugar quando volta.
 */
export function usePostDetail(id: string, seed?: Post) {
  return useQuery({
    queryKey: queryKeys.post(id),
    queryFn: () => getPostById(id),
    enabled: id.length > 0,
    staleTime: 30_000,
    initialData: seed !== undefined && seed.publicId === id ? seed : undefined,
    initialDataUpdatedAt: 0,
  });
}
