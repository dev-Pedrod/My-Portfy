/**
 * Pagina do feed por cursor (keyset, sem total): `nextCursor` null
 * significa que nao ha proxima pagina. So o que o front consome —
 * os campos de compatibilidade com o Page do Spring sairam na #613.
 */
export type FeedPage<T> = {
  content: Array<T>;
  nextCursor: string | null;
};
