import type { User } from '../../shared/types/user';

export type { CursorPage } from '../../shared/types/cursor-page';

const fromCodes = (...codes: number[]): string =>
  String.fromCodePoint(...codes);

/** Coração: a reação do clique/toque direto, como sempre foi. */
export const HEART_EMOJI = fromCodes(0x2764, 0xfe0f);

/**
 * Os 5 clássicos da bandeja (#372), agora como emojis (#854): viram
 * constante de apresentação — preenchem a bandeja de quem ainda não
 * tem recentes e dão nome aos emojis conhecidos nas leituras de
 * tela. Os grafemas são montados por codepoint: nenhum literal de
 * emoji fora do componente de reação (guard `check-no-emoji`).
 */
export const CLASSIC_REACTIONS: Array<{ emoji: string; label: string }> = [
  { emoji: HEART_EMOJI, label: 'Curtir' },
  { emoji: fromCodes(0x26a1), label: 'Impulsionar' },
  { emoji: fromCodes(0x1f44f), label: 'Aplaudir' },
  { emoji: fromCodes(0x1f4a1), label: 'Ideia' },
  { emoji: fromCodes(0x1f602), label: 'Engraçado' },
];

/** Nome de um emoji clássico; emoji fora dos 5 não tem nome próprio. */
export function classicReactionLabel(emoji: string): string | undefined {
  return CLASSIC_REACTIONS.find((option) => option.emoji === emoji)?.label;
}

/**
 * Um grupo do resumo agrupado de reações (#855): o emoji canonizado
 * pelo servidor e quantas pessoas reagiram com ele. O resumo vem
 * ordenado por contagem desc (desempate pelo emoji) e o front exibe
 * como o servidor devolve — canonizar é do back, para o resumo
 * nunca rachar um emoji em dois baldes por divergência de critério.
 */
export type ReactionSummaryGroup = { emoji: string; count: number };

export type ReactionUser = {
  user?: User;
  emoji: string;
};

/**
 * Resposta do "quem reagiu" (#855): a página de pessoas (cursor,
 * filtrada pelo grupo quando `type` vai no pedido) e os grupos do
 * post inteiro, que alimentam os chips da folha de reações.
 */
export type ReactionListResponse = {
  items: ReactionUser[];
  nextCursor: string | null;
  groups: ReactionSummaryGroup[];
  total: number;
};

/** A quem uma resposta responde (#606): o autor respondido. */
export type CommentReplyTo = {
  username: string;
};

export type PostComment = {
  publicId: string;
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
  myReaction: string | null;
  reactionSummary: ReactionSummaryGroup[];
  /** Só em respostas; raiz traz null. */
  replyTo: CommentReplyTo | null;
  /** Ocultado pela moderação; só o autor recebe assim. */
  hidden?: boolean;
};

/**
 * Só o que a prévia de comentário lê (#926): é o contrato do
 * comentário aninhado na atividade do perfil — post dono, pai,
 * profundidade, edição e os demais campos do fio não viajam para
 * aquela superfície. O comentário completo do fio é atribuível.
 */
export type CommentPreview = Pick<
  PostComment,
  | 'publicId'
  | 'content'
  | 'imageUrl'
  | 'author'
  | 'createdAt'
  | 'replyCount'
  | 'reactionCount'
  | 'myReaction'
  | 'reactionSummary'
>;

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
 * Resumo agrupado após reagir/remover (otimista): ajusta os grupos
 * do meu emoji antigo (removido ou trocado) e do novo, some o grupo
 * que zerar e reordena por contagem desc (desempate pelo emoji, a
 * ordem do servidor). É só a estimativa otimista: quem decide é o
 * `reactionSummary` da resposta do servidor, que corrige o caso de
 * outra pessoa ter o mesmo emoji que eu tirei.
 */
export function nextReactionSummary(
  current: ReactionSummaryGroup[] | undefined,
  previousMine: string | null,
  mine: string | null,
  count: number,
): ReactionSummaryGroup[] {
  if (count <= 0) return [];
  const counts = new Map<string, number>();
  for (const group of current ?? []) counts.set(group.emoji, group.count);
  if (previousMine && previousMine !== mine) {
    const previous = (counts.get(previousMine) ?? 0) - 1;
    if (previous > 0) counts.set(previousMine, previous);
    else counts.delete(previousMine);
  }
  if (mine && mine !== previousMine) {
    counts.set(mine, (counts.get(mine) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([emoji, groupCount]) => ({ emoji, count: groupCount }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        (a.emoji < b.emoji ? -1 : a.emoji > b.emoji ? 1 : 0),
    );
}
