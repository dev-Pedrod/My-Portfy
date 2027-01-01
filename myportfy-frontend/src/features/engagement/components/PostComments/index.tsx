import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { IoClose, IoSend } from 'react-icons/io5';

import {
  EMAIL_CONFIRMATION_MESSAGES,
  EmailNoticeBox,
  isEmailConfirmationError,
  useAuth,
  useEmailUnconfirmed,
} from '../../../auth';
import { useMobileViewport } from '../../../../shared/ui/useMobileViewport';
import { useComments, type CommentSort } from '../../hooks/useComments';
import type { PostComment } from '../../types';
import { getApiErrorMessage } from '../../../../shared/api/api-error';
import { ProfileLink } from '../../../../shared/ui/ProfileLink';
import { MentionTextarea } from '../../../../shared/mentions';
import { useScrollChromeHold } from '../../../../routes/layout/scrollChrome';
import { ReportDialog } from '../../../moderation';
import { ConfirmAction } from '../../../../shared/ui/ConfirmAction';
import { CommentSkeleton } from '../../../../shared/ui/Skeleton';
import * as Styled from './styles';
import { AttachmentButton, AttachmentPreviewBlock } from './AttachmentControl';
import { AttachEditor } from '../../../../shared/ui/AttachEditor';
import type { BurnResult } from '../../../../shared/ui/AttachEditor/burn';
import { CommentItem } from './CommentItem';
import { DropOverlay } from '../../../../shared/ui/FileDrop';
import {
  useFileDrop,
  useWindowFileDropGuard,
} from '../../../../shared/ui/FileDrop/useFileDrop';

type Props = {
  postId: string;
  highlightCommentId?: string;
  onCountChange?: (delta: number) => void;
  /** Publicação aberta: o composer principal fica ancorado no rodapé. */
  stickyComposer?: boolean;
  /**
   * Coluna da conversa do post aberto no PC (#1109): só a lista de
   * comentários rola (com barra fina visível) e o composer fica
   * ancorado no rodapé da coluna. Só o detalhe em duas colunas usa;
   * no celular e no feed o layout é o de sempre.
   */
  columnLayout?: boolean;
};

