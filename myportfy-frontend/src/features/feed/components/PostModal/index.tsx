import {
  Suspense,
  lazy,
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { createPortal } from "react-dom";

import { useAuth, useResendConfirmationEmail } from "../../../auth";
import { useToast } from "../../../../shared/ui/toast";
import { useCategories } from "../../hooks/useFeed";
import {
  useCreatePost,
  useDeletePostImage,
  useUpdatePost,
  useUploadPostImage,
} from "../../hooks/usePostMutations";
import type { Post } from "../../types/post";
import {
  getApiErrorCode,
  getApiErrorMessage,
  getApiFieldErrors,
  getApiStatus,
} from "../../../../shared/api/api-error";
import { resolveAvatarUrl } from "../../../../shared/lib/avatar";
import { TextComponent } from "../../../../shared/ui/TextComponent";
import * as Styled from "./styles";

const RichTextEditor = lazy(
  () => import("../../../../shared/rich-text/RichTextEditor"),
);

type PostModalProps = {
  toggle: () => void;
  isUpdate?: boolean;
  postProps?: Post;
  toggleUpdated?: () => void;
};

const MESSAGES = {
  update: "Publicação editada com sucesso!",
  create: "Publicação bem-sucedida!",
  error: "Ops! Não foi possível finalizar a ação..",
  emailConfirmation:
    "Você precisa confirmar seu e-mail para fazer postagens. Confira sua caixa de entrada ou reenvie o e-mail de confirmação.",
  imageFailedAfterCreate:
    "Publicação criada, mas não foi possível enviar a imagem. Ela foi publicada sem imagem.",
  imageFailedAfterUpdate:
    "Alterações salvas, mas não foi possível enviar a imagem.",
} as const;

/**
 * 403 de e-mail não confirmado: a sessão é válida, só falta confirmar
 * o e-mail. Detecta pelo código estável do back (com fallback para a
 * mensagem validada) para oferecer o reenvio em vez de tratar como
 * sessão inválida.
 */
function isEmailConfirmationError(error: unknown): boolean {
  if (getApiStatus(error) !== 403) return false;
  if (getApiErrorCode(error) === "EMAIL_NOT_CONFIRMED") return true;
  const message = getApiErrorMessage(error, "").toLowerCase();
  // "confirmar seu e-mail", "confirme o e-mail", "email not confirmed"...
  return message.includes("confirm");
}

export const PostModal = ({
  toggle,
  isUpdate = false,
  postProps,
  toggleUpdated,
}: PostModalProps) => {
  const { user } = useAuth();
  const createPostMutation = useCreatePost();
  const updatePostMutation = useUpdatePost();
  const uploadPostImageMutation = useUploadPostImage();
  const deletePostImageMutation = useDeletePostImage();
  const resendConfirmationMutation = useResendConfirmationEmail();
  const { showToast } = useToast();
  const [errors, setErrors] = useState<string | null>(null);
  const [emailConfirmationPending, setEmailConfirmationPending] =
    useState(false);
  const [resendState, setResendState] = useState<
    "idle" | "sending" | "sent"
  >("idle");
  const [isLoading, setLoading] = useState(false);
  const [loadingText, setLoadingText] = useState("processando");
  const [fileName, setFileName] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [image, setImage] = useState<File | null>(null);
  const { data: categories = [] } = useCategories();
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(
    null,
  );
  const [post, setPost] = useState<Post>({
    title: "",
    content: "",
    description: "",
  });

  // Categoria é opcional: se a lista falhar ou vier vazia, publica
  // mesmo assim (o back usa a categoria base "Geral").
  useEffect(() => {
    if (categories.length === 0) return;
    setSelectedCategoryId((current) => {
      if (current !== null) return current;
      const existingId = postProps?.categories?.[0]?.id;
      if (existingId !== undefined) return existingId;
      const base = categories.find(
        (category) => category.name.toLowerCase() === "geral",
      );
      return base?.id ?? null;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories]);

  useEffect(() => {
    if (isUpdate && postProps) {
      setPost(postProps);
      if (postProps.imageURL) {
        setImagePreview(postProps.imageURL);
        setFileName(postProps.imageURL.substring(35, 76));
      }
    }
  }, [postProps, isUpdate]);

  function onChange(
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    const { name, value } = event.target;
    setPost((current) => ({ ...current, [name]: value }));
    if (name === "content" && !emailConfirmationPending) {
      setErrors(null);
    }
  }

  const imageHandler = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    setFileName(file.name);
    setImage(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.readyState === 2 && typeof reader.result === "string") {
        setImagePreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  function handleApiError(error: unknown) {
    const status = getApiStatus(error);
    const fieldErrors = getApiFieldErrors(error);
    if (isEmailConfirmationError(error)) {
      // Sessão válida, só falta confirmar o e-mail: mantém o usuário
      // logado, mostra o aviso no modal e oferece o reenvio (#50).
      setErrors(getApiErrorMessage(error, MESSAGES.emailConfirmation));
      setEmailConfirmationPending(true);
      setResendState("idle");
    } else if (status === 422 && fieldErrors.length > 0) {
      setErrors(fieldErrors[0].message);
    } else if (status === 401) {
      // Sessão inválida/expirada: o cliente HTTP encerra a sessão e
      // volta ao login. 403 é falta de permissão, não desloga (#50).
    } else if (status === 500) {
      toggle();
      toggleUpdated?.();
      showToast(MESSAGES.error, false);
    } else {
      setErrors(getApiErrorMessage(error, MESSAGES.error));
    }
  }

  async function handleResendConfirmation() {
    if (resendState !== "idle") return;
    setResendState("sending");
    try {
      await resendConfirmationMutation.mutateAsync();
      setResendState("sent");
      showToast(
        "E-mail de confirmação reenviado. Confira sua caixa de entrada.",
        true,
      );
    } catch (error) {
      setResendState("idle");
      showToast(
        getApiErrorMessage(
          error,
          "Não foi possível reenviar o e-mail de confirmação. Tente de novo.",
        ),
        false,
      );
    }
  }

  /**
   * Id do post criado: corpo numérico da resposta ou, em APIs antigas,
   * o header Location. Nunca 0/NaN (isso chamava upload-image/0 e o
   * back respondia "Nenhuma postagem encontrada").
   */
  function createdPostId(response: {
    data?: unknown;
    headers?: Record<string, unknown>;
  }): number | null {
    const fromBody = Number(response.data);
    if (Number.isInteger(fromBody) && fromBody > 0) return fromBody;
    const location = response.headers?.location;
    if (typeof location === "string") {
      const fromLocation = Number(location.split("/").filter(Boolean).pop());
      if (Number.isInteger(fromLocation) && fromLocation > 0) {
        return fromLocation;
      }
    }
    return null;
  }

  async function submitImage(id: number, updating: boolean) {
    if (!image) {
      return;
    }
    setLoadingText("Processando imagem");
    try {
      const response = await uploadPostImageMutation.mutateAsync({ id, image });
      if (response.status !== 201) {
        throw new Error("Upload de imagem não confirmado.");
      }
      showToast(updating ? MESSAGES.update : MESSAGES.create, true);
    } catch {
      // O post já existe: falha de imagem (ex.: S3 não configurado)
      // não pode parecer que a publicação inteira falhou.
      showToast(
        updating
          ? MESSAGES.imageFailedAfterUpdate
          : MESSAGES.imageFailedAfterCreate,
        false,
      );
    } finally {
      toggle();
      toggleUpdated?.();
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    try {
      if (isUpdate) {
        const id = postProps?.id;
        if (id === undefined) {
          throw new Error("Publicação sem id para edição.");
        }
        const response = await updatePostMutation.mutateAsync({
          id,
          post: {
            ...post,
            categoriesId: selectedCategoryId ? [selectedCategoryId] : [],
          },
        });
        if (response.status === 200) {
          if (image) {
            await submitImage(id, true);
          } else {
            if (removeImage) {
              await deletePostImageMutation.mutateAsync(id);
            }
            toggle();
            toggleUpdated?.();
            showToast(MESSAGES.update, true);
          }
        }
      } else {
        window.scrollTo(0, 0);
        const response = await createPostMutation.mutateAsync({
          ...post,
          categoriesId: selectedCategoryId ? [selectedCategoryId] : [],
        });
        if (response.status === 201) {
          const postId = createdPostId(response);
          if (image && postId !== null) {
            await submitImage(postId, false);
          } else if (image) {
            showToast(MESSAGES.imageFailedAfterCreate, false);
            toggle();
            toggleUpdated?.();
          } else {
            showToast(MESSAGES.create, true);
            toggle();
          }
        }
      }
    } catch (error) {
      handleApiError(error);
    } finally {
      setLoading(false);
    }
  };

  // Portal no body: o modal é fixed e não pode ficar preso/clipado
  // dentro do card do post (overflow hidden + transform no hover
  // criavam um containing block e cortavam o modal de edição).
  return createPortal(
    <>
      <Styled.Overlay onClick={toggle} />
      <Styled.ContainerModal role="dialog" aria-modal="true">
        <Styled.Header>
          <TextComponent>
            {isUpdate ? "Editar publicação" : "Criar publicação"}
          </TextComponent>
          <Styled.HeaderBtn
            type="button"
            aria-label="Fechar"
            onClick={toggle}
          >
            <Styled.CloseIcon />
          </Styled.HeaderBtn>
        </Styled.Header>

        <Styled.TopDiv>
          <Styled.UserDiv>
            <Styled.AuthorImage
              src={resolveAvatarUrl(user)}
              alt=""
            />
            <TextComponent>@{user?.username}</TextComponent>
          </Styled.UserDiv>

          <Styled.PostTopDiv>
            <Styled.FormLabel htmlFor="post-title">
              Título (opcional)
            </Styled.FormLabel>
            <Styled.Inputs
              id="post-title"
              type="text"
              name="title"
              value={post.title}
              placeholder="Título"
              maxLength={50}
              onChange={onChange}
            />
            <Styled.FormLabel htmlFor="post-description">
              Descrição (opcional)
            </Styled.FormLabel>
            <Styled.Inputs
              id="post-description"
              name="description"
              type="text"
              value={post.description}
              placeholder="Descrição"
              maxLength={100}
              onChange={onChange}
            />
          </Styled.PostTopDiv>
        </Styled.TopDiv>

        <Styled.PostForm onSubmit={handleSubmit}>
          <Suspense fallback={null}>
            <RichTextEditor
              ariaLabel="Conteúdo da publicação"
              placeholder="Começar publicação"
              value={post.content}
              maxLength={1500}
              rows={5}
              onChange={(content) => {
                setPost((current) => ({ ...current, content }));
                if (!emailConfirmationPending) setErrors(null);
              }}
            />
          </Suspense>
          {categories.length > 0 && (
            <Styled.CategoryFieldset>
              <Styled.CategoryLegend>Categoria</Styled.CategoryLegend>
              <Styled.CategoryChips>
                {categories.map((category) => (
                  <Styled.CategoryChip
                    key={category.id}
                    type="button"
                    aria-pressed={selectedCategoryId === category.id}
                    $selected={selectedCategoryId === category.id}
                    onClick={() =>
                      setSelectedCategoryId((current) =>
                        current === category.id ? null : category.id,
                      )
                    }
                  >
                    {category.name}
                  </Styled.CategoryChip>
                ))}
              </Styled.CategoryChips>
            </Styled.CategoryFieldset>
          )}
          {errors && (
            <Styled.ErrorBox>
              <Styled.ErrorMessage role="alert">{errors}</Styled.ErrorMessage>
              {emailConfirmationPending && (
                <Styled.ResendButton
                  type="button"
                  disabled={resendState !== "idle"}
                  onClick={() => void handleResendConfirmation()}
                >
                  {resendState === "sending"
                    ? "Reenviando..."
                    : resendState === "sent"
                      ? "E-mail de confirmação reenviado"
                      : "Reenviar e-mail de confirmação"}
                </Styled.ResendButton>
              )}
            </Styled.ErrorBox>
          )}

          {imagePreview && (
            <Styled.ImagePreviewDiv>
              <Styled.RemoveImageButton
                type="button"
                aria-label="Remover imagem anexada"
                title="Remover imagem"
                onClick={() => {
                  setRemoveImage(true);
                  setImagePreview(null);
                  setImage(null);
                  setFileName(null);
                }}
              >
                <Styled.ImageTrash aria-hidden="true" />
              </Styled.RemoveImageButton>
              <Styled.ImagePreview src={imagePreview} alt="" />
              {fileName && (
                <TextComponent>{`${fileName.substring(0, 36)}...`}</TextComponent>
              )}
            </Styled.ImagePreviewDiv>
          )}

          <Styled.Footer>
            <Styled.AddImageBtn type="button">
              <Styled.AddImage aria-hidden="true" />
              Adicionar Imagem
              <Styled.AddImageInput
                type="file"
                accept="image/jpeg, image/png, image/webp"
                title="Clique para adicionar"
                aria-label="Adicionar imagem"
                onChange={imageHandler}
                onClick={(event) => {
                  event.currentTarget.value = "";
                }}
              />
            </Styled.AddImageBtn>

            {isLoading ? (
              <Styled.LoadingDiv aria-live="polite">
                <Styled.Loading />
                <Styled.LoadingText>{loadingText}</Styled.LoadingText>
              </Styled.LoadingDiv>
            ) : (
              <Styled.InputButton type="submit">
                {isUpdate ? "Salvar" : "Publicar"}
              </Styled.InputButton>
            )}
          </Styled.Footer>
        </Styled.PostForm>
      </Styled.ContainerModal>
    </>,
    document.body,
  );
};
