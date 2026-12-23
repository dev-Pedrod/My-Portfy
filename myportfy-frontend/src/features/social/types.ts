import type { Post } from '../feed/types/post';
import type { PostComment } from '../engagement/types';

export type FollowState = {
  username: string;
  followedByMe: boolean;
  followerCount: number;
};

export type FollowUser = {
  publicId: string;
  username: string;
  fullName?: string | null;
  profilePictureURL?: string | null;
  gender?: string | null;
  followedByMe: boolean;
  followedAt: string;
  mutedByMe?: boolean;
  blockedByMe?: boolean;
};

export type FollowPage = {
  items: FollowUser[];
  nextCursor: string | null;
};

export type FollowListKind = 'followers' | 'following';

export type MuteDuration = 'SEVEN_DAYS' | 'THIRTY_DAYS' | 'PERMANENT';

export type MuteState = {
  username: string;
  mutedByMe: boolean;
  muteExpiresAt: string | null;
};

export type BlockState = {
  username: string;
  blockedByMe: boolean;
};

export type BlockMuteUser = {
  publicId: string;
  username: string;
  fullName?: string | null;
  profilePictureURL?: string | null;
  gender?: string | null;
  since: string;
  muteExpiresAt?: string | null;
};

export type BlockMutePage = {
  items: BlockMuteUser[];
  nextCursor: string | null;
};

export type BlockMuteKind = 'muted' | 'blocked';

/** Cabeçalho do perfil público social (/u/:username). */
export type UserProfile = {
  publicId: string;
  username: string;
  fullName?: string | null;
  profilePictureURL?: string | null;
  gender?: string | null;
  headline?: string | null;
  followerCount: number;
  followingCount: number;
  postCount: number;
  followedByMe: boolean;
  mutedByMe: boolean;
  blockedByMe: boolean;
  /** Falso com bloqueio em qualquer direção: sem posts/interações. */
  postsVisible: boolean;
  showInteractions: boolean;
  isMe: boolean;
  portfolioSlug: string;
  recentPosts: Post[];
  hasMorePosts: boolean;
};

export type ProfilePostPage = {
  items: Post[];
  nextCursor: string | null;
};

export type UserActivity = {
  id: number;
  type: 'REACTION' | 'COMMENT' | 'FOLLOW';
  createdAt: string;
  postId?: number | null;
  /** Identificador público do post (#474), preferido nos links. */
  postPublicId?: string | null;
  postTitle?: string | null;
  postAuthorUsername?: string | null;
  targetUserPublicId?: string | null;
  targetUsername?: string | null;
  targetFullName?: string | null;
  targetProfilePictureURL?: string | null;
  /** Post interagido completo, vindo junto da interação (#369). */
  post?: Post | null;
  /** Comentário do dono do perfil na interação de comentário (#369). */
  comment?: PostComment | null;
};

export type ActivityPage = {
  items: UserActivity[];
  nextCursor: string | null;
};
