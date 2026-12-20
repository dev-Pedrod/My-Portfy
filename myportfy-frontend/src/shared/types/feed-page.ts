/**
 * Pagina do feed por cursor (keyset, sem total): `nextCursor` null
 * significa que nao ha proxima pagina. Substitui o Page do Spring
 * so no feed; categorias seguem paginadas por offset.
 */
export type FeedPage<T> = {
  content: Array<T>;
  nextCursor: string | null;
  size: number;
  numberOfElements: number;
  first: boolean;
  last: boolean;
  empty: boolean;
};
