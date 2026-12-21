export type FollowState = {
  username: string;
  followedByMe: boolean;
  followerCount: number;
};

export type FollowUser = {
  id: number;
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

export type FollowListKind = "followers" | "following";

export type MuteDuration = "SEVEN_DAYS" | "THIRTY_DAYS" | "PERMANENT";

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
  id: number;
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

export type BlockMuteKind = "muted" | "blocked";
