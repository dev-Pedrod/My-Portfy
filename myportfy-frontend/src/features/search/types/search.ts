import type { Post } from '../../feed/types/post';

/**
 * Termo mínimo da busca: abaixo de 3 caracteres nenhuma chamada sai
 * da tela — é a mesma regra do servidor (#839).
 */
export const MIN_SEARCH_TERM_LENGTH = 3;

export type SearchType = 'all' | 'users' | 'posts' | 'portfolios';

/** Um tipo por vez: a tela busca e pagina cada seção separada (#837). */
export type SearchSectionType = 'users' | 'posts' | 'portfolios';

/** Ordenação da busca (#1144): relevância é o padrão das três seções. */
export type SearchSort = 'relevance' | 'newest' | 'oldest';

/**
 * Filtros da busca (#1144): cada seção consome os que lhe dizem
 * respeito (categoria e foto são das postagens; portfólio e não
 * seguidos, dos usuários; a ordenação é o filtro geral, vale para
 * as três) e o servidor aplica tudo dentro das consultas, sobre o
 * resultado inteiro. Desde a #1197 o cliente também só envia cada
 * filtro na chamada da sua seção, e o diálogo agrupa por seção.
 * Portfólios não têm filtro próprio: o modelo atual não guarda
 * categoria de portfólio, então a tela não oferece o que o
 * servidor não tem.
 */
export type SearchFilters = {
  sort: SearchSort;
  categoryId: number | null;
  hasPhoto: boolean;
  onlyWithPortfolio: boolean;
  onlyNotFollowing: boolean;
};

export const DEFAULT_SEARCH_FILTERS: SearchFilters = {
  sort: 'relevance',
  categoryId: null,
  hasPhoto: false,
  onlyWithPortfolio: false,
  onlyNotFollowing: false,
};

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
