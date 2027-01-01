import { useRef } from 'react';
import { FiEdit2, FiFlag, FiTrash2 } from 'react-icons/fi';
import { IoSend } from 'react-icons/io5';

import { useAvatarResolver } from '../../../../shared/ui/useAvatarResolver';
import { imageSrcSet } from '../../../../shared/lib/image-variants';
import { timeDifference } from '../../../../shared/lib/time-difference';
import { ProfileLink } from '../../../../shared/ui/ProfileLink';
import { MentionTextarea } from '../../../../shared/mentions';
import { LinkifiedText } from '../../../../shared/mentions/LinkifiedText';
import type { CommentThread, PostComment } from '../../types';
import { ReactionButton } from '../ReactionButton';
import { AttachmentButton, AttachmentPreviewBlock } from './AttachmentControl';
import { DropOverlay } from '../../../../shared/ui/FileDrop';
import { useFileDrop } from '../../../../shared/ui/FileDrop/useFileDrop';
import * as Styled from './styles';

export type CommentItemProps = {
  comment: PostComment;
  thread?: CommentThread;
  currentUserPublicId?: string;
  hasUser: boolean;
  highlightCommentId?: string;
  editingId: string | null;
  editDraft: string;
  replyToId: string | null;
  replyDraft: string;
  busy: boolean;
  /** Edição salvando: o botão Salvar mostra o envio em andamento. */
  savingEdit?: boolean;
  /** Resposta enviando: o botão Responder mostra o envio em andamento. */
  sendingReply?: boolean;
  replyImageFile: File | null;
  replyImagePreview: string | null;
  /** A resposta abre no próprio comentário. Só no post aberto no
      celular ela usa o composer principal ancorado, e esta prop vem
      desligada (#693, #730). */
  inlineReply: boolean;
  /** Fio aberto (respostas visíveis) — #639. */
  threadOpen?: boolean;
  onToggleThread: (comment: PostComment) => void;
  /** Clique na linha "Respondendo a @…" (#651): rola e destaca o respondido. */
  onJumpToComment: (targetPublicId: string) => void;
  onAttachReplyImage: (file: File | null) => void;
  onToggleReaction: (comment: PostComment, emoji: string) => void;
  onToggleReply: (comment: PostComment) => void;
  onReport: (comment: PostComment) => void;
  onStartEdit: (comment: PostComment) => void;
  onRemove: (comment: PostComment) => void;
  onSaveEdit: (comment: PostComment) => void;
  onEditDraftChange: (value: string) => void;
  onReplyDraftChange: (value: string) => void;
  onSubmitReply: (comment: PostComment) => void;
  onLoadMoreReplies: (comment: PostComment) => void;
};

type CommentBodyProps = Omit<
  CommentItemProps,
  'comment' | 'thread' | 'onLoadMoreReplies'
> & { comment: PostComment };

/**
 * A resposta abre com a menção ao autor respondido (#607): ela vem
 * da projeção (`replyTo`), e o prefixo automático que o back grava
 * no conteúdo sai do texto para não duplicar. Responder ao próprio
 * comentário não gera menção, mesma regra do back.
 */
function splitReplyMention(comment: PostComment): {
  mention: string | null;
  text: string | null;
} {
  const text = comment.content;
  const replyTo = comment.replyTo;
  const ownUsername = comment.author?.username;
  if (
    !replyTo ||
    comment.deleted ||
    (ownUsername &&
      replyTo.username.toLowerCase() === ownUsername.toLowerCase())
  ) {
    return { mention: null, text };
  }
  const prefix = `@${replyTo.username}`;
  const hasPrefix =
    text !== null &&
    text.toLowerCase().startsWith(prefix.toLowerCase()) &&
    (text.length === prefix.length || text[prefix.length] === ' ');
  const rest = hasPrefix ? text.slice(prefix.length).trimStart() : text;
  return { mention: replyTo.username, text: rest || null };
}

function CommentAvatar({
  comment,
  small = false,
}: {
  comment: PostComment;
  small?: boolean;
}) {
  // Comentário removido é placeholder neutro: nunca a foto de quem
  // escreveu (#634), mesmo se um payload antigo trouxer o autor.
  const avatarUrl = useAvatarResolver();
  const avatar = (
    <Styled.Avatar
      $small={small}
      src={avatarUrl(comment.deleted ? null : comment.author)}
      alt=""
    />
  );
  if (comment.deleted) return avatar;
  return (
    <ProfileLink
      username={comment.author?.username}
      ariaLabel={
        comment.author ? `Ver perfil de ${comment.author.fullName}` : undefined
      }
    >
      {avatar}
    </ProfileLink>
  );
}

