import type { User } from '../../shared/types/user';

export type { CursorPage } from '../../shared/types/cursor-page';

export type ReactionType = 'LIGHTNING' | 'LIKE' | 'CLAP' | 'IDEA' | 'FUNNY';

/** Curtir (coração) primeiro: é a reação padrão do clique direto. */
export const REACTION_OPTIONS: Array<{ type: ReactionType; label: string }> = [
  { type: 'LIKE', label: 'Curtir' },
  { type: 'LIGHTNING', label: 'Impulsionar' },
  { type: 'CLAP', label: 'Aplaudir' },
  { type: 'IDEA', label: 'Ideia' },
  { type: 'FUNNY', label: 'Engraçado' },
];

export type ReactionUser = {
  user?: User;
  type: ReactionType;
  createdAt: string;
};

export type ReactionResponse = {
  postPublicId: string;
  reactionCount: number;
  reactedByMe: boolean;
  type: ReactionType;
  /** Tipos presentes após a mutação, na ordem da bandeja (autoritativo). */
  reactionTypes: ReactionType[];
};

export type CommentReactionResponse = {
  commentPublicId: string;
  reactionCount: number;
  reactedByMe: boolean;
  type: ReactionType;
  /** Tipos presentes após a mutação, na ordem da bandeja (autoritativo). */
  reactionTypes: ReactionType[];
};

/** A quem uma resposta responde (#606): autor e comentário respondidos. */
export type CommentReplyTo = {
  username: string;
  publicId: string;
};

export type PostComment = {
  publicId: string;
  postPublicId: string;
  parentPublicId: string | null;
  depth: number;
  content: string | null;
  imageUrl: string | null;
  /** Comentário removido vem sem autor (`null`, #634). */
  author?: User | null;
  createdAt: string;
  editedAt: string | null;
  deleted: boolean;
  replyCount: number;
  reactionCount: number;
  reactedByMe: boolean;
  myReactionType: ReactionType | null;
  reactionTypes: ReactionType[];
  /** Só em respostas; raiz traz null. */
  replyTo: CommentReplyTo | null;
  /** Ocultado pela moderação; só o autor recebe assim. */
  hidden?: boolean;
};

/**
 * Fio plano de um comentário raiz (#607): as respostas carregadas
 * pelo endpoint de fio (sem a própria raiz) e o cursor da próxima
 * página. `loaded` distingue "nunca buscado" de "buscado e vazio".
 */
export type CommentThread = {
  items: PostComment[];
  nextCursor: string | null;
  loaded: boolean;
};

/**
 * Tipos presentes após reagir/remover (otimista): tira o meu tipo
 * antigo (removido ou trocado), garante o novo e limpa quando o
 * contador zera. É só a estimativa otimista: quem decide é o
 * `reactionTypes` da resposta do servidor, que corrige o caso de
 * outra pessoa ter o mesmo tipo que eu tirei.
 */
export function nextReactionTypes(
  current: ReactionType[] | undefined,
  previousMine: ReactionType | null,
  mine: ReactionType | null,
  count: number,
): ReactionType[] {
  if (count <= 0) return [];
  const present = new Set(current ?? []);
  if (previousMine && previousMine !== mine) present.delete(previousMine);
  if (mine) present.add(mine);
  return REACTION_OPTIONS.map((option) => option.type).filter((type) =>
    present.has(type),
  );
}
