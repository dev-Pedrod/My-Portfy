import type { User } from "../../shared/types/user";

export type AppNotification = {
  id: number;
  type: "POST_REACTION" | "POST_COMMENT" | "COMMENT_REPLY" | "MENTION";
  actor?: User;
  actorCount: number;
  postId: number;
  postTitle?: string;
  commentId: number | null;
  read: boolean;
  createdAt: string;
};