/** Bolha, ações e composers de um comentário (raiz ou resposta). */
const CommentBody = (props: CommentBodyProps) => {
  const { comment } = props;
  // Arrastar/soltar e colar na resposta inline (#638); o campo
  // da resposta entrega o arquivo da própria inserção pelo mesmo
  // caminho (#968).
  const attachReplyFile = (files: File[]) => {
    const file = files[0] ?? null;
    if (file) props.onAttachReplyImage(file);
  };
  const replyDrop = useFileDrop(attachReplyFile);
  // Caixas inteiras dos composers de edição e de resposta: são elas
  // que ancoram as listas de @ (#1215).
  const editBarRef = useRef<HTMLFormElement | null>(null);
  const replyBarRef = useRef<HTMLFormElement | null>(null);
  const mine =
    props.currentUserPublicId !== undefined &&
    props.currentUserPublicId === comment.author?.publicId;
  const replying = props.replyToId === comment.publicId;
  const { mention, text } = splitReplyMention(comment);
  return (
    <>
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
        {mention && !comment.deleted && (
          <Styled.ReplyContextLine
            type="button"
            aria-label={`Ir para o comentário de @${mention}`}
            onClick={() => {
              if (comment.parentPublicId) {
                props.onJumpToComment(comment.parentPublicId);
              }
            }}
          >
            Respondendo a <span>@{mention}</span>
          </Styled.ReplyContextLine>
        )}
        {(mention || text) && (
          <Styled.Body>
            {comment.deleted ? (
              'Este comentário foi removido.'
            ) : (
              <>{text && <LinkifiedText value={text} />}</>
            )}
          </Styled.Body>
        )}
        {comment.hidden && (
          <Styled.HiddenNotice role="status">
            Este comentário foi ocultado pela moderação e só você o vê. Se achar
            que foi engano, responda ao e-mail de aviso para contestar.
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
            myReaction={comment.myReaction}
            reactionCount={comment.reactionCount}
            reactionSummary={comment.reactionSummary}
            ariaLabel="Reagir ao comentário"
            onToggle={(emoji) => props.onToggleReaction(comment, emoji)}
          />
          {props.hasUser && (
            <Styled.ReplyButton
              type="button"
              $active={replying}
              aria-expanded={replying}
              onClick={() => props.onToggleReply(comment)}
            >
              Responder
              {comment.replyCount > 0 ? ` (${comment.replyCount})` : ''}
            </Styled.ReplyButton>
          )}
          {props.hasUser && !mine && (
            <Styled.IconAction
              type="button"
              aria-label="Denunciar comentário"
              title="Denunciar comentário"
              onClick={() => props.onReport(comment)}
            >
              <FiFlag aria-hidden="true" size={16} />
            </Styled.IconAction>
          )}
          {mine && (
            <>
              <Styled.IconAction
                type="button"
                aria-label="Editar comentário"
                title="Editar comentário"
                onClick={() => props.onStartEdit(comment)}
              >
                <FiEdit2 aria-hidden="true" size={16} />
              </Styled.IconAction>
              <Styled.IconAction
                type="button"
                $danger
                aria-label="Apagar comentário"
                title="Apagar comentário"
                onClick={() => props.onRemove(comment)}
              >
                <FiTrash2 aria-hidden="true" size={16} />
              </Styled.IconAction>
            </>
          )}
        </Styled.Actions>
      )}
      {props.editingId === comment.publicId && (
        <Styled.ComposerBar
          ref={editBarRef}
          onSubmit={(event) => {
            event.preventDefault();
            props.onSaveEdit(comment);
          }}
        >
          <Styled.ComposerRow>
            <MentionTextarea
              bare
              suggestionsAnchorRef={editBarRef}
              aria-label="Editar comentário"
              value={props.editDraft}
              maxLength={2000}
              providers={{ categories: [] }}
              onValueChange={props.onEditDraftChange}
            />
            <Styled.SendButton
              type="submit"
              aria-label="Salvar"
              title="Salvar"
              aria-busy={props.savingEdit}
              disabled={props.busy || !props.editDraft.trim()}
            >
              {props.savingEdit ? (
                <Styled.Spinner aria-hidden="true" size={18} />
              ) : (
                <IoSend aria-hidden="true" size={18} />
              )}
            </Styled.SendButton>
          </Styled.ComposerRow>
        </Styled.ComposerBar>
      )}
      {replying && props.inlineReply && (
        <Styled.ComposerBar
          ref={replyBarRef}
          onSubmit={(event) => {
            event.preventDefault();
            props.onSubmitReply(comment);
          }}
          {...replyDrop.handlers}
        >
          {replyDrop.dragging && <DropOverlay />}
          <Styled.ReplyContext>
            Respondendo a{' '}
            <ProfileLink username={comment.author?.username}>
              @{comment.author?.username}
            </ProfileLink>
          </Styled.ReplyContext>
          {props.replyImageFile && props.replyImagePreview && (
            <AttachmentPreviewBlock
              file={props.replyImageFile}
              preview={props.replyImagePreview}
              onRemove={() => props.onAttachReplyImage(null)}
            />
          )}
          <Styled.ComposerRow>
            <AttachmentButton
              label="Anexar imagem ou GIF à resposta"
              onAttach={props.onAttachReplyImage}
            />
            <MentionTextarea
              bare
              suggestionsAnchorRef={replyBarRef}
              aria-label="Responder comentário"
              placeholder="Escreva uma resposta... Use @ para mencionar"
              value={props.replyDraft}
              maxLength={2000}
              providers={{ categories: [] }}
              onValueChange={props.onReplyDraftChange}
              onPasteFiles={attachReplyFile}
            />
            <Styled.SendButton
              type="submit"
              aria-label="Responder"
              title="Responder"
              aria-busy={props.sendingReply}
              disabled={
                props.busy ||
                (!props.replyDraft.trim() && !props.replyImageFile)
              }
            >
              {props.sendingReply ? (
                <Styled.Spinner aria-hidden="true" size={18} />
              ) : (
                <IoSend aria-hidden="true" size={18} />
              )}
            </Styled.SendButton>
          </Styled.ComposerRow>
        </Styled.ComposerBar>
      )}
    </>
  );
};

