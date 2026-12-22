import type { User } from '../../shared/types/user';

export type AppNotification = {
  id: number;
  type:
    | 'POST_REACTION'
    | 'POST_COMMENT'
    | 'COMMENT_REPLY'
    | 'MENTION'
    | 'FOLLOW'
    | 'MODERATION';
  actor?: User;
  actorCount: number;
  postId: number | null;
  postTitle?: string;
  commentId: number | null;
  read: boolean;
  createdAt: string;
};
