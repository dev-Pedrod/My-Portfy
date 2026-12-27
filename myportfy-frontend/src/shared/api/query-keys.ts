/** Chaves de cache por domínio, para invalidação precisa. */
export const queryKeys = {
  feed: (search: string) => ['feed', search] as const,
  post: (id: number | string) => ['post', id] as const,
  categories: ['categories'] as const,
  comments: (postId: string, sort: string) =>
    ['comments', postId, sort] as const,
  reactors: (postId: string) => ['reactors', postId] as const,
  notifications: ['notifications'] as const,
  unreadCount: ['notifications', 'unread-count'] as const,
  myPortfolio: ['portfolio', 'me'] as const,
  publicPortfolio: (username: string) =>
    ['portfolio', 'public', username] as const,
  publicProfile: (username: string) =>
    ['public-profile', username.toLowerCase()] as const,
  currentUser: ['profile', 'me'] as const,
  search: (q: string, type: string) => ['search', q, type] as const,
  blockMuteList: (kind: string) => ['block-mute', kind] as const,
  authConfig: ['auth-config'] as const,
  externalProviders: ['external-providers'] as const,
  externalIdentities: ['external-identities'] as const,
};