/**
 * Um comentário raiz e o bloco plano das respostas dele (#607):
 * dois níveis no máximo, respostas cronológicas num nível só,
 * acompanhadas pela linha vertical do fio.
 */
export const CommentItem = (props: CommentItemProps) => {
  const { comment, thread } = props;
  const replies = thread?.items ?? [];
  return (
    <Styled.CommentItem
      data-comment-id={comment.publicId}
      $highlight={comment.publicId === props.highlightCommentId}
    >
      <Styled.AvatarColumn>
        <CommentAvatar comment={comment} />
        {comment.replyCount > 0 && <Styled.ThreadLine aria-hidden="true" />}
      </Styled.AvatarColumn>
      <Styled.CommentMain>
        <CommentBody {...props} comment={comment} />
        {comment.deleted && comment.replyCount > 0 && (
          <Styled.ThreadToggle
            type="button"
            aria-expanded={Boolean(props.threadOpen)}
            aria-label={
              props.threadOpen ? 'Ocultar respostas' : 'Ver respostas'
            }
            onClick={() => props.onToggleThread(comment)}
          >
            {props.threadOpen
              ? 'Ocultar respostas'
              : `Respostas (${comment.replyCount})`}
          </Styled.ThreadToggle>
        )}
        {props.threadOpen && replies.length > 0 && (
          <Styled.Replies>
            {replies.map((reply) => (
              <Styled.ReplyItem
                key={reply.publicId}
                data-comment-id={reply.publicId}
                $highlight={reply.publicId === props.highlightCommentId}
              >
                <CommentAvatar comment={reply} small />
                <Styled.CommentMain>
                  <CommentBody {...props} comment={reply} />
                </Styled.CommentMain>
              </Styled.ReplyItem>
            ))}
            {comment.replyCount > replies.length && (
              <Styled.Ghost
                type="button"
                onClick={() => props.onLoadMoreReplies(comment)}
              >
                Ver mais respostas
              </Styled.Ghost>
            )}
          </Styled.Replies>
        )}
      </Styled.CommentMain>
    </Styled.CommentItem>
  );
};
