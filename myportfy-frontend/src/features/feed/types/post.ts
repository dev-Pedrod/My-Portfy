import {User} from "../../../shared/types/user";
import {Category} from "./category";
import type { ReactionType } from "../../engagement";

export type Post = {
  id?: number;
  createdAt?: string;
  disabledAt?: string;
  updatedAt?: string;
  title: string;
  content: string;
  description: string;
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
}
