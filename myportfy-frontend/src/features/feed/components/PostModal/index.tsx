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
import { useCategories } from '../../hooks/useFeed';
import {
  useCreatePost,
  useDeletePostImage,
  useUpdatePost,
  useUploadPostImage,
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
  const uploadPostImageMutation = useUploadPostImage();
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
  const [fileName, setFileName] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [image, setImage] = useState<File | null>(null);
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
        setFileName(postProps.imageURL.substring(35, 76));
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
    setFileName(file.name);
    setImage(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.readyState === 2 && typeof reader.result === 'string') {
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

  async function submitImage(id: string, updating: boolean) {
    if (!image) {
      return;
    }
    setLoadingText('Processando imagem');
    try {
      const response = await uploadPostImageMutation.mutateAsync({ id, image });
      if (response.status !== 201) {
        throw new Error('Upload de imagem não confirmado.');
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
        />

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

          <ImagePreview
            imagePreview={imagePreview}
            fileName={fileName}
            onRemove={() => {
              setRemoveImage(true);
              setImagePreview(null);
              setImage(null);
              setFileName(null);
            }}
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
