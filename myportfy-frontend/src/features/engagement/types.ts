import type { User } from "../../shared/types/user";

export type { CursorPage } from "../../shared/types/cursor-page";

export type ReactionType = "LIGHTNING" | "LIKE" | "CLAP" | "IDEA";

/** Curtir (coração) primeiro: é a reação padrão do clique direto. */
export const REACTION_OPTIONS: Array<{ type: ReactionType; label: string }> = [
  { type: "LIKE", label: "Curtir" },
  { type: "LIGHTNING", label: "Impulsionar" },
  { type: "CLAP", label: "Aplaudir" },
  { type: "IDEA", label: "Ideia" },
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
  repliesNextCursor?: string | null;
};

