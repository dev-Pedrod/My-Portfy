import {
  Suspense,
  lazy,
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { createPortal } from 'react-dom';

import { useAuth, useResendConfirmationEmail } from '../../../auth';
import { useToast } from '../../../../shared/ui/toast';
import {
  CARD_CROP_DEFAULT,
  hasCardCrop,
  resolveCardCrop,
  type CardCrop,
} from '../../../portfolio/card-crop';
import { useCategories } from '../../hooks/useFeed';
import {
  useAddPostImage,
  useCreatePost,
  useDeletePostImage,
  useRemovePostImage,
  useUpdatePost,
  useUpdatePostImageCrop,
} from '../../hooks/usePostMutations';
import type { Post } from '../../types/post';
import {
  getApiErrorMessage,
  getApiFieldErrors,
  getApiStatus,
} from '../../../../shared/api/api-error';
import { createdPostId, isEmailConfirmationError, MESSAGES } from './helpers';
import { EditorHeader } from './EditorHeader';
import { ImagePreview } from './ImagePreview';
import { EditorFooter } from './EditorFooter';
import { ErrorNotice } from './ErrorNotice';
import { resolveAvatarUrl } from '../../../../shared/lib/avatar';
import { TextComponent } from '../../../../shared/ui/TextComponent';
import { useDialogFocus } from '../../../../shared/ui/useDialogFocus';
import * as Styled from './styles';

const RichTextEditor = lazy(
  () => import('../../../../shared/rich-text/RichTextEditor'),
);

type PostModalProps = {
  toggle: () => void;
  isUpdate?: boolean;
  postProps?: Post;
  toggleUpdated?: () => void;
};

export const PostModal = ({
  toggle,
  isUpdate = false,
  postProps,
  toggleUpdated,
}: PostModalProps) => {
  const { user } = useAuth();
  const createPostMutation = useCreatePost();
  const updatePostMutation = useUpdatePost();
  const addPostImageMutation = useAddPostImage();
  const removePostImageMutation = useRemovePostImage();
  const updatePostImageCropMutation = useUpdatePostImageCrop();
  const deletePostImageMutation = useDeletePostImage();
  const resendConfirmationMutation = useResendConfirmationEmail();
  const { showToast } = useToast();
  const dialogRef = useDialogFocus<HTMLDivElement>(toggle);
  const [errors, setErrors] = useState<string | null>(null);
  const [emailConfirmationPending, setEmailConfirmationPending] =
    useState(false);
  const [resendState, setResendState] = useState<'idle' | 'sending' | 'sent'>(
    'idle',
  );
  const [isLoading, setLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('processando');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [image, setImage] = useState<File | null>(null);
  // Ajuste de recorte da prévia (#522): vive no composer enquanto
  // edita e salva na imagem da galeria ao publicar. Na edição, nasce
  // do ajuste salvo da capa atual (images[0]).
  const [crop, setCrop] = useState<CardCrop>(CARD_CROP_DEFAULT);
  const [initialCrop, setInitialCrop] = useState<CardCrop>(CARD_CROP_DEFAULT);
  const [coverImageId, setCoverImageId] = useState<string | null>(null);
  const { data: categories = [] } = useCategories();
  const [post, setPost] = useState<Post>({
    title: '',
    content: '',
  });

  // Categorias vêm das #hashtags do texto; sem hashtag válida o
  // back usa a categoria base "Geral" (criação) ou mantém (edição).

  useEffect(() => {
    if (isUpdate && postProps) {
      setPost(postProps);
      if (postProps.imageURL) {
        setImagePreview(postProps.imageURL);
        const cover = postProps.images?.[0];
        setCoverImageId(cover?.publicId ?? null);
        const savedCrop = cover ? resolveCardCrop(cover) : CARD_CROP_DEFAULT;
        setCrop(savedCrop);
        setInitialCrop(savedCrop);
      }
    }
  }, [postProps, isUpdate]);

  function onChange(
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    const { name, value } = event.target;
    setPost((current) => ({ ...current, [name]: value }));
    if (name === 'content' && !emailConfirmationPending) {
      setErrors(null);
    }
  }

  const imageHandler = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    setImage(file);
    // Trocar a imagem anexada reseta o ajuste para o padrão (#522).
    setCrop(CARD_CROP_DEFAULT);
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.readyState === 2 && typeof reader.result === 'string') {
        setImagePreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = () => {
    setRemoveImage(true);
    setImagePreview(null);
    setImage(null);
    setCrop(CARD_CROP_DEFAULT);
  };

  function handleApiError(error: unknown) {
    const status = getApiStatus(error);
    const fieldErrors = getApiFieldErrors(error);
    if (isEmailConfirmationError(error)) {
      // Sessão válida, só falta confirmar o e-mail: mantém o usuário
      // logado, mostra o aviso no modal e oferece o reenvio (#50).
      setErrors(getApiErrorMessage(error, MESSAGES.emailConfirmation));
      setEmailConfirmationPending(true);
      setResendState('idle');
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
    if (resendState !== 'idle') return;
    setResendState('sending');
    try {
      await resendConfirmationMutation.mutateAsync();
      setResendState('sent');
      showToast(
        'E-mail de confirmação reenviado. Confira sua caixa de entrada.',
        true,
      );
    } catch (error) {
      setResendState('idle');
      showToast(
        getApiErrorMessage(
          error,
          'Não foi possível reenviar o e-mail de confirmação. Tente de novo.',
        ),
        false,
      );
    }
  }

  /** Salva o ajuste da prévia na imagem da galeria; false se falhar. */
  async function saveCrop(postId: string, imageId: string): Promise<boolean> {
    try {
      await updatePostImageCropMutation.mutateAsync({
        postId,
        imageId,
        crop: {
          imageFocusX: crop.focusX,
          imageFocusY: crop.focusY,
          imageScale: crop.scale,
        },
      });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Tira a capa atual da galeria (troca ou remoção da foto na
   * edição). Sem o publicId da capa (post carregado sem a galeria),
   * o fluxo legado de imagem única esvazia a galeria inteira.
   */
  async function clearCurrentCover(id: string) {
    if (coverImageId) {
      await removePostImageMutation.mutateAsync({
        postId: id,
        imageId: coverImageId,
      });
    } else if (postProps?.imageURL) {
      await deletePostImageMutation.mutateAsync(id);
    }
  }

  async function submitImage(id: string, updating: boolean) {
    if (!image) {
      return;
    }
    setLoadingText('Processando imagem');
    let createdImageId: string | undefined;
    try {
      const response = await addPostImageMutation.mutateAsync({
        postId: id,
        image,
      });
      if (response.status !== 201) {
        throw new Error('Upload de imagem não confirmado.');
      }
      createdImageId = response.data?.publicId;
    } catch {
      // O post já existe: falha de imagem (ex.: S3 não configurado)
      // não pode parecer que a publicação inteira falhou.
      showToast(
        updating
          ? MESSAGES.imageFailedAfterUpdate
          : MESSAGES.imageFailedAfterCreate,
        false,
      );
      toggle();
      toggleUpdated?.();
      return;
    }
    if (updating) {
      // A foto nova já subiu: tirar a capa antiga da galeria vira
      // limpeza. Se falhar, a galeria fica com as duas fotos e a
      // capa continua a antiga — melhor do que perder a foto
      // publicada se a remoção viesse antes do upload.
      try {
        await clearCurrentCover(id);
      } catch {
        // Limpeza best-effort: a troca se completa numa próxima edição.
      }
    }
    // O ajuste só viaja se sair do padrão: o padrão já é o da imagem
    // recém-criada no back.
    const cropFields = {
      imageFocusX: crop.focusX,
      imageFocusY: crop.focusY,
      imageScale: crop.scale,
    };
    if (createdImageId && hasCardCrop(cropFields)) {
      const saved = await saveCrop(id, createdImageId);
      if (!saved) {
        showToast(MESSAGES.cropFailedAfterSave, false);
        toggle();
        toggleUpdated?.();
        return;
      }
    }
    showToast(updating ? MESSAGES.update : MESSAGES.create, true);
    toggle();
    toggleUpdated?.();
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    try {
      if (isUpdate) {
        const id = postProps?.publicId;
        if (id === undefined) {
          throw new Error('Publicação sem id para edição.');
        }
        const response = await updatePostMutation.mutateAsync({
          id,
          post: {
            ...post,
            categoriesId: [],
          },
        });
        if (response.status === 200) {
          if (image) {
            await submitImage(id, true);
          } else {
            let saved = true;
            if (removeImage) {
              await clearCurrentCover(id);
            } else if (coverImageId && crop !== initialCrop) {
              // Sem foto nova, o que pode ter mudado é só o ajuste
              // da capa: salva pelo PATCH da galeria (#559).
              saved = await saveCrop(id, coverImageId);
            }
            toggle();
            toggleUpdated?.();
            showToast(
              saved ? MESSAGES.update : MESSAGES.cropFailedAfterSave,
              saved,
            );
          }
        }
      } else {
        window.scrollTo(0, 0);
        const response = await createPostMutation.mutateAsync({
          ...post,
          categoriesId: [],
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
      <Styled.ContainerModal
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={isUpdate ? 'Editar publicação' : 'Criar publicação'}
      >
        <EditorHeader
          isUpdate={isUpdate}
          user={user}
          title={post.title}
          onToggle={toggle}
          onChange={onChange}
        >
          {imagePreview && (
            <Styled.ImagePreviewSlot>
              <ImagePreview
                imagePreview={imagePreview}
                crop={crop}
                onCrop={setCrop}
                onRemove={handleRemoveImage}
              />
            </Styled.ImagePreviewSlot>
          )}
        </EditorHeader>

        <Styled.PostForm
          onSubmit={handleSubmit}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
              event.preventDefault();
              event.currentTarget.requestSubmit();
            }
          }}
        >
          <Suspense fallback={null}>
            <RichTextEditor
              ariaLabel="Conteúdo da publicação"
              placeholder="Sobre o que você quer falar? Use #categoria e @pessoa"
              tags={{ categories }}
              value={post.content}
              maxLength={1500}
              rows={5}
              variant="plain"
              onChange={(content) => {
                setPost((current) => ({ ...current, content }));
                if (!emailConfirmationPending) setErrors(null);
              }}
            />
          </Suspense>
          <ErrorNotice
            errors={errors}
            emailConfirmationPending={emailConfirmationPending}
            resendState={resendState}
            onResend={() => void handleResendConfirmation()}
          />

          <EditorFooter
            isLoading={isLoading}
            loadingText={loadingText}
            isUpdate={isUpdate}
            onImageChange={imageHandler}
          />
        </Styled.PostForm>
      </Styled.ContainerModal>
    </>,
    document.body,
  );
};
