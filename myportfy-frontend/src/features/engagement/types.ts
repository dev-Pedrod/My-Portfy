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
  reactionTypes: ReactionType[];
  replies: PostComment[];
  /** Ocultado pela moderação; só o autor recebe assim. */
  hidden?: boolean;
  repliesNextCursor?: string | null;
};

/**
 * Tipos presentes após reagir/remover (otimista): garante o meu tipo
 * na lista e limpa quando o contador zera. Se eu era o único do meu
 * tipo antigo, o ícone dele some no próximo refetch.
 */
export function nextReactionTypes(
  current: ReactionType[] | undefined,
  mine: ReactionType | null,
  count: number,
): ReactionType[] {
  if (count <= 0) return [];
  const present = new Set(current ?? []);
  if (mine) present.add(mine);
  return REACTION_OPTIONS.map((option) => option.type).filter((type) =>
    present.has(type),
  );
}
