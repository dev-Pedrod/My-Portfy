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
  /** Identificador público do post (#474), preferido nos links. */
  postPublicId?: string | null;
  postTitle?: string;
  commentId: number | null;
  /** Identificador público do comentário (#571), preferido nos links. */
  commentPublicId?: string | null;
  read: boolean;
  createdAt: string;
};
