import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { queryKeys } from '../../../shared/api/query-keys';
import type { User } from '../../../shared/types/user';
import { useEmailUnconfirmed } from '../../auth';
import {
  createComment,
  deleteComment,
  getComments,
  getReplies,
  updateComment,
  uploadCommentImage,
} from '../api/interactions';
import {
  getPendingReaction,
  notifyEmailNotConfirmed,
  setDesiredReaction,
} from '../reactions/queue';
import {
  nextReactionSummary,
  type CommentThread,
  type CursorPage,
  type PostComment,
} from '../types';

export type CommentSort = 'recent' | 'relevant';

/**
 * Página de comentários raiz + os fios planos já carregados, por
 * publicId da raiz (#607). O back não aninha mais respostas: cada
 * fio vem do endpoint próprio e mora aqui, ao lado das raízes.
 */
type CommentsData = CursorPage<PostComment> & {
  threads?: Record<string, CommentThread>;
};

function threadsOf(data: CommentsData): Record<string, CommentThread> {
  return data.threads ?? {};
}

function findComment(data: CommentsData, id: string): PostComment | null {
  const root = data.items.find((item) => item.publicId === id);
  if (root) return root;
  for (const thread of Object.values(threadsOf(data))) {
    const reply = thread.items.find((item) => item.publicId === id);
    if (reply) return reply;
  }
  return null;
}

/** Raiz do fio que contém o comentário (ele mesmo, se for raiz). */
function rootIdOf(data: CommentsData, id: string): string | null {
  if (data.items.some((item) => item.publicId === id)) return id;
  for (const [rootId, thread] of Object.entries(threadsOf(data))) {
    if (thread.items.some((item) => item.publicId === id)) return rootId;
  }
  return null;
}

function patchComment(
  data: CommentsData,
  id: string,
  patch: Partial<PostComment>,
): CommentsData {
  const threads = Object.fromEntries(
    Object.entries(threadsOf(data)).map(([rootId, thread]) => [
      rootId,
      {
        ...thread,
        items: thread.items.map((item) =>
          item.publicId === id ? { ...item, ...patch } : item,
        ),
      },
    ]),
  );
  return {
    ...data,
    items: data.items.map((item) =>
      item.publicId === id ? { ...item, ...patch } : item,
    ),
    threads,
  };
}

function insertComment(
  data: CommentsData,
  comment: PostComment,
  rootId: string | null,
): CommentsData {
  if (!comment.parentPublicId || !rootId) {
    return { ...data, items: [...data.items, comment] };
  }
  const threads = { ...threadsOf(data) };
  const thread = threads[rootId] ?? {
    items: [],
    nextCursor: null,
    loaded: false,
  };
  const alreadyThere = thread.items.some(
    (item) => item.publicId === comment.publicId,
  );
  threads[rootId] = {
    ...thread,
    items: alreadyThere ? thread.items : [...thread.items, comment],
  };
  return {
    ...data,
    items: data.items.map((item) =>
      item.publicId === rootId && !alreadyThere
        ? { ...item, replyCount: item.replyCount + 1 }
        : item,
    ),
    threads,
  };
}

function replaceComment(
  data: CommentsData,
  tempId: string,
  created: PostComment,
): CommentsData {
  const threads = Object.fromEntries(
    Object.entries(threadsOf(data)).map(([rootId, thread]) => [
      rootId,
      {
        ...thread,
        items: thread.items.map((item) =>
          item.publicId === tempId ? created : item,
        ),
      },
    ]),
  );
  return {
    ...data,
    items: data.items.map((item) =>
      item.publicId === tempId ? created : item,
    ),
    threads,
  };
}

/**
 * Mescla o fio resolvido pelo deep link (#650): a raiz entra no fim
 * da lista se ainda não estiver nas páginas carregadas (a ordem das
 * demais não muda) e as respostas entram no fio dela, marcado como
 * carregado — o mesmo estado de uma expansão manual.
 */
function mergeResolvedThread(
  data: CommentsData,
  root: PostComment,
  threadItems: PostComment[],
  nextCursor: string | null,
): CommentsData {
  const items = data.items.some((item) => item.publicId === root.publicId)
    ? data.items
    : [...data.items, root];
  const threads = { ...threadsOf(data) };
  const thread = threads[root.publicId] ?? {
    items: [],
    nextCursor: null,
    loaded: false,
  };
  const seen = new Set(thread.items.map((item) => item.publicId));
  threads[root.publicId] = {
    items: [
      ...thread.items,
      ...threadItems.filter(
        (item) => item.publicId !== root.publicId && !seen.has(item.publicId),
      ),
    ],
    nextCursor,
    loaded: true,
  };
  return { ...data, items, threads };
}

