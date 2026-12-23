import { User } from '../../../shared/types/user';
import { Category } from './category';
import type { ReactionType } from '../../engagement';

export type Post = {
  id?: number;
  /** Identificador público opaco (#474): identificador de link do post. */
  publicId?: string;
  createdAt?: string;
  disabledAt?: string;
  updatedAt?: string;
  title: string;
  content: string;
  author?: User;
  imageURL?: string;
  categories?: Array<Category>;
  categoriesId?: Array<number>;
  reactionCount?: number;
  reactedByMe?: boolean;
  myReactionType?: ReactionType | null;
  reactionTypes?: ReactionType[];
  commentCount?: number;
  /** Salvo por quem olha (privado). */
  favoritedByMe?: boolean;
  /** Ocultada pela moderação; só o autor recebe assim. */
  hidden?: boolean;
};
