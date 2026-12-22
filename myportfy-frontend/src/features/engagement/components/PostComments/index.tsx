import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BsCardImage } from 'react-icons/bs';
import { IoClose } from 'react-icons/io5';

import { useAuth } from '../../../auth';
import { useToast } from '../../../../shared/ui/toast';
import { useComments, type CommentSort } from '../../hooks/useComments';
import type { PostComment, ReactionType } from '../../types';
import { getApiErrorMessage } from '../../../../shared/api/api-error';
import { resolveAvatarUrl } from '../../../../shared/lib/avatar';
import { imageSrcSet } from '../../../../shared/lib/image-variants';
import { ReactionButton } from '../ReactionButton';
import { timeDifference } from '../../../../shared/lib/time-difference';
import { ProfileLink } from '../../../../shared/ui/ProfileLink';
import { MentionTextarea } from '../../../../shared/mentions';
import { LinkifiedText } from '../../../../shared/mentions/LinkifiedText';
import { ReportDialog } from '../../../moderation';
import * as Styled from './styles';

type Props = {
  postId: number;
  highlightCommentId?: number;
  onCountChange?: (delta: number) => void;
};

export const PostComments = ({
  postId,
  onCountChange,
  highlightCommentId,
}: Props) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [editing, setEditing] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [sort, setSort] = useState<CommentSort>('recent');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [replyImageFile, setReplyImageFile] = useState<File | null>(null);
  const [replyImagePreview, setReplyImagePreview] = useState<string | null>(
    null,
  );
  const [expandedThreads, setExpandedThreads] = useState<Set<number>>(
    new Set(),
  );
  const [reportCommentId, setReportCommentId] = useState<number | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);

  const {
    query,
    create,
    update,
    remove: removeMutation,
    toggleReaction,
    loadMore: loadMoreMutation,
    loadReplies,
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

  const attachImage = (file: File | null) => {
    setImageFile(file);
    setImagePreview(file ? URL.createObjectURL(file) : null);
  };
  const attachReplyImage = (file: File | null) => {
    setReplyImageFile(file);
    setReplyImagePreview(file ? URL.createObjectURL(file) : null);
  };

  /** Mesmo controle de anexo do comentário principal, na resposta. */
  const attachmentControl = (
    label: string,
    file: File | null,
    preview: string | null,
    attach: (file: File | null) => void,
  ) => (
    <>
      <Styled.FileLabel>
        <BsCardImage aria-hidden="true" size={22} />
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          aria-label={label}
          onClick={(event) => {
            event.currentTarget.value = '';
          }}
          onChange={(event) => attach(event.target.files?.[0] ?? null)}
        />
      </Styled.FileLabel>
      {file && preview && (
        <Styled.AttachmentPreview>
          <img src={preview} alt="Pré-visualização do anexo" />
          <Styled.RemoveAttachment
            type="button"
            aria-label="Remover imagem anexada"
            title="Remover imagem"
            onClick={() => attach(null)}
          >
            <IoClose aria-hidden="true" size={18} />
          </Styled.RemoveAttachment>
          <span>{file.name}</span>
        </Styled.AttachmentPreview>
      )}
    </>
  );

  const fail = (actionError: unknown, fallback: string) => {
    const apiMessage = getApiErrorMessage(actionError, fallback);
    // Erros locais de validação (ex.: GIF grande demais) já trazem
    // mensagem pronta; erros de API usam a mensagem validada.
    const localMessage =
      actionError instanceof Error ? actionError.message : '';
    showToast(
      apiMessage !== fallback ? apiMessage : localMessage || fallback,
      false,
    );
  };

  useEffect(() => {
    if (!highlightCommentId || comments.length === 0) return;
    const timer = window.setTimeout(() => {
      sectionRef.current
        ?.querySelector(`[data-comment-id="${highlightCommentId}"]`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 150);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlightCommentId, comments.length]);

  const scrollToComment = (id: number) => {
    requestAnimationFrame(() => {
      sectionRef.current
        ?.querySelector(`[data-comment-id="${id}"]`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  const submit = async (content: string, parentId: number | null) => {
    const file = parentId ? replyImageFile : imageFile;
    const preview = parentId ? replyImagePreview : imagePreview;
    if ((!content.trim() && !file) || busy || !user) return;
    const parent = parentId
      ? (comments
          .flatMap(function find(item: PostComment): PostComment[] {
            return [item, ...item.replies.flatMap(find)];
          })
          .find((item) => item.id === parentId) ?? null)
      : null;
    const tempId = -Date.now();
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
      scrollToComment(created.id);
      if (parentId) attachReplyImage(null);
      else attachImage(null);
    } catch (actionError) {
      onCountChange?.(-1);
      if (parentId) {
        setReplyTo(parentId);
        setReplyDraft(content);
      } else {
        setDraft(content);
      }
      fail(actionError, 'Não foi possível comentar.');
    }
  };

  const saveEdit = async (comment: PostComment) => {
    if (!editDraft.trim() || busy) return;
    try {
      await update.mutateAsync({ id: comment.id, content: editDraft.trim() });
      setEditing(null);
    } catch (actionError) {
      fail(actionError, 'Não foi possível editar o comentário.');
    }
  };

  const remove = async (comment: PostComment) => {
    if (busy) return;
    try {
      await removeMutation.mutateAsync(comment.id);
      onCountChange?.(-1);
    } catch (actionError) {
      fail(actionError, 'Não foi possível apagar o comentário.');
    }
  };

  const loadMoreReplies = async (comment: PostComment) => {
    try {
      await loadReplies.mutateAsync(comment);
    } catch (actionError) {
      fail(actionError, 'Não foi possível carregar as respostas.');
    }
  };

  const toggleCommentReaction = async (
    comment: PostComment,
    type: ReactionType,
  ) => {
    if (!user) {
      navigate('/signin');
      return;
    }
    try {
      await toggleReaction.mutateAsync({ comment, type });
    } catch (actionError) {
      fail(actionError, 'Não foi possível registrar a reação.');
    }
  };

  const loadMore = async () => {
    if (!nextCursor) return;
    try {
      await loadMoreMutation.mutateAsync();
    } catch (actionError) {
      fail(actionError, 'Não foi possível carregar mais comentários.');
    }
  };

  const MAX_VISUAL_DEPTH = 3;

  const renderComment = (comment: PostComment, visualDepth = 0) => {
    const mine = user?.id !== undefined && user.id === comment.author?.id;
    const isReply = visualDepth > 0;
    const threadCollapsed =
      visualDepth >= MAX_VISUAL_DEPTH &&
      comment.replies.length > 0 &&
      !expandedThreads.has(comment.id);
    return (
      <Styled.CommentItem
        key={comment.id}
        data-comment-id={comment.id}
        $highlight={comment.id === highlightCommentId}
      >
        <Styled.AvatarColumn>
          {comment.deleted ? (
            <Styled.Avatar
              $small={isReply}
              src={resolveAvatarUrl(comment.author)}
              alt=""
            />
          ) : (
            <ProfileLink
              username={comment.author?.username}
              ariaLabel={
                comment.author
                  ? `Ver perfil de ${comment.author.fullName}`
                  : undefined
              }
            >
              <Styled.Avatar
                $small={isReply}
                src={resolveAvatarUrl(comment.author)}
                alt=""
              />
            </ProfileLink>
          )}
          {comment.replies.length > 0 && !threadCollapsed && (
            <Styled.ThreadLine aria-hidden="true" />
          )}
        </Styled.AvatarColumn>
        <Styled.CommentMain>
          <Styled.Bubble>
            <Styled.Author>
              {comment.deleted ? (
                'Comentário removido'
              ) : (
                <ProfileLink username={comment.author?.username}>
                  {comment.author?.fullName}
                </ProfileLink>
              )}{' '}
              {!comment.deleted && (
                <span>
                  <ProfileLink username={comment.author?.username}>
                    @{comment.author?.username}
                  </ProfileLink>
                </span>
              )}
              {' • '}
              <time
                dateTime={comment.createdAt}
                title={new Intl.DateTimeFormat('pt-BR', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                }).format(new Date(comment.createdAt))}
              >
                {timeDifference(comment.createdAt)}
              </time>
              {comment.editedAt && !comment.deleted && <span> • editado</span>}
            </Styled.Author>
            {comment.content && (
              <Styled.Body>
                {comment.deleted ? (
                  'Este comentário foi removido.'
                ) : (
                  <LinkifiedText value={comment.content} />
                )}
              </Styled.Body>
            )}
            {comment.hidden && (
              <Styled.HiddenNotice role="status">
                Este comentário foi ocultado pela moderação e só você o vê. Se
                achar que foi engano, responda ao e-mail de aviso para
                contestar.
              </Styled.HiddenNotice>
            )}
            {!comment.deleted && comment.imageUrl && (
              <Styled.CommentImage
                src={comment.imageUrl}
                srcSet={imageSrcSet(comment.imageUrl, [360, 720])}
                sizes="(max-width: 768px) 80vw, 360px"
                loading="lazy"
                decoding="async"
                alt="Imagem do comentário"
              />
            )}
          </Styled.Bubble>
          {!comment.deleted && (
            <Styled.Actions>
              <ReactionButton
                compact
                showCount
                myReaction={comment.myReactionType}
                reactionCount={comment.reactionCount}
                reactionTypes={comment.reactionTypes}
                ariaLabel="Reagir ao comentário"
                onToggle={(type) => void toggleCommentReaction(comment, type)}
              />
              {user && (
                <Styled.Ghost
                  type="button"
                  onClick={() => {
                    setReplyTo(replyTo === comment.id ? null : comment.id);
                    setReplyDraft('');
                  }}
                >
                  Responder
                </Styled.Ghost>
              )}
              {user && !mine && (
                <Styled.Ghost
                  type="button"
                  aria-label="Denunciar comentário"
                  onClick={() => setReportCommentId(comment.id)}
                >
                  Denunciar
                </Styled.Ghost>
              )}
              {mine && (
                <>
                  <Styled.Ghost
                    type="button"
                    onClick={() => {
                      setEditing(comment.id);
                      setEditDraft(comment.content ?? '');
                    }}
                  >
                    Editar
                  </Styled.Ghost>
                  <Styled.Ghost
                    type="button"
                    onClick={() => void remove(comment)}
                  >
                    Apagar
                  </Styled.Ghost>
                </>
              )}
            </Styled.Actions>
          )}
          {editing === comment.id && (
            <Styled.Form
              onSubmit={(event) => {
                event.preventDefault();
                void saveEdit(comment);
              }}
            >
              <MentionTextarea
                aria-label="Editar comentário"
                value={editDraft}
                maxLength={2000}
                providers={{ categories: [] }}
                onValueChange={setEditDraft}
              />
              <Styled.Primary
                type="submit"
                disabled={busy || !editDraft.trim()}
              >
                Salvar
              </Styled.Primary>
            </Styled.Form>
          )}
          {replyTo === comment.id && (
            <Styled.Form
              onSubmit={(event) => {
                event.preventDefault();
                void submit(replyDraft, comment.id);
              }}
            >
              <MentionTextarea
                aria-label="Responder comentário"
                placeholder="Escreva uma resposta... Use @ para mencionar"
                value={replyDraft}
                maxLength={2000}
                providers={{ categories: [] }}
                onValueChange={setReplyDraft}
              />
              {attachmentControl(
                'Anexar imagem ou GIF à resposta',
                replyImageFile,
                replyImagePreview,
                attachReplyImage,
              )}
              <Styled.Primary
                type="submit"
                disabled={busy || (!replyDraft.trim() && !replyImageFile)}
              >
                Responder
              </Styled.Primary>
            </Styled.Form>
          )}
          {comment.replyCount > comment.replies.length && (
            <Styled.Ghost
              type="button"
              onClick={() => void loadMoreReplies(comment)}
            >
              Ver mais respostas ({comment.replyCount})
            </Styled.Ghost>
          )}
          {threadCollapsed ? (
            <Styled.Ghost
              type="button"
              onClick={() =>
                setExpandedThreads((current) =>
                  new Set(current).add(comment.id),
                )
              }
            >
              Continuar thread ({comment.replies.length}{' '}
              {comment.replies.length === 1 ? 'resposta' : 'respostas'})
            </Styled.Ghost>
          ) : (
            comment.replies.length > 0 && (
              <Styled.Replies>
                {comment.replies.map((reply) =>
                  renderComment(reply, visualDepth + 1),
                )}
              </Styled.Replies>
            )
          )}
        </Styled.CommentMain>
      </Styled.CommentItem>
    );
  };

  return (
    <Styled.Section aria-label="Comentários" ref={sectionRef}>
      {reportCommentId !== null && (
        <ReportDialog
          targetType="COMMENT"
          targetId={reportCommentId}
          onClose={() => setReportCommentId(null)}
        />
      )}
      <Styled.Actions role="group" aria-label="Ordenar comentários">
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
      {user ? (
        <Styled.Form
          onSubmit={(event) => {
            event.preventDefault();
            void submit(draft, null);
          }}
        >
          <MentionTextarea
            aria-label="Novo comentário"
            placeholder="Escreva um comentário... Use @ para mencionar"
            value={draft}
            maxLength={2000}
            providers={{ categories: [] }}
            onValueChange={setDraft}
          />
          {attachmentControl(
            'Anexar imagem ou GIF ao comentário',
            imageFile,
            imagePreview,
            attachImage,
          )}
          <Styled.Primary
            type="submit"
            disabled={busy || (!draft.trim() && !imageFile)}
          >
            Comentar
          </Styled.Primary>
        </Styled.Form>
      ) : (
        <Styled.Message>
          <Link to="/signin">Entre</Link> para comentar.
        </Styled.Message>
      )}
      {loading && <Styled.Message>Carregando comentários...</Styled.Message>}
      {error && <Styled.Message role="alert">{error}</Styled.Message>}
      {!loading && !error && comments.length === 0 && (
        <Styled.Message>
          Nenhum comentário ainda. Seja o primeiro!
        </Styled.Message>
      )}
      {comments.map((comment) => renderComment(comment))}
      {nextCursor && (
        <Styled.Ghost type="button" onClick={() => void loadMore()}>
          Ver mais comentários
        </Styled.Ghost>
      )}
    </Styled.Section>
  );
};