/**
 * Placeholder local de comentário removido, na mesma forma do
 * payload da API (#634): sem autor, conteúdo, imagem e edição, com
 * as reações zeradas — só o necessário ao placeholder e ao fio.
 */
function deletedPlaceholder(
  comment: PostComment,
  liveReplyCount: number,
): PostComment {
  return {
    ...comment,
    content: null,
    imageUrl: null,
    author: null,
    editedAt: null,
    deleted: true,
    replyCount: liveReplyCount,
    reactionCount: 0,
    myReaction: null,
    reactionSummary: [],
    replyTo: null,
  };
}

/**
 * Tira o prefixo de menção automática (`@username` no início, regra
 * da #606) do conteúdo: é o que a API faz na resposta quando o
 * comentário respondido foi removido (`withoutParentMention` do
 * `CommentResponseMapper`) — só a exibição muda, o conteúdo gravado
 * não é tocado.
 */
function withoutParentMention(
  content: string | null,
  username: string,
): string | null {
  if (content === null) return content;
  const prefix = `@${username}`;
  const matches =
    content.length >= prefix.length &&
    content.slice(0, prefix.length).toLowerCase() === prefix.toLowerCase() &&
    (content.length === prefix.length || content[prefix.length] === ' ');
  return matches ? content.slice(prefix.length).trim() : content;
}

/**
 * Desanexa as respostas carregadas do comentário removido (#1018):
 * quem o respondia (`parentPublicId`) perde o `replyTo` e o prefixo
 * de menção ao autor dele, na mesma forma que um recarregamento
 * traria da API (#634). Sem isso, o fio seguiria exibindo
 * "Respondendo a @…" com o nome do autor removido até recarregar.
 */
function detachRepliesTo(data: CommentsData, removedId: string): CommentsData {
  const detach = (item: PostComment): PostComment => {
    if (item.parentPublicId !== removedId || !item.replyTo) return item;
    return {
      ...item,
      content: withoutParentMention(item.content, item.replyTo.username),
      replyTo: null,
    };
  };
  const threads = Object.fromEntries(
    Object.entries(threadsOf(data)).map(([rootId, thread]) => [
      rootId,
      { ...thread, items: thread.items.map(detach) },
    ]),
  );
  return { ...data, items: data.items.map(detach), threads };
}

function removeCommentFromData(data: CommentsData, id: string): CommentsData {
  const root = data.items.find((item) => item.publicId === id);
  if (root) {
    // A régua da API (#803) espelhada no cliente (#1011): raiz
    // removida com resposta viva vira placeholder e o fio fica;
    // sem resposta viva, some da lista. O replyCount do servidor já
    // conta só respostas vivas; as carregadas no fio são a rede de
    // segurança do estado local.
    const thread = threadsOf(data)[id];
    const loadedLive = thread
      ? thread.items.filter((item) => !item.deleted).length
      : 0;
    const liveReplyCount = Math.max(root.replyCount, loadedLive);
    if (liveReplyCount > 0) {
      return {
        ...data,
        items: data.items.map((item) =>
          item.publicId === id
            ? deletedPlaceholder(item, liveReplyCount)
            : item,
        ),
      };
    }
    const threads = { ...threadsOf(data) };
    delete threads[id];
    return {
      ...data,
      items: data.items.filter((item) => item.publicId !== id),
      threads,
    };
  }
  const rootId = rootIdOf(data, id);
  if (!rootId) return data;
  const threads = { ...threadsOf(data) };
  const thread = threads[rootId];
  if (thread) {
    // A mesma régua da raiz, um nível abaixo (#1028): resposta
    // removida com filha viva carregada vira placeholder, porque a
    // API a mantém como lápide no fio (#803 olha as filhas diretas,
    // parent_id) ancorando a resposta seguinte; sem filha viva
    // carregada, some do fio. O replyCount do servidor de uma
    // resposta não conta as filhas dela, então as carregadas são a
    // medida — com o max, como na raiz.
    const target = thread.items.find((item) => item.publicId === id);
    const loadedLiveChildren = thread.items.filter(
      (item) => item.parentPublicId === id && !item.deleted,
    ).length;
    const liveReplyCount = Math.max(
      target?.replyCount ?? 0,
      loadedLiveChildren,
    );
    threads[rootId] = {
      ...thread,
      items:
        target && liveReplyCount > 0
          ? thread.items.map((item) =>
              item.publicId === id
                ? deletedPlaceholder(item, liveReplyCount)
                : item,
            )
          : thread.items.filter((item) => item.publicId !== id),
    };
  }
  return {
    ...data,
    items: data.items.map((item) =>
      item.publicId === rootId
        ? { ...item, replyCount: Math.max(0, item.replyCount - 1) }
        : item,
    ),
    threads,
  };
}

