import { User } from '../../../shared/types/user';
import { Category } from './category';
import type { PostComment, ReactionSummaryGroup } from '../../engagement';

/** Quem pode ver o contador de visualizações (#622): a conta do autor ou o post. */
export type ViewCountVisibility = 'PUBLIC' | 'ONLY_AUTHOR';

/** Imagem da galeria da publicação (#559), com os ajustes de exibição dela (#1014). */
export type PostImage = {
  /** Identificador público opaco da imagem: único id dela no front. */
  publicId: string;
  url: string;
  position: number;
  /**
   * Enquadramento do feed: foco (fração 0–1) e escala (1–4). O
   * padrão 0.5/0.5/1 é "sem ajuste" — o feed renderiza como sempre.
   * Opcionais no tipo porque payloads antigos em cache podem não
   * trazê-los; a leitura passa por `resolveFeedFrame`.
   */
  focusX?: number;
  focusY?: number;
  scale?: number;
  /**
   * Corte livre do post aberto, em frações da foto: os quatro
   * campos juntos, ou nenhum quando não há corte (a foto aberta
   * sai inteira).
   */
  detailCropX?: number | null;
  detailCropY?: number | null;
  detailCropWidth?: number | null;
  detailCropHeight?: number | null;
};

export type Post = {
  /** Identificador público opaco (#474/#569): único identificador do post no front. */
  publicId?: string;
  createdAt?: string;
  updatedAt?: string;
  title: string;
  content: string | null;
  author?: User;
  imageURL?: string;
  /** Galeria ordenada por posição (#559); a posição 0 é a capa. */
  images?: Array<PostImage>;
  categories?: Array<Category>;
  categoriesId?: Array<number>;
  reactionCount?: number;
  reactedByMe?: boolean;
  /** Meu emoji de reação (#855), canonizado pelo servidor. */
  myReaction?: string | null;
  /** Resumo agrupado por emoji (#855): grupos por contagem desc. */
  reactionSummary?: ReactionSummaryGroup[];
  commentCount?: number;
  /**
   * Pessoas únicas que visualizaram (#621/#622); só vem número
   * quando quem olha pode ver (o autor sempre; os demais, com a
   * visibilidade efetiva em público). `null` (ou ausente) = quem
   * olha não pode ver e o contador não aparece (#853).
   */
  viewCount?: number | null;
  /**
   * Override de visibilidade do contador neste post (#853), só para
   * o autor: `null` = segue o padrão da conta; `PUBLIC`/
   * `ONLY_AUTHOR` vencem a conta neste post. Para os demais leitores
   * o campo não vem (ou vem `null`).
   */
  viewCountVisibilityOverride?: ViewCountVisibility | null;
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
