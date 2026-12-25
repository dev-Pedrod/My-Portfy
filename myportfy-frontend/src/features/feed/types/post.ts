import { User } from '../../../shared/types/user';
import { Category } from './category';
import type { PostComment, ReactionType } from '../../engagement';

/** Imagem da galeria da publicação (#559), com o ajuste de recorte dela. */
export type PostImage = {
  /** Identificador público opaco da imagem: único id dela no front. */
  publicId: string;
  url: string;
  position: number;
  imageFocusX?: number;
  imageFocusY?: number;
  imageScale?: number;
};

export type Post = {
  /** Identificador público opaco (#474/#569): único identificador do post no front. */
  publicId?: string;
  createdAt?: string;
  updatedAt?: string;
  title: string;
  content: string;
  author?: User;
  imageURL?: string;
  /** Galeria ordenada por posição (#559); a posição 0 é a capa. */
  images?: Array<PostImage>;
  categories?: Array<Category>;
  categoriesId?: Array<number>;
  reactionCount?: number;
  reactedByMe?: boolean;
  myReactionType?: ReactionType | null;
  reactionTypes?: ReactionType[];
  commentCount?: number;
  /**
   * Pessoas únicas que visualizaram (#621/#622); só vem quando quem
   * olha pode ver (o autor sempre; os demais, com a configuração do
   * autor em público). Ausente = contador não aparece.
   */
  viewCount?: number;
  /** Salvo por quem olha (privado). */
  favoritedByMe?: boolean;
  /** Ocultada pela moderação; só o autor recebe assim. */
  hidden?: boolean;
  /**
   * Versão do locking otimista (#665): só vem no detalhe para o
   * autor e na resposta da edição; a edição a devolve no update.
   */
  version?: number;
  /**
   * Comentário mais relevante embutido (#644): só a resposta do
   * feed traz; nas demais superfícies o campo não existe.
   */
  topComment?: PostComment | null;
};