/**
 * Espelho local da exclusão: tira o comentário dos dados e desanexa
 * dele as respostas já carregadas (#1018), para a tela ficar
 * idêntica ao que um recarregamento mostraria.
 */
function removeComment(data: CommentsData, id: string): CommentsData {
  const next = removeCommentFromData(data, id);
  return next === data ? data : detachRepliesTo(next, id);
}

/**
 * Desfecho da resolução do fio de um deep link (#650): `found` mescla
 * o fio no cache; `deleted` (alvo removido) e `missing` (fio
 * inexistente) não mesclam nada — a publicação abre como sem link.
 */
export type ThreadResolution = 'found' | 'deleted' | 'missing';

/** Teto de páginas do fio ao procurar o alvo do deep link (20/página). */
const MAX_RESOLVE_PAGES = 10;

export type CreateCommentInput = {
  content: string;
  parentId: string | null;
  parent: PostComment | null;
  imageFile: File | null;
  imagePreview: string | null;
  author: User;
};

/**
 * Comentários de um post com cache por ordenação. Criar é otimista
 * (aparece na hora, troca pelo criado, desfaz se falhar); editar,
 * apagar e reagir reconciliam com a API sem recarregar a tela.
 * Respostas moram no fio plano da raiz (ver CommentsData).
 */
