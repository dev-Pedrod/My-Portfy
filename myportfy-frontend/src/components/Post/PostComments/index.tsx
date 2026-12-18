import { useCallback, useContext, useEffect, useState } from "react";

import { AuthContext } from "../../../contexts/auth";
import { useToast } from "../../../contexts/toast";
import {
  createComment,
  deleteComment,
  getComments,
  getReplies,
  reactToComment,
  unreactToComment,
  updateComment,
  uploadCommentImage,
} from "../../../service/interaction.service";
import {
  REACTION_OPTIONS,
  type PostComment,
  type ReactionType,
} from "../../../types/interaction";
import { getApiErrorMessage } from "../../../utils/api-error";
import * as Styled from "./styles";

type Props = {
  postId: number;
  onCountChange?: (delta: number) => void;
};

export const PostComments = ({ postId, onCountChange }: Props) => {
  const { user } = useContext(AuthContext);
  const { showToast } = useToast();
  const [comments, setComments] = useState<PostComment[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [sort, setSort] = useState<"recent" | "relevant">("recent");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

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
  const [reactionPickerFor, setReactionPickerFor] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const page = await getComments(postId, null, sort);
      setComments(page.items);
      setNextCursor(page.nextCursor);
      setError(null);
    } catch (loadError) {
      setError(getApiErrorMessage(loadError, "Não foi possível carregar os comentários."));
    } finally {
      setLoading(false);
    }
  }, [postId, sort]);

  useEffect(() => {
    void load();
  }, [load]);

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

  const submit = async (content: string, parentId: number | null) => {
    if ((!content.trim() && !imageFile) || busy) return;
    setBusy(true);
    try {
      const imageUrl = imageFile
        ? await uploadCommentImage(postId, imageFile)
        : null;
      await createComment(postId, content.trim(), parentId, imageUrl);
      attachImage(null);
      onCountChange?.(1);
      setDraft("");
      setReplyDraft("");
      setReplyTo(null);
      await load();
    } catch (actionError) {
      fail(actionError, "Não foi possível comentar.");
    } finally {
      setBusy(false);
    }
  };

  const saveEdit = async (comment: PostComment) => {
    if (!editDraft.trim() || busy) return;
    setBusy(true);
    try {
      await updateComment(postId, comment.id, editDraft.trim());
      setEditing(null);
      await load();
    } catch (actionError) {
      fail(actionError, "Não foi possível editar o comentário.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (comment: PostComment) => {
    if (busy) return;
    setBusy(true);
    try {
      await deleteComment(postId, comment.id);
      onCountChange?.(-1);
      await load();
    } catch (actionError) {
      fail(actionError, "Não foi possível apagar o comentário.");
    } finally {
      setBusy(false);
    }
  };

  const loadMoreReplies = async (comment: PostComment) => {
    try {
      const page = await getReplies(postId, comment.id);
      const attach = (items: PostComment[]): PostComment[] =>
        items.map((item) =>
          item.id === comment.id
            ? { ...item, replies: page.items }
            : { ...item, replies: attach(item.replies) },
        );
      setComments((current) => attach(current));
    } catch (actionError) {
      fail(actionError, "Não foi possível carregar as respostas.");
    }
  };

  const toggleCommentReaction = async (
    comment: PostComment,
    type: ReactionType,
  ) => {
    if (!user) return;
    setReactionPickerFor(null);
    try {
      if (comment.myReactionType === type) {
        await unreactToComment(postId, comment.id);
      } else {
        await reactToComment(postId, comment.id, type);
      }
      await load();
    } catch (actionError) {
      fail(actionError, "Não foi possível registrar a reação.");
    }
  };

  const loadMore = async () => {
    if (!nextCursor) return;
    try {
      const page = await getComments(postId, nextCursor, sort);
      setComments((current) => [...current, ...page.items]);
      setNextCursor(page.nextCursor);
    } catch (actionError) {
      fail(actionError, "Não foi possível carregar mais comentários.");
    }
  };

  const renderComment = (comment: PostComment) => {
    const mine = user?.id !== undefined && user.id === comment.author?.id;
    return (
      <div key={comment.id}>
        <Styled.CommentBox $depth={comment.depth}>
          <Styled.Author>
            {comment.deleted ? "Comentário removido" : comment.author?.fullName}{" "}
            {!comment.deleted && <span>@{comment.author?.username}</span>}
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
                {comment.myReactionType
                  ? REACTION_OPTIONS.find(
                      (o) => o.type === comment.myReactionType,
                    )?.emoji
                  : "⚡"}
                {comment.reactionCount > 0 ? ` ${comment.reactionCount}` : ""}
              </Styled.Ghost>
              <Styled.Ghost
                type="button"
                aria-label="Escolher tipo de reação do comentário"
                aria-expanded={reactionPickerFor === comment.id}
                onClick={() =>
                  setReactionPickerFor(
                    reactionPickerFor === comment.id ? null : comment.id,
                  )
                }
              >
                ▾
              </Styled.Ghost>
              {reactionPickerFor === comment.id &&
                REACTION_OPTIONS.map((option) => (
                  <Styled.Ghost
                    key={option.type}
                    type="button"
                    aria-label={option.label}
                    onClick={() => void toggleCommentReaction(comment, option.type)}
                  >
                    {option.emoji}
                  </Styled.Ghost>
                ))}
            </Styled.Actions>
          )}
          {!comment.deleted && user && (
            <Styled.Actions>
              <Styled.Ghost
                type="button"
                onClick={() => {
                  setReplyTo(replyTo === comment.id ? null : comment.id);
                  setReplyDraft("");
                }}
              >
                Responder
              </Styled.Ghost>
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
        </Styled.CommentBox>
        {comment.replies.map(renderComment)}
      </div>
    );
  };

  return (
    <Styled.Section aria-label="Comentários">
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
            🖼️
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
                ✕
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
        <Styled.Message>Entre para comentar.</Styled.Message>
      )}
      {loading && <Styled.Message>Carregando comentários...</Styled.Message>}
      {error && <Styled.Message role="alert">{error}</Styled.Message>}
      {!loading && !error && comments.length === 0 && (
        <Styled.Message>Nenhum comentário ainda. Seja o primeiro!</Styled.Message>
      )}
      {comments.map(renderComment)}
      {nextCursor && (
        <Styled.Ghost type="button" onClick={() => void loadMore()}>
          Ver mais comentários
        </Styled.Ghost>
      )}
    </Styled.Section>
  );
};
