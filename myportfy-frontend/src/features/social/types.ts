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
};

export type FollowPage = {
  items: FollowUser[];
  nextCursor: string | null;
};

export type FollowListKind = "followers" | "following";