export function useComments(postId: string, sort: CommentSort) {
  const queryClient = useQueryClient();
  const emailUnconfirmed = useEmailUnconfirmed();
  const key = queryKeys.comments(postId, sort);

  const query = useQuery({
    queryKey: key,
    queryFn: async (): Promise<CommentsData> => {
      const page = await getComments(postId, null, sort);
      return { ...page, threads: {} };
    },
    staleTime: 15_000,
  });

  const setData = useCallback(
    (updater: (data: CommentsData) => CommentsData) => {
      queryClient.setQueryData<CommentsData>(key, (data) =>
        data ? updater(data) : data,
      );
    },
    // key muda com postId/sort; a identidade do array é nova a cada
    // render, então dependemos dos valores que a compõem.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [queryClient, postId, sort],
  );

  const findCached = useCallback(
    (id: string): PostComment | null => {
      const data = queryClient.getQueryData<CommentsData>(key);
      return data ? findComment(data, id) : null;
    },
    // Mesma dependência composta de setData.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [queryClient, postId, sort],
  );

  const create = useMutation({
    mutationFn: async (input: CreateCommentInput & { tempId: string }) => {
      const imageUrl = input.imageFile
        ? await uploadCommentImage(postId, input.imageFile)
        : null;
      return createComment(postId, input.content, input.parentId, imageUrl);
    },
    onMutate: (input) => {
      const data = queryClient.getQueryData<CommentsData>(key);
      const rootId =
        input.parent && data
          ? (rootIdOf(data, input.parent.publicId) ?? input.parent.publicId)
          : null;
      const optimistic: PostComment = {
        publicId: input.tempId,
        parentPublicId: input.parentId,
        depth: input.parent ? 1 : 0,
        content: input.content || null,
        imageUrl: input.imagePreview,
        author: input.author,
        createdAt: new Date().toISOString(),
        editedAt: null,
        deleted: false,
        replyCount: 0,
        reactionCount: 0,
        myReaction: null,
        reactionSummary: [],
        replyTo: input.parent
          ? {
              username: input.parent.author?.username ?? '',
            }
          : null,
      };
      setData((current) => insertComment(current, optimistic, rootId));
    },
    onSuccess: (created, input) => {
      setData((data) => replaceComment(data, input.tempId, created));
    },
    onError: (_error, input) => {
      setData((data) => removeComment(data, input.tempId));
    },
  });

  const update = useMutation({
    mutationFn: ({ id, content }: { id: string; content: string }) =>
      updateComment(postId, id, content),
    onSuccess: (updated) => {
      setData((data) => patchComment(data, updated.publicId, updated));
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteComment(postId, id),
    onSuccess: (_data, id) => {
      setData((data) => removeComment(data, id));
      // A prévia do comentário em destaque e o contador do post
      // moram nas queries do feed e do detalhe: sem invalidar, elas
      // seguiriam exibindo o comentário apagado (#1011). Mesmo
      // padrão das mutações de post (usePostMutations).
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.post(postId),
      });
    },
  });

  /**
   * Reagir a comentário pela fila em lote (#788): síncrono e
   * otimista — registra o estado desejado na fila e pinta o overlay
   * no cache; quem reconcilia com o resumo do lote (ou reverte em
   * silêncio) é o provider da fila, pelos eventos dela.
   */
  const toggleReaction = useCallback(
    (comment: PostComment, emoji: string) => {
      // Sem e-mail confirmado, o clique nem enfileira (#1068):
      // avisa na hora e o cache não pinta a reação como aplicada.
      if (emailUnconfirmed) {
        notifyEmailNotConfirmed();
        return;
      }
      // O comentário pode estar desatualizado entre cliques em
      // rajada: o estado de reação de referência é o do cache.
      const latest = findCached(comment.publicId) ?? comment;
      const target = { kind: 'COMMENT' as const, id: latest.publicId };
      const pendingItem = getPendingReaction(target);
      const removing = latest.myReaction === emoji;
      const desired = removing ? null : emoji;
      setDesiredReaction(
        target,
        desired,
        pendingItem?.base ?? latest.myReaction,
      );
      const nextCount = Math.max(
        0,
        latest.reactionCount + (removing ? -1 : latest.myReaction ? 0 : 1),
      );
      setData((data) =>
        patchComment(data, latest.publicId, {
          myReaction: desired,
          reactionCount: nextCount,
          reactionSummary: nextReactionSummary(
            latest.reactionSummary,
            latest.myReaction,
            desired,
            nextCount,
          ),
        }),
      );
    },
    [findCached, setData, emailUnconfirmed],
  );

  const loadMore = useMutation({
    mutationFn: async () => {
      const cursor = queryClient.getQueryData<CommentsData>(key)?.nextCursor;
      if (!cursor) return null;
      return getComments(postId, cursor, sort);
    },
    onSuccess: (page) => {
      if (!page) return;
      setData((data) => {
        // Uma raiz trazida pela resolução do deep link (#650) pode
        // reaparecer na página seguinte: não duplica.
        const seen = new Set(data.items.map((item) => item.publicId));
        return {
          ...data,
          items: [
            ...data.items,
            ...page.items.filter((item) => !seen.has(item.publicId)),
          ],
          nextCursor: page.nextCursor,
        };
      });
    },
  });

  const loadReplies = useMutation({
    mutationFn: (root: PostComment) => {
      const thread =
        queryClient.getQueryData<CommentsData>(key)?.threads?.[root.publicId];
      const cursor = thread?.loaded ? thread.nextCursor : null;
      return getReplies(postId, root.publicId, cursor);
    },
    onSuccess: (page, root) => {
      setData((data) => {
        const threads = { ...threadsOf(data) };
        const thread = threads[root.publicId] ?? {
          items: [],
          nextCursor: null,
          loaded: false,
        };
        // O endpoint devolve o fio inteiro, raiz inclusive: a raiz
        // já está na lista principal e não entra no bloco de respostas.
        const seen = new Set(thread.items.map((item) => item.publicId));
        const items = [
          ...thread.items,
          ...page.items.filter(
            (item) =>
              item.publicId !== root.publicId && !seen.has(item.publicId),
          ),
        ];
        threads[root.publicId] = {
          items,
          nextCursor: page.nextCursor,
          loaded: true,
        };
        return { ...data, threads };
      });
    },
  });

  /**
   * Resolve o fio de um comentário alvo de deep link (#650) a partir
   * do próprio id dele: o endpoint de respostas aceita qualquer
   * membro do fio como âncora e devolve o fio inteiro com a raiz
   * primeiro. Alvo numa página seguinte do fio pagina pela raiz até
   * achar (com teto). Só mescla no cache quando o alvo existe e não
   * foi removido; erro de leitura vira `missing`, sem propagar.
   */
  const resolveThread = useCallback(
    async (anchorId: string): Promise<ThreadResolution> => {
      let page: CursorPage<PostComment>;
      try {
        page = await getReplies(postId, anchorId, null);
      } catch {
        return 'missing';
      }
      if (page.items.length === 0) return 'missing';
      const root =
        page.items.find((item) => item.parentPublicId === null) ??
        page.items[0];
      let items = page.items;
      let nextCursor = page.nextCursor;
      let target = items.find((item) => item.publicId === anchorId);
      let pages = 1;
      while (!target && nextCursor && pages < MAX_RESOLVE_PAGES) {
        let next: CursorPage<PostComment>;
        try {
          next = await getReplies(postId, root.publicId, nextCursor);
        } catch {
          return 'missing';
        }
        items = [...items, ...next.items];
        nextCursor = next.nextCursor;
        target = items.find((item) => item.publicId === anchorId);
        pages += 1;
      }
      if (!target) return 'missing';
      if (target.deleted) return 'deleted';
      setData((data) => mergeResolvedThread(data, root, items, nextCursor));
      return 'found';
    },
    // Mesma dependência composta de setData.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [postId, sort],
  );

  return {
    query,
    threads: query.data?.threads ?? {},
    findComment: findCached,
    create,
    update,
    remove,
    toggleReaction,
    loadMore,
    loadReplies,
    resolveThread,
  };
}
