import type { User } from "../shared/types/user";

export type CursorPage<T> = { items: T[]; nextCursor: string | null };

export type ReactionType = "LIGHTNING" | "LIKE" | "CLAP" | "IDEA";

export const REACTION_OPTIONS: Array<{ type: ReactionType; emoji: string; label: string }> = [
  { type: "LIGHTNING", emoji: "⚡", label: "Impulsionar" },
  { type: "LIKE", emoji: "❤️", label: "Curtir" },
  { type: "CLAP", emoji: "👏", label: "Aplaudir" },
  { type: "IDEA", emoji: "💡", label: "Ideia" },
];

export type ReactionUser = {
  user?: User;
  type: ReactionType;
  createdAt: string;
};

export type ReactionResponse = {
  postId: number;
  reactionCount: number;
  reactedByMe: boolean;
  type: ReactionType;
};

export type PostComment = {
  id: number;
  postId: number;
  parentId: number | null;
  depth: number;
  content: string | null;
  imageUrl: string | null;
  author?: User;
  createdAt: string;
  editedAt: string | null;
  deleted: boolean;
  replyCount: number;
  reactionCount: number;
  reactedByMe: boolean;
  myReactionType: ReactionType | null;
  replies: PostComment[];
};

export type AppNotification = {
  id: number;
  type: "POST_REACTION" | "POST_COMMENT" | "COMMENT_REPLY";
  actor?: User;
  actorCount: number;
  postId: number;
  postTitle?: string;
  commentId: number | null;
  read: boolean;
  createdAt: string;
};
