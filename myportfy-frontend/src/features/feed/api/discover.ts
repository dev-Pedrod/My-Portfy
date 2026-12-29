import { api } from '../../../shared/api/client';
import type { Post } from '../types/post';

/** Criador sugerido pela descoberta: o mesmo formato do autor do post. */
export type DiscoverableCreator = NonNullable<Post['author']>;

/**
 * Criadores para conhecer fora do feed (#1061): contas ativas com
 * post, que o logado ainda não segue, por post mais recente (teto
 * de 5 no servidor). É a reserva do cartão de sugestões — quem
 * chama só pede quando a derivação dos posts carregados fica vazia.
 */
export async function getDiscoverCreators(): Promise<DiscoverableCreator[]> {
  const response = await api.get<DiscoverableCreator[]>('/users/discover');
  return response.data;
}
