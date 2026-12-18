import {
  useContext,
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";

import PeopleAvatar from "../../../assets/images/PeopleAvatar.svg";
import { AuthContext } from "../../../contexts/auth";
import { useToast } from "../../../contexts/toast";
import { getCategories } from "../../../service/category.service";
import {
  createPost,
  deletePostImage,
  updatePost,
  uploadPostImage,
} from "../../../service/post.service";
import type { Category } from "../../../types/category";
import type { Post } from "../../../types/post";
import {
  getApiErrorMessage,
  getApiFieldErrors,
  getApiStatus,
} from "../../../utils/api-error";
import { TextComponent } from "../../TextComponent";
import * as Styled from "./styles";

type PostModalProps = {
  toggle: () => void;
  isUpdate?: boolean;
  postProps?: Post;
  toggleUpdated?: () => void;
};

const MESSAGES = {
  update: "Publicação editada com sucesso!",
  create: "Publicação bem-sucedida! 🤩",
  error: "Ops! Não foi possível finalizar a ação.. 😬",
} as const;

export const PostModal = ({
  toggle,
  isUpdate = false,
  postProps,
  toggleUpdated,
}: PostModalProps) => {
  const { logout, user } = useContext(AuthContext);
  const { showToast } = useToast();
  const [errors, setErrors] = useState<string | null>(null);
  const [isLoading, setLoading] = useState(false);
  const [loadingText, setLoadingText] = useState("processando");
  const [fileName, setFileName] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [image, setImage] = useState<File | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(
    null,
  );
  const [post, setPost] = useState<Post>({
    title: "",
    content: "",
    description: "",
  });

  // Categoria e opcional: se a lista falhar ou vier vazia, publica mesmo
  // assim (o back usa a categoria base "Geral").
  useEffect(() => {
    let cancelled = false;
    getCategories()
      .then((list) => {
        if (cancelled) return;
        setCategories(list);
        setSelectedCategoryId((current) => {
          if (current !== null) return current;
          const existingId = postProps?.categories?.[0]?.id;
          if (existingId !== undefined) return existingId;
          const base = list.find(
            (category) => category.name.toLowerCase() === "geral",
          );
          return base?.id ?? null;
        });
      })
      .catch(() => {
        if (!cancelled) setCategories([]);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    if (name === "content") {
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
    if (status === 422 && fieldErrors.length > 0) {
      setErrors(fieldErrors[0].message);
    } else if (status === 403) {
      setErrors(getApiErrorMessage(error, MESSAGES.error));
      setTimeout(() => {
        showToast("Você foi desconectado por motivos de segurança.", false);
        void logout();
      }, 3000);
    } else if (status === 500) {
      toggle();
      toggleUpdated?.();
      showToast(MESSAGES.error, false);
    } else {
      setErrors(getApiErrorMessage(error, MESSAGES.error));
    }
  }

  async function submitImage(id: number, updating: boolean) {
    if (!image) {
      return;
    }
    setLoadingText("Processando imagem");
    const response = await uploadPostImage(id, image);
    if (response.status === 201) {
      toggle();
      if (updating) {
        toggleUpdated?.();
      }
      showToast(updating ? MESSAGES.update : MESSAGES.create, true);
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
        const response = await updatePost(id, {
          ...post,
          categoriesId: selectedCategoryId ? [selectedCategoryId] : [],
        });
        if (response.status === 200) {
          if (image) {
            await submitImage(id, true);
          } else {
            if (removeImage) {
              await deletePostImage(id);
            }
            toggle();
            toggleUpdated?.();
            showToast(MESSAGES.update, true);
          }
        }
      } else {
        window.scrollTo(0, 0);
        const response = await createPost({
          ...post,
          categoriesId: selectedCategoryId ? [selectedCategoryId] : [],
        });
        if (response.status === 201) {
          if (image) {
            // Contrato atual da API: o corpo da resposta é o id criado.
            await submitImage(Number(response.data), false);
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

  return (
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
              src={user?.profilePictureURL ?? PeopleAvatar}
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
          <Styled.TextArea
            aria-label="Conteúdo da publicação"
            placeholder="Começar publicação"
            name="content"
            value={post.content}
            onChange={onChange}
            required
            maxLength={1500}
          />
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
          <Styled.ErrorMessage role={errors ? "alert" : undefined}>
            {errors}
          </Styled.ErrorMessage>

          {imagePreview && (
            <Styled.ImagePreviewDiv>
              <Styled.ImageTrash
                title="Clique para deletar"
                onClick={() => {
                  setRemoveImage(true);
                  setImagePreview(null);
                  setImage(null);
                }}
              />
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
                accept="image/jpeg, image/png"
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
    </>
  );
};
