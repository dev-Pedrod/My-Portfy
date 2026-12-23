import type { User } from '../../shared/types/user';

export type AppNotification = {
  publicId: string;
  type:
    | 'POST_REACTION'
    | 'POST_COMMENT'
    | 'COMMENT_REPLY'
    | 'MENTION'
    | 'FOLLOW'
    | 'MODERATION';
  actor?: User;
  actorCount: number;
  /** Identificador público do post (#474). */
  postPublicId?: string | null;
  postTitle?: string;
  /** Identificador público do comentário (#571). */
  commentPublicId?: string | null;
  read: boolean;
  createdAt: string;
};
