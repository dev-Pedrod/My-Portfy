export type SearchType = "all" | "users" | "posts" | "portfolios";

export type SearchPage<T> = {
  content: T[];
  totalElements: number;
  page: number;
  size: number;
  totalPages: number;
};

export type UserResult = {
  id: number;
  username: string;
  fullName?: string | null;
  profilePictureURL?: string | null;
  gender?: string | null;
  headline?: string | null;
};

export type PostResult = {
  id: number;
  title: string;
  description?: string | null;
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
  id: number;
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
