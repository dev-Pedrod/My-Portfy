import type { Post } from '../feed/types/post';
import type { CommentPreview } from '../engagement/types';

export type FollowUser = {
  publicId: string;
  username: string;
  fullName?: string | null;
  profilePictureURL?: string | null;
  gender?: string | null;
  followedByMe: boolean;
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
  mutedByMe: boolean;
};

export type BlockState = {
  blockedByMe: boolean;
};

export type BlockMuteUser = {
  publicId: string;
  username: string;
  fullName?: string | null;
  profilePictureURL?: string | null;
  gender?: string | null;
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
  type: 'REACTION' | 'COMMENT' | 'FOLLOW';
  createdAt: string;
  /** Identificador público do post (#474), usado nos links. */
  postPublicId?: string | null;
  postTitle?: string | null;
  targetUsername?: string | null;
  targetFullName?: string | null;
  /** Post interagido completo, vindo junto da interação (#369). */
  post?: Post | null;
  /** Comentário do dono do perfil na interação de comentário (#369). */
  comment?: CommentPreview | null;
};

export type ActivityPage = {
  items: UserActivity[];
  nextCursor: string | null;
};
