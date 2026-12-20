import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FaChevronDown } from "react-icons/fa";
import { FcAddImage } from "react-icons/fc";
import { IoClose } from "react-icons/io5";

import { useAuth } from "../../../auth";
import { useToast } from "../../../../shared/ui/toast";
import { useComments, type CommentSort } from "../../hooks/useComments";
import {
  REACTION_OPTIONS,
  type PostComment,
  type ReactionType,
} from "../../types";
import { getApiErrorMessage } from "../../../../shared/api/api-error";
import { resolveAvatarUrl } from "../../../../shared/lib/avatar";
import { ReactionIcon } from "../ReactionIcon";
import { ProfileLink } from "../../../../shared/ui/ProfileLink";
import * as Styled from "./styles";

type Props = {
  postId: number;
  onCountChange?: (delta: number) => void;
};

export const PostComments = ({ postId, onCountChange }: Props) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [sort, setSort] = useState<CommentSort>("recent");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [reactionPickerFor, setReactionPickerFor] = useState<number | null>(null);
  const [expandedThreads, setExpandedThreads] = useState<Set<number>>(new Set());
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
    ? getApiErrorMessage(query.error, "Não foi possível carregar os comentários.")
    : null;
  const busy =
    create.isPending || update.isPending || removeMutation.isPending;

  useEffect(
    () => () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    },
    [imagePreview],
  );

  const attachImage = (file: File | null) => {
    setImageFile(file);
    setImagePreview(file ? URL.createObjectURL(file) : null);
  };
  const removeAttachment = () => attachImage(null);

  const fail = (actionError: unknown, fallback: string) => {
    const apiMessage = getApiErrorMessage(actionError, fallback);
    // Erros locais de validação (ex.: GIF grande demais) já trazem
    // mensagem pronta; erros de API usam a mensagem validada.
    const localMessage =
      actionError instanceof Error ? actionError.message : "";
    showToast(
      apiMessage !== fallback ? apiMessage : localMessage || fallback,
      false,
    );
  };

  const scrollToComment = (id: number) => {
    requestAnimationFrame(() => {
      sectionRef.current
        ?.querySelector(`[data-comment-id="${id}"]`)
        ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  };

  const submit = async (content: string, parentId: number | null) => {
    if ((!content.trim() && !imageFile) || busy || !user) return;
    const parent = parentId
      ? comments.flatMap(function find(item: PostComment): PostComment[] {
          return [item, ...item.replies.flatMap(find)];
        }).find((item) => item.id === parentId) ?? null
      : null;
    const tempId = -Date.now();
    onCountChange?.(1);
    if (parentId) {
      setReplyDraft("");
      setReplyTo(null);
    } else {
      setDraft("");
    }
    scrollToComment(tempId);
    try {
      const created = await create.mutateAsync({
        content: content.trim(),
        parentId,
        parent,
        imageFile,
        imagePreview,
        author: user,
        tempId,
      });
      scrollToComment(created.id);
      attachImage(null);
    } catch (actionError) {
      onCountChange?.(-1);
      if (parentId) {
        setReplyTo(parentId);
        setReplyDraft(content);
      } else {
        setDraft(content);
      }
      fail(actionError, "Não foi possível comentar.");
    }
  };

  const saveEdit = async (comment: PostComment) => {
    if (!editDraft.trim() || busy) return;
    try {
      await update.mutateAsync({ id: comment.id, content: editDraft.trim() });
      setEditing(null);
    } catch (actionError) {
      fail(actionError, "Não foi possível editar o comentário.");
    }
  };

  const remove = async (comment: PostComment) => {
    if (busy) return;
    try {
      await removeMutation.mutateAsync(comment.id);
      onCountChange?.(-1);
    } catch (actionError) {
      fail(actionError, "Não foi possível apagar o comentário.");
    }
  };

  const loadMoreReplies = async (comment: PostComment) => {
    try {
      await loadReplies.mutateAsync(comment);
    } catch (actionError) {
      fail(actionError, "Não foi possível carregar as respostas.");
    }
  };

  const toggleCommentReaction = async (
    comment: PostComment,
    type: ReactionType,
  ) => {
    if (!user) {
      navigate("/signin");
      return;
    }
    setReactionPickerFor(null);
    try {
      await toggleReaction.mutateAsync({ comment, type });
    } catch (actionError) {
      fail(actionError, "Não foi possível registrar a reação.");
    }
  };

  const loadMore = async () => {
    if (!nextCursor) return;
    try {
      await loadMoreMutation.mutateAsync();
    } catch (actionError) {
      fail(actionError, "Não foi possível carregar mais comentários.");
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
      <Styled.CommentItem key={comment.id} data-comment-id={comment.id}>
        <Styled.AvatarColumn>
          {comment.deleted ? (
            <Styled.Avatar $small={isReply} src={resolveAvatarUrl(comment.author)} alt="" />
          ) : (
            <ProfileLink username={comment.author?.username} ariaLabel={comment.author ? `Ver perfil de ${comment.author.fullName}` : undefined}>
              <Styled.Avatar $small={isReply} src={resolveAvatarUrl(comment.author)} alt="" />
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
                "Comentário removido"
              ) : (
                <ProfileLink username={comment.author?.username}>
                  {comment.author?.fullName}
                </ProfileLink>
              )}{" "}
              {!comment.deleted && (
                <span>
                  <ProfileLink username={comment.author?.username}>
                    @{comment.author?.username}
                  </ProfileLink>
                </span>
              )}
              {comment.editedAt && !comment.deleted && <span> • editado</span>}
            </Styled.Author>
            {comment.content && (
              <Styled.Body>
                {comment.deleted ? "Este comentário foi removido." : comment.content}
              </Styled.Body>
            )}
            {!comment.deleted && comment.imageUrl && (
              <Styled.CommentImage src={comment.imageUrl} alt="Imagem do comentário" />
            )}
          </Styled.Bubble>
          {!comment.deleted && (
            <Styled.Actions>
              <Styled.Ghost
                type="button"
                aria-pressed={comment.reactedByMe}
                aria-label={`Reagir ao comentário, ${comment.reactionCount} reações`}
                onClick={() =>
                  void toggleCommentReaction(
                    comment,
                    comment.myReactionType ?? "LIGHTNING",
                  )
                }
              >
                <ReactionIcon type={comment.myReactionType ?? "LIGHTNING"} size={14} />
                {comment.reactionCount > 0 ? ` ${comment.reactionCount}` : ""}
              </Styled.Ghost>
              <Styled.Ghost
                type="button"
                aria-label="Escolher tipo de reação do comentário"
                aria-expanded={reactionPickerFor === comment.id}
                onClick={() => {
                  if (!user) {
                    navigate("/signin");
                    return;
                  }
                  setReactionPickerFor(
                    reactionPickerFor === comment.id ? null : comment.id,
                  );
                }}
              >
                <FaChevronDown aria-hidden="true" size={10} />
              </Styled.Ghost>
              {reactionPickerFor === comment.id &&
                REACTION_OPTIONS.map((option) => (
                  <Styled.Ghost
                    key={option.type}
                    type="button"
                    aria-label={option.label}
                    onClick={() => void toggleCommentReaction(comment, option.type)}
                  >
                    <ReactionIcon type={option.type} size={14} />
                  </Styled.Ghost>
                ))}
              {user && (
                <Styled.Ghost
                  type="button"
                  onClick={() => {
                    setReplyTo(replyTo === comment.id ? null : comment.id);
                    setReplyDraft("");
                  }}
                >
                  Responder
                </Styled.Ghost>
              )}
              {mine && (
                <>
                  <Styled.Ghost
                    type="button"
                    onClick={() => {
                      setEditing(comment.id);
                      setEditDraft(comment.content ?? "");
                    }}
                  >
                    Editar
                  </Styled.Ghost>
                  <Styled.Ghost type="button" onClick={() => void remove(comment)}>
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
              <Styled.Textarea
                aria-label="Editar comentário"
                value={editDraft}
                maxLength={2000}
                onChange={(event) => setEditDraft(event.target.value)}
              />
              <Styled.Primary type="submit" disabled={busy || !editDraft.trim()}>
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
              <Styled.Textarea
                aria-label="Responder comentário"
                placeholder="Escreva uma resposta..."
                value={replyDraft}
                maxLength={2000}
                onChange={(event) => setReplyDraft(event.target.value)}
              />
              <Styled.Primary type="submit" disabled={busy || !replyDraft.trim()}>
                Responder
              </Styled.Primary>
            </Styled.Form>
          )}
          {comment.replyCount > comment.replies.length && (
            <Styled.Ghost type="button" onClick={() => void loadMoreReplies(comment)}>
              Ver mais respostas ({comment.replyCount})
            </Styled.Ghost>
          )}
          {threadCollapsed ? (
            <Styled.Ghost
              type="button"
              onClick={() =>
                setExpandedThreads((current) => new Set(current).add(comment.id))
              }
            >
              Continuar thread ({comment.replies.length}{" "}
              {comment.replies.length === 1 ? "resposta" : "respostas"})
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
      <Styled.Actions role="group" aria-label="Ordenar comentários">
        <Styled.Ghost
          type="button"
          aria-pressed={sort === "recent"}
          onClick={() => setSort("recent")}
        >
          Mais recentes
        </Styled.Ghost>
        <Styled.Ghost
          type="button"
          aria-pressed={sort === "relevant"}
          onClick={() => setSort("relevant")}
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
          <Styled.Textarea
            aria-label="Novo comentário"
            placeholder="Escreva um comentário..."
            value={draft}
            maxLength={2000}
            onChange={(event) => setDraft(event.target.value)}
          />
          <Styled.FileLabel>
            <FcAddImage aria-hidden="true" size={24} />
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              aria-label="Anexar imagem ou GIF ao comentário"
              onClick={(event) => {
                event.currentTarget.value = "";
              }}
              onChange={(event) =>
                attachImage(event.target.files?.[0] ?? null)
              }
            />
          </Styled.FileLabel>
          {imageFile && imagePreview && (
            <Styled.AttachmentPreview>
              <img src={imagePreview} alt="Pré-visualização do anexo" />
              <Styled.RemoveAttachment
                type="button"
                aria-label="Remover imagem anexada"
                title="Remover imagem"
                onClick={removeAttachment}
              >
                <IoClose aria-hidden="true" size={18} />
              </Styled.RemoveAttachment>
              <span>{imageFile.name}</span>
            </Styled.AttachmentPreview>
          )}
          <Styled.Primary
            type="submit"
            disabled={busy || (!draft.trim() && !imageFile)}
          >
            Comentar
          </Styled.Primary>
        </Styled.Form>
      ) : (
        <Styled.Message><Link to="/signin">Entre</Link> para comentar.</Styled.Message>
      )}
      {loading && <Styled.Message>Carregando comentários...</Styled.Message>}
      {error && <Styled.Message role="alert">{error}</Styled.Message>}
      {!loading && !error && comments.length === 0 && (
        <Styled.Message>Nenhum comentário ainda. Seja o primeiro!</Styled.Message>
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
