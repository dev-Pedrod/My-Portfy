import { IoSend } from 'react-icons/io5';

import { resolveAvatarUrl } from '../../../../shared/lib/avatar';
import { imageSrcSet } from '../../../../shared/lib/image-variants';
import { timeDifference } from '../../../../shared/lib/time-difference';
import { ProfileLink } from '../../../../shared/ui/ProfileLink';
import { MentionTextarea } from '../../../../shared/mentions';
import { LinkifiedText } from '../../../../shared/mentions/LinkifiedText';
import type { PostComment, ReactionType } from '../../types';
import { ReactionButton } from '../ReactionButton';
import { AttachmentButton, AttachmentPreviewBlock } from './AttachmentControl';
import * as Styled from './styles';

export const MAX_VISUAL_DEPTH = 3;

export type CommentItemProps = {
  comment: PostComment;
  visualDepth?: number;
  currentUserPublicId?: string;
  hasUser: boolean;
  highlightCommentId?: string;
  expandedThreads: Set<string>;
  editingId: string | null;
  editDraft: string;
  replyToId: string | null;
  replyDraft: string;
  busy: boolean;
  replyImageFile: File | null;
  replyImagePreview: string | null;
  onAttachReplyImage: (file: File | null) => void;
  onToggleReaction: (comment: PostComment, type: ReactionType) => void;
  onToggleReply: (comment: PostComment) => void;
  onReport: (comment: PostComment) => void;
  onStartEdit: (comment: PostComment) => void;
  onRemove: (comment: PostComment) => void;
  onSaveEdit: (comment: PostComment) => void;
  onEditDraftChange: (value: string) => void;
  onReplyDraftChange: (value: string) => void;
  onSubmitReply: (comment: PostComment) => void;
  onLoadMoreReplies: (comment: PostComment) => void;
  onExpandThread: (comment: PostComment) => void;
};

/** Um comentário e suas respostas (recursivo, com teto visual de profundidade). */
export const CommentItem = (props: CommentItemProps) => {
  const { comment, visualDepth = 0 } = props;
  const mine =
    props.currentUserPublicId !== undefined &&
    props.currentUserPublicId === comment.author?.publicId;
  const isReply = visualDepth > 0;
  const threadCollapsed =
    visualDepth >= MAX_VISUAL_DEPTH &&
    comment.replies.length > 0 &&
    !props.expandedThreads.has(comment.publicId);
  return (
    <Styled.CommentItem
      data-comment-id={comment.publicId}
      $highlight={comment.publicId === props.highlightCommentId}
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
              achar que foi engano, responda ao e-mail de aviso para contestar.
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
              onToggle={(type) => props.onToggleReaction(comment, type)}
            />
            {props.hasUser && (
              <Styled.Ghost
                type="button"
                onClick={() => props.onToggleReply(comment)}
              >
                Responder
              </Styled.Ghost>
            )}
            {props.hasUser && !mine && (
              <Styled.Ghost
                type="button"
                aria-label="Denunciar comentário"
                onClick={() => props.onReport(comment)}
              >
                Denunciar
              </Styled.Ghost>
            )}
            {mine && (
              <>
                <Styled.Ghost
                  type="button"
                  onClick={() => props.onStartEdit(comment)}
                >
                  Editar
                </Styled.Ghost>
                <Styled.Ghost
                  type="button"
                  onClick={() => props.onRemove(comment)}
                >
                  Apagar
                </Styled.Ghost>
              </>
            )}
          </Styled.Actions>
        )}
        {props.editingId === comment.publicId && (
          <Styled.ComposerBar
            onSubmit={(event) => {
              event.preventDefault();
              props.onSaveEdit(comment);
            }}
          >
            <Styled.ComposerRow>
              <MentionTextarea
                bare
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
                disabled={props.busy || !props.editDraft.trim()}
              >
                <IoSend aria-hidden="true" size={18} />
              </Styled.SendButton>
            </Styled.ComposerRow>
          </Styled.ComposerBar>
        )}
        {props.replyToId === comment.publicId && (
          <Styled.ComposerBar
            onSubmit={(event) => {
              event.preventDefault();
              props.onSubmitReply(comment);
            }}
          >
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
                aria-label="Responder comentário"
                placeholder="Escreva uma resposta... Use @ para mencionar"
                value={props.replyDraft}
                maxLength={2000}
                providers={{ categories: [] }}
                onValueChange={props.onReplyDraftChange}
              />
              <Styled.SendButton
                type="submit"
                aria-label="Responder"
                title="Responder"
                disabled={
                  props.busy ||
                  (!props.replyDraft.trim() && !props.replyImageFile)
                }
              >
                <IoSend aria-hidden="true" size={18} />
              </Styled.SendButton>
            </Styled.ComposerRow>
          </Styled.ComposerBar>
        )}
        {comment.replyCount > comment.replies.length && (
          <Styled.Ghost
            type="button"
            onClick={() => props.onLoadMoreReplies(comment)}
          >
            Ver mais respostas ({comment.replyCount})
          </Styled.Ghost>
        )}
        {threadCollapsed ? (
          <Styled.Ghost
            type="button"
            onClick={() => props.onExpandThread(comment)}
          >
            Continuar thread ({comment.replies.length}{' '}
            {comment.replies.length === 1 ? 'resposta' : 'respostas'})
          </Styled.Ghost>
        ) : (
          comment.replies.length > 0 && (
            <Styled.Replies>
              {comment.replies.map((reply) => (
                <CommentItem
                  key={reply.publicId}
                  {...props}
                  comment={reply}
                  visualDepth={visualDepth + 1}
                />
              ))}
            </Styled.Replies>
          )
        )}
      </Styled.CommentMain>
    </Styled.CommentItem>
  );
};
