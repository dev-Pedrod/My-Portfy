export type SearchType = 'all' | 'users' | 'posts' | 'portfolios';

export type SearchPage<T> = {
  content: T[];
  page: number;
  size: number;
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

export type PostResult = {
  id: number;
  /** Identificador público do post (#474), preferido nos links. */
  publicId?: string | null;
  title: string;
  content?: string | null;
  imageURL?: string | null;
  authorUsername: string;
  authorFullName?: string | null;
  authorProfilePictureURL?: string | null;
  categories: string[];
  reactionCount: number;
  commentCount: number;
  createdAt?: string | null;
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
  query: string;
  users: SearchPage<UserResult>;
  posts: SearchPage<PostResult>;
  portfolios: SearchPage<PortfolioResult>;
};