export const PostComments = ({
  postId,
  onCountChange,
  highlightCommentId,
  stickyComposer,
  columnLayout,
}: Props) => {
  const { user } = useAuth();
  const emailUnconfirmed = useEmailUnconfirmed();
  const [showEmailNotice, setShowEmailNotice] = useState(false);
  const navigate = useNavigate();
  const isMobile = useMobileViewport();
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [sort, setSort] = useState<CommentSort>('recent');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [replyImageFile, setReplyImageFile] = useState<File | null>(null);
  const [replyImagePreview, setReplyImagePreview] = useState<string | null>(
    null,
  );
  const [reportCommentId, setReportCommentId] = useState<string | null>(null);
  // Fios abertos (#639): o "(N)" expande/recolhe sem nova busca —
  // as respostas carregadas ficam no estado de `threads`.
  const [openThreads, setOpenThreads] = useState<Record<string, boolean>>({});
  const [deleteTarget, setDeleteTarget] = useState<PostComment | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const actionInFlight = useRef(false);
  // Caixa inteira do composer: é ela que ancora a lista de @ (#1215).
  const composerBarRef = useRef<HTMLFormElement | null>(null);

  const {
    query,
    threads,
    findComment,
    create,
    update,
    remove: removeMutation,
    toggleReaction,
    loadMore: loadMoreMutation,
    loadReplies,
    resolveThread,
  } = useComments(postId, sort);
  const comments = query.data?.items ?? [];
  const nextCursor = query.data?.nextCursor ?? null;
  const loading = query.isPending;
  const error = query.isError
    ? getApiErrorMessage(
        query.error,
        'Não foi possível carregar os comentários.',
      )
    : null;
  const busy = create.isPending || update.isPending || removeMutation.isPending;

  useEffect(
    () => () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    },
    [imagePreview],
  );
  useEffect(
    () => () => {
      if (replyImagePreview) URL.revokeObjectURL(replyImagePreview);
    },
    [replyImagePreview],
  );

  // Editor ao anexar (#1041, fluxo do LinkedIn): anexar foto no
  // comentário ou na resposta abre o editor com a foto única —
  // o "Avançar" anexa (queimada, se editada; o arquivo original,
  // se não) e o fechar descarta o anexo. Limpar (file null)
  // segue direto, sem editor.
  const [attachEditor, setAttachEditor] = useState<{
    target: 'main' | 'reply';
    file: File;
    url: string;
  } | null>(null);
  const attachImage = (file: File | null) => {
    if (!file) {
      setImageFile(null);
      setImagePreview(null);
      return;
    }
    setAttachEditor({
      target: 'main',
      file,
      url: URL.createObjectURL(file),
    });
  };
  const attachReplyImage = (file: File | null) => {
    if (!file) {
      setReplyImageFile(null);
      setReplyImagePreview(null);
      return;
    }
    setAttachEditor({
      target: 'reply',
      file,
      url: URL.createObjectURL(file),
    });
  };
  const closeAttachEditor = () => {
    if (attachEditor) URL.revokeObjectURL(attachEditor.url);
    setAttachEditor(null);
  };
  const doneAttachEditor = (burned: Map<string, BurnResult>) => {
    if (!attachEditor) return;
    const result = burned.get('anexo');
    const setFile =
      attachEditor.target === 'reply' ? setReplyImageFile : setImageFile;
    const setPreview =
      attachEditor.target === 'reply' ? setReplyImagePreview : setImagePreview;
    if (result) {
      setFile(result.file);
      setPreview(result.dataUrl);
    } else {
      setFile(attachEditor.file);
      setPreview(URL.createObjectURL(attachEditor.file));
    }
    closeAttachEditor();
  };

  // Arrastar/soltar e colar no composer principal (#638): 1 anexo,
  // pelo mesmo caminho do botão de anexar. O hook fica depois do
  // replyMode porque o destino (comentário ou resposta) depende dele.

  // Deep link para uma resposta (#650): o alvo só entra no DOM
  // depois que o fio dele é resolvido e expandido. A resolução roda
  // uma vez por alvo/ordenação; alvo removido desliga o destaque e
  // alvo inexistente só deixa a publicação abrir normalmente.
  const highlightAttemptRef = useRef<string | null>(null);
  const highlightScrolledRef = useRef<string | null>(null);
  const [highlightGone, setHighlightGone] = useState(false);
  // Salto interno (#651): clicar em "Respondendo a @…" destaca e
  // rola até o comentário respondido, pelo mesmo mecanismo do deep
  // link de notificação.
  const [jumpHighlightId, setJumpHighlightId] = useState<string | null>(null);
  const effectiveHighlightId =
    jumpHighlightId ?? (highlightGone ? undefined : highlightCommentId);

  useEffect(() => {
    if (!highlightCommentId || loading) return;
    if (findComment(highlightCommentId)) return;
    const attemptKey = `${sort}:${highlightCommentId}`;
    if (highlightAttemptRef.current === attemptKey) return;
    highlightAttemptRef.current = attemptKey;
    let cancelled = false;
    void resolveThread(highlightCommentId).then((resolution) => {
      if (!cancelled && resolution === 'deleted') setHighlightGone(true);
    });
    return () => {
      cancelled = true;
    };
  }, [
    highlightCommentId,
    loading,
    comments,
    threads,
    sort,
    findComment,
    resolveThread,
  ]);

  // Deep link para uma resposta: quando o fio dela é resolvido, ele
  // abre sozinho para a rolagem/destaque acontecerem (#639).
  useEffect(() => {
    if (!effectiveHighlightId) return;
    for (const [rootId, thread] of Object.entries(threads)) {
      if (
        thread.items?.some((item) => item.publicId === effectiveHighlightId) &&
        !openThreads[rootId]
      ) {
        setOpenThreads((current) => ({ ...current, [rootId]: true }));
      }
    }
  }, [effectiveHighlightId, threads, openThreads]);

  useEffect(() => {
    if (!effectiveHighlightId) return;
    if (highlightScrolledRef.current === effectiveHighlightId) return;
    const timer = window.setTimeout(() => {
      const target = sectionRef.current?.querySelector(
        `[data-comment-id="${effectiveHighlightId}"]`,
      );
      if (!target) return;
      highlightScrolledRef.current = effectiveHighlightId;
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [effectiveHighlightId, comments, threads]);

  const scrollToComment = (id: string) => {
    requestAnimationFrame(() => {
      sectionRef.current
        ?.querySelector(`[data-comment-id="${id}"]`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  const jumpToComment = (targetPublicId: string) => {
    highlightScrolledRef.current = targetPublicId;
    setJumpHighlightId(targetPublicId);
    scrollToComment(targetPublicId);
  };

  const submit = async (content: string, parentId: string | null) => {
    const file = parentId ? replyImageFile : imageFile;
    const preview = parentId ? replyImagePreview : imagePreview;
    // Guarda síncrona: uma segunda ativação no mesmo instante (clique
    // duplo, Enter repetido) não espera o estado da mutation propagar
    // e disparava o POST em dobro — comentário duplicado.
    if ((!content.trim() && !file) || busy || !user || actionInFlight.current)
      return;
    // Sem e-mail confirmado, nem envia (#1068): o aviso aparece na
    // hora, com o texto de comentar, e o rascunho fica onde está.
    if (emailUnconfirmed) {
      setShowEmailNotice(true);
      return;
    }
    actionInFlight.current = true;
    const parent = parentId ? findComment(parentId) : null;
    const tempId = `temp-${Date.now()}`;
    onCountChange?.(1);
    if (parentId) {
      setReplyDraft('');
      setReplyTo(null);
    } else {
      setDraft('');
    }
    scrollToComment(tempId);
    try {
      const created = await create.mutateAsync({
        content: content.trim(),
        parentId,
        parent,
        imageFile: file,
        imagePreview: preview,
        author: user,
        tempId,
      });
      scrollToComment(created.publicId);
      if (parentId) {
        attachReplyImage(null);
        // Resposta recém-enviada abre o fio sozinha (#639).
        const rootId = parent
          ? parent.depth === 0
            ? parent.publicId
            : parent.parentPublicId
          : null;
        if (rootId) {
          setOpenThreads((current) => ({ ...current, [rootId]: true }));
        }
      } else attachImage(null);
    } catch (error) {
      // Falha definitiva (#790): o otimista sai (onError da mutation)
      // e o rascunho volta ao composer — texto, contexto de resposta
      // e o anexo, cujo estado nunca é limpo antes da resposta (só
      // no sucesso), então a prévia reaparece junto. Sem toast: o
      // feedback é a própria tela.
      // Se a recusa foi o e-mail não confirmado (o estado local
      // estava desatualizado), o aviso da escrita aparece (#1068).
      if (isEmailConfirmationError(error)) setShowEmailNotice(true);
      onCountChange?.(-1);
      if (parentId) {
        setReplyTo(parentId);
        setReplyDraft(content);
      } else {
        setDraft(content);
      }
    } finally {
      actionInFlight.current = false;
    }
  };

  const saveEdit = async (comment: PostComment) => {
    if (!editDraft.trim() || busy || actionInFlight.current) return;
    actionInFlight.current = true;
    try {
      await update.mutateAsync({
        id: comment.publicId,
        content: editDraft.trim(),
      });
      setEditing(null);
    } catch {
      // Sem toast (#790): o editor continua aberto com o rascunho.
    } finally {
      actionInFlight.current = false;
    }
  };

  // Apagar pede confirmação no diálogo do produto (#637), como na
  // exclusão de publicação: o DELETE só sai depois do confirmar.
  const requestRemove = (comment: PostComment) => {
    setDeleteError(null);
    setDeleteTarget(comment);
  };

  const confirmRemove = async () => {
    if (!deleteTarget || busy || actionInFlight.current) return;
    actionInFlight.current = true;
    try {
      await removeMutation.mutateAsync(deleteTarget.publicId);
      setDeleteTarget(null);
      onCountChange?.(-1);
    } catch (actionError) {
      setDeleteError(
        getApiErrorMessage(
          actionError,
          'Não foi possível apagar o comentário.',
        ),
      );
    } finally {
      actionInFlight.current = false;
    }
  };

  const cancelRemove = () => {
    setDeleteTarget(null);
    setDeleteError(null);
  };

  const cancelReply = () => {
    setReplyTo(null);
    setReplyDraft('');
    attachReplyImage(null);
  };

  const loadMoreReplies = async (comment: PostComment) => {
    try {
      await loadReplies.mutateAsync(comment);
    } catch {
      // Sem toast (#790): a lista não avança e o controle continua
      // disponível para nova tentativa.
    }
  };

  // Controle único do fio (#639): recolher/reabrir não busca de
  // novo; a primeira abertura carrega a primeira página.
  const toggleThread = async (comment: PostComment) => {
    const id = comment.publicId;
    if (openThreads[id]) {
      setOpenThreads((current) => ({ ...current, [id]: false }));
      return;
    }
    if (!threads[id]?.loaded) {
      try {
        await loadReplies.mutateAsync(comment);
      } catch {
        // Sem toast (#790): o fio não abre; clicar de novo tenta
        // outra vez.
        return;
      }
    }
    setOpenThreads((current) => ({ ...current, [id]: true }));
  };

  // Reação é síncrona pela fila (#788): sem await, sem toast — a
  // reversão de erro definitivo é silenciosa e a própria fila faz.
  const toggleCommentReaction = (comment: PostComment, emoji: string) => {
    if (!user) {
      navigate('/signin');
      return;
    }
    toggleReaction(comment, emoji);
  };

  const loadMore = async () => {
    if (!nextCursor) return;
    try {
      await loadMoreMutation.mutateAsync();
    } catch {
      // Sem toast (#790): a lista não avança e o botão continua lá.
    }
  };

  // No post aberto no celular, responder não abre um segundo campo
  // dentro do comentário: o composer principal ancorado vira o
  // campo da resposta, com a faixa "Respondendo a @autor" sobre ele
  // (#693). No feed — e no desktop em qualquer contexto — a resposta
  // abre no próprio comentário (#730).
  const replyTarget = replyTo ? findComment(replyTo) : null;
  const stickyReplyMode = Boolean(stickyComposer) && isMobile;
  const replyMode = stickyReplyMode && replyTarget !== null;
  // Respondendo no post aberto, o menu inferior fica escondido até
  // a resposta sair ou ser cancelada (#1156, decisão de 2026-12-31):
  // ele não volta por cima do campo de resposta no meio da digitação.
  useScrollChromeHold(replyMode);
  const activeFile = replyMode ? replyImageFile : imageFile;
  const activePreview = replyMode ? replyImagePreview : imagePreview;

  useWindowFileDropGuard();
  // Um anexo por vez: o primeiro arquivo da inserção, no destino
  // do modo atual (resposta ancorada ou comentário novo). Vale
  // para o arrastar/soltar/colar do contêiner (#638) e para o
  // arquivo entregue no próprio campo de texto (#968).
  const attachFirstFile = (files: File[]) => {
    const file = files[0] ?? null;
    if (!file) return;
    if (replyMode) attachReplyImage(file);
    else attachImage(file);
  };
  const commentDrop = useFileDrop(attachFirstFile);

  const composer = user ? (
    <Styled.ComposerBar
      ref={composerBarRef}
      onSubmit={(event) => {
        event.preventDefault();
        void submit(replyMode ? replyDraft : draft, replyMode ? replyTo : null);
      }}
      {...commentDrop.handlers}
    >
      {commentDrop.dragging && <DropOverlay />}
      {replyMode && replyTarget && (
        <Styled.ReplyBanner>
          <Styled.ReplyContext>
            Respondendo a{' '}
            <ProfileLink username={replyTarget.author?.username}>
              @{replyTarget.author?.username}
            </ProfileLink>
          </Styled.ReplyContext>
          <Styled.ReplyCancelButton
            type="button"
            aria-label="Cancelar resposta"
            title="Cancelar resposta"
            onClick={cancelReply}
          >
            <IoClose aria-hidden="true" size={18} />
          </Styled.ReplyCancelButton>
        </Styled.ReplyBanner>
      )}
      {activeFile && activePreview && (
        <AttachmentPreviewBlock
          file={activeFile}
          preview={activePreview}
          onRemove={() =>
            replyMode ? attachReplyImage(null) : attachImage(null)
          }
        />
      )}
      <Styled.ComposerRow>
        <AttachmentButton
          label={
            replyMode
              ? 'Anexar imagem ou GIF à resposta'
              : 'Anexar imagem ou GIF ao comentário'
          }
          onAttach={replyMode ? attachReplyImage : attachImage}
        />
        <MentionTextarea
          key={replyMode ? 'reply' : 'new'}
          bare
          suggestionsAnchorRef={composerBarRef}
          autoFocus={replyMode}
          aria-label={replyMode ? 'Nova resposta' : 'Novo comentário'}
          placeholder={
            replyMode
              ? 'Escreva uma resposta... Use @ para mencionar'
              : 'Escreva um comentário... Use @ para mencionar'
          }
          value={replyMode ? replyDraft : draft}
          maxLength={2000}
          providers={{ categories: [] }}
          onValueChange={replyMode ? setReplyDraft : setDraft}
          onPasteFiles={attachFirstFile}
        />
        <Styled.SendButton
          type="submit"
          aria-label={replyMode ? 'Responder' : 'Comentar'}
          title={replyMode ? 'Responder' : 'Comentar'}
          aria-busy={create.isPending}
          disabled={
            busy ||
            (replyMode
              ? !replyDraft.trim() && !replyImageFile
              : !draft.trim() && !imageFile)
          }
        >
          {create.isPending ? (
            <Styled.Spinner aria-hidden="true" size={18} />
          ) : (
            <IoSend aria-hidden="true" size={18} />
          )}
        </Styled.SendButton>
      </Styled.ComposerRow>
      {showEmailNotice && (
        <Styled.EmailNoticeWrap>
          <EmailNoticeBox
            message={EMAIL_CONFIRMATION_MESSAGES.comment}
            onDismiss={() => setShowEmailNotice(false)}
          />
        </Styled.EmailNoticeWrap>
      )}
    </Styled.ComposerBar>
  ) : null;

  const dialogs = (
    <>
      {reportCommentId !== null && (
        <ReportDialog
          targetType="COMMENT"
          targetPublicId={reportCommentId}
          onClose={() => setReportCommentId(null)}
        />
      )}
      {deleteTarget !== null && (
        <ConfirmAction
          isOpen={deleteTarget !== null}
          toggle={cancelRemove}
          actionTitle="Você está prestes a deletar esse comentário"
          confirmAction={confirmRemove}
          errors={deleteError}
          tone="danger"
        />
      )}
    </>
  );

  const sortActions = (
    <Styled.Actions
      role="group"
      aria-label="Ordenar comentários"
      $column={columnLayout}
    >
      <Styled.Ghost
        type="button"
        aria-pressed={sort === 'recent'}
        onClick={() => setSort('recent')}
      >
        Mais recentes
      </Styled.Ghost>
      <Styled.Ghost
        type="button"
        aria-pressed={sort === 'relevant'}
        onClick={() => setSort('relevant')}
      >
        Mais relevantes
      </Styled.Ghost>
    </Styled.Actions>
  );

  const listItems = (
    <>
      {!user && (
        <Styled.Message>
          <Link to="/signin">Entre</Link> para comentar.
        </Styled.Message>
      )}
      {loading && <CommentSkeleton count={3} />}
      {error && <Styled.Message role="alert">{error}</Styled.Message>}
      {!loading && !error && comments.length === 0 && (
        <Styled.Message>
          Nenhum comentário ainda. Seja o primeiro!
        </Styled.Message>
      )}
      {comments.map((comment) => (
        <CommentItem
          key={comment.publicId}
          comment={comment}
          thread={threads[comment.publicId]}
          currentUserPublicId={user?.publicId}
          hasUser={Boolean(user)}
          highlightCommentId={effectiveHighlightId}
          editingId={editing}
          editDraft={editDraft}
          replyToId={replyTo}
          replyDraft={replyDraft}
          busy={busy}
          savingEdit={update.isPending}
          sendingReply={create.isPending}
          replyImageFile={replyImageFile}
          replyImagePreview={replyImagePreview}
          inlineReply={!stickyReplyMode}
          onAttachReplyImage={attachReplyImage}
          onToggleReaction={(target, type) =>
            toggleCommentReaction(target, type)
          }
          onToggleReply={(target) => {
            // Controle único "Responder (N)" (#730): abrir a
            // resposta também expande o fio; clicar de novo com a
            // resposta aberta só cancela a resposta.
            const opening = replyTo !== target.publicId;
            setReplyTo(opening ? target.publicId : null);
            setReplyDraft('');
            if (
              opening &&
              target.depth === 0 &&
              target.replyCount > 0 &&
              !openThreads[target.publicId]
            ) {
              void toggleThread(target);
            }
          }}
          onReport={(target) => setReportCommentId(target.publicId)}
          onStartEdit={(target) => {
            setEditing(target.publicId);
            setEditDraft(target.content ?? '');
          }}
          onRemove={requestRemove}
          onSaveEdit={(target) => void saveEdit(target)}
          onEditDraftChange={setEditDraft}
          onReplyDraftChange={setReplyDraft}
          onSubmitReply={(target) => void submit(replyDraft, target.publicId)}
          onLoadMoreReplies={(target) => void loadMoreReplies(target)}
          threadOpen={Boolean(openThreads[comment.publicId])}
          onToggleThread={(target) => void toggleThread(target)}
          onJumpToComment={jumpToComment}
        />
      ))}
      {nextCursor && (
        <Styled.Ghost type="button" onClick={() => void loadMore()}>
          Ver mais comentários
        </Styled.Ghost>
      )}
    </>
  );

  const attachEditorNode = attachEditor && (
    <AttachEditor
      photos={[
        {
          key: 'anexo',
          url: attachEditor.url,
          isGif: attachEditor.file.type === 'image/gif',
          isPng: attachEditor.file.type === 'image/png',
        },
      ]}
      initialIndex={0}
      onDone={doneAttachEditor}
      onClose={closeAttachEditor}
    />
  );

  // Coluna do post aberto no PC (#1109): a seção não rola; só a
  // lista de comentários rola (CommentsScroll, com a barra fina) e
  // o composer fica ancorado no rodapé da coluna.
  if (columnLayout) {
    return (
      <Styled.ColumnRoot>
        <Styled.Section aria-label="Comentários" ref={sectionRef} $column>
          {dialogs}
          {sortActions}
          <Styled.CommentsScroll>{listItems}</Styled.CommentsScroll>
        </Styled.Section>
        {composer && <Styled.ColumnComposer>{composer}</Styled.ColumnComposer>}
        {attachEditorNode}
      </Styled.ColumnRoot>
    );
  }

  return (
    <Styled.Section aria-label="Comentários" ref={sectionRef}>
      {dialogs}
      {sortActions}
      {!stickyComposer && composer}
      {listItems}
      {stickyComposer && composer && (
        <Styled.StickyComposer>{composer}</Styled.StickyComposer>
      )}
      {attachEditorNode}
    </Styled.Section>
  );
};
