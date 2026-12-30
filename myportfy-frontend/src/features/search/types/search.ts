import type { Post } from '../../feed/types/post';

/**
 * Termo mínimo da busca: abaixo de 3 caracteres nenhuma chamada sai
 * da tela — é a mesma regra do servidor (#839).
 */
export const MIN_SEARCH_TERM_LENGTH = 3;

export type SearchType = 'all' | 'users' | 'posts' | 'portfolios';

/** Um tipo por vez: a tela busca e pagina cada seção separada (#837). */
export type SearchSectionType = 'users' | 'posts' | 'portfolios';

export type SearchPage<T> = {
  content: T[];
  page: number;
  /** Sem total no servidor (sem COUNT): só se há próxima página. */
  hasNext: boolean;
};

export type UserResult = {
  publicId: string;
  username: string;
  fullName?: string | null;
  profilePictureURL?: string | null;
  gender?: string | null;
  headline?: string | null;
  followedByMe?: boolean;
  mutedByMe?: boolean;
  blockedByMe?: boolean;
};

export type PortfolioResult = {
  publicId: string;
  username: string;
  displayName?: string | null;
  headline?: string | null;
  bio?: string | null;
  photoUrl?: string | null;
};

export type SearchResponse = {
  users: SearchPage<UserResult>;
  /**
   * Postagem da busca é o post do feed (#1141): a seção monta o
   * mesmo PostComponent, então a forma é a do feed, sem tipo
   * paralelo simplificado.
   */
  posts: SearchPage<Post>;
  portfolios: SearchPage<PortfolioResult>;
};
