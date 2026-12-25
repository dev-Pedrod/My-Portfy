import {
  Suspense,
  lazy,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { createPortal } from 'react-dom';

import { useAuth, useResendConfirmationEmail } from '../../../auth';
import { useToast } from '../../../../shared/ui/toast';
import { assertGifWithinLimits } from '../../../../shared/lib/gif-image';
import { CARD_CROP_DEFAULT, type CardCrop } from '../../../portfolio/card-crop';
import { useCategories } from '../../hooks/useFeed';
import { usePostDetail } from '../../hooks/usePostDetail';
import {
  useAddPostImage,
  useCreatePost,
  useDeletePostImage,
  useRemovePostImage,
  useReorderPostImages,
  useUpdatePost,
  useUpdatePostImageCrop,
} from '../../hooks/usePostMutations';
import type { Post } from '../../types/post';
import {
  getApiErrorMessage,
  getApiFieldErrors,
  getApiStatus,
} from '../../../../shared/api/api-error';
import {
  createdPostId,
  isEditConflictError,
  isEmailConfirmationError,
  MESSAGES,
} from './helpers';
import {
  MAX_POST_IMAGES,
  composerImageFromFile,
  initialComposerImages,
  moveItem,
  sameCrop,
  selectionAfterMove,
  selectionAfterRemoval,
  type ComposerImage,
} from './composer-images';
import { EditorHeader } from './EditorHeader';
import { ImagePreview } from './ImagePreview';
import { GalleryStrip } from './GalleryStrip';
import { EditorFooter } from './EditorFooter';
import { ErrorNotice } from './ErrorNotice';
import { TextComponent } from '../../../../shared/ui/TextComponent';
import { useDialogFocus } from '../../../../shared/ui/useDialogFocus';
import { DropOverlay } from '../../../../shared/ui/FileDrop';
import {
  useFileDrop,
  useWindowFileDropGuard,
} from '../../../../shared/ui/FileDrop/useFileDrop';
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

const readFileAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Não foi possível ler a imagem.'));
      }
    };
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    reader.readAsDataURL(file);
  });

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
  const reorderPostImagesMutation = useReorderPostImages();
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
  // Galeria em edição (#560): até 5 fotos, cada uma com o próprio
  // ajuste de recorte; a selecionada é a que aparece na prévia grande.
  const [gallery, setGallery] = useState<ComposerImage[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  // Post antigo carregado sem a galeria (só a capa em imageURL):
  // segue o fluxo legado de imagem única da #522.
  const [hasLegacyCover, setHasLegacyCover] = useState(false);
  const { data: categories = [] } = useCategories();
  const [post, setPost] = useState<Post>({
    title: '',
    content: '',
  });
  // Locking otimista (#665): a edição trabalha com a versão atual
  // do detalhe; no conflito, o texto digitado fica e só a versão
  // guardada é recarregada para o próximo salvar.
  const [editVersion, setEditVersion] = useState<number | undefined>(undefined);
  const [editConflict, setEditConflict] = useState(false);
  const postDetail = usePostDetail(isUpdate ? (postProps?.publicId ?? '') : '');
  const appliedDetailFor = useRef<string | null>(null);

  // Categorias vêm das #hashtags do texto; sem hashtag válida o
  // back usa a categoria base "Geral" (criação) ou mantém (edição).

  useEffect(() => {
    if (isUpdate && postProps) {
      setPost(postProps);
      const initial = initialComposerImages(postProps);
      setGallery(initial);
      setHasLegacyCover(initial.some((image) => image.origin === 'legacy'));
      setSelectedIndex(0);
      setEditVersion(postProps.version);
      setEditConflict(false);
      appliedDetailFor.current = null;
    }
  }, [postProps, isUpdate]);

  // Detalhe fresco ao abrir a edição: conteúdo, galeria e versão
  // atuais (o card do feed pode estar defasado). Aplica uma vez por
  // abertura; refetch posterior (o do conflito) só lê a versão.
  useEffect(() => {
    const detail = postDetail.data;
    if (!isUpdate || !detail || !postProps?.publicId) return;
    if (appliedDetailFor.current === postProps.publicId) return;
    appliedDetailFor.current = postProps.publicId;
    setPost(detail);
    const initial = initialComposerImages(detail);
    setGallery(initial);
    setHasLegacyCover(initial.some((image) => image.origin === 'legacy'));
    setSelectedIndex(0);
    setEditVersion(detail.version);
  }, [postDetail.data, isUpdate, postProps?.publicId]);

  function onChange(
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    const { name, value } = event.target;
    setPost((current) => ({ ...current, [name]: value }));
    if (name === 'content' && !emailConfirmationPending) {
      setErrors(null);
    }
  }

  /**
   * Anexa arquivos à galeria (botão Foto e tile "+" da faixa), até o
   * teto de 5: o que passa do teto nem entra na lista. GIF passa
   * pelos limites dele (5MB/1600px) antes de entrar.
   */
  const handleAddFiles = async (files: FileList | File[]) => {
    const room = MAX_POST_IMAGES - gallery.length;
    if (room <= 0) return;
    const accepted: ComposerImage[] = [];
    for (const file of Array.from(files).slice(0, room)) {
      try {
        await assertGifWithinLimits(file);
        const url = await readFileAsDataUrl(file);
        accepted.push(composerImageFromFile(file, url));
      } catch (error) {
        setErrors(error instanceof Error ? error.message : MESSAGES.error);
      }
    }
    if (accepted.length > 0) {
      const firstNewIndex = gallery.length;
      setGallery((current) => [...current, ...accepted]);
      setSelectedIndex(firstNewIndex);
    }
  };

  const imageHandler = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      void handleAddFiles(event.target.files);
    }
  };

  // Arrastar/soltar e colar entram pela mesma porta do seletor
  // de arquivos (#638).
  useWindowFileDropGuard();
  const postDrop = useFileDrop((files) => {
    void handleAddFiles(files);
  });

  const handleRemoveAt = (index: number) => {
    const next = gallery.filter((_, i) => i !== index);
    setGallery(next);
    setSelectedIndex((selected) =>
      selectionAfterRemoval(selected, index, next.length),
    );
  };

  const handleReorder = (from: number, to: number) => {
    setGallery((current) => moveItem(current, from, to));
    setSelectedIndex((selected) => selectionAfterMove(selected, from, to));
  };

  const handleCropChange = (crop: CardCrop) => {
    setGallery((current) =>
      current.map((image, index) =>
        index === selectedIndex ? { ...image, crop } : image,
      ),
    );
  };

  function handleApiError(error: unknown) {
    const status = getApiStatus(error);
    const fieldErrors = getApiFieldErrors(error);
    if (isEditConflictError(error)) {
      // A publicação mudou em outro lugar (#665): o modal fica
      // aberto com o texto digitado; recarrega só a versão para o
      // próximo salvar e avisa inline.
      setEditConflict(true);
      void postDetail.refetch().then((result) => {
        if (result.data?.version !== undefined) {
          setEditVersion(result.data.version);
        }
      });
    } else if (isEmailConfirmationError(error)) {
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

  /**
   * Sobe as fotos novas em sequência, na ordem da faixa: a ordem de
   * chegada no back já é a ordem escolhida, sem chamada de reordem
   * na criação. Falha de um arquivo não perde os outros.
   */
  async function uploadNewImages(
    postId: string,
    items: ComposerImage[],
  ): Promise<{ createdIds: Map<string, string>; failures: number }> {
    const createdIds = new Map<string, string>();
    let failures = 0;
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.file) continue;
      setLoadingText(
        items.length > 1
          ? `Enviando foto ${index + 1} de ${items.length}`
          : 'Processando imagem',
      );
      try {
        const response = await addPostImageMutation.mutateAsync({
          postId,
          image: item.file,
        });
        if (response.status !== 201 || !response.data?.publicId) {
          throw new Error('Upload de imagem não confirmado.');
        }
        createdIds.set(item.key, response.data.publicId);
      } catch {
        failures += 1;
      }
    }
    return { createdIds, failures };
  }

  /** Salva ajustes de recorte um a um; false se algum falhar. */
  async function saveCrops(
    postId: string,
    targets: Array<{ imageId: string; crop: CardCrop }>,
  ): Promise<boolean> {
    let saved = true;
    for (const target of targets) {
      try {
        await updatePostImageCropMutation.mutateAsync({
          postId,
          imageId: target.imageId,
          crop: {
            imageFocusX: target.crop.focusX,
            imageFocusY: target.crop.focusY,
            imageScale: target.crop.scale,
          },
        });
      } catch {
        saved = false;
      }
    }
    return saved;
  }

  async function submitCreate() {
    window.scrollTo(0, 0);
    const response = await createPostMutation.mutateAsync({
      ...post,
      categoriesId: [],
    });
    if (response.status !== 201) return;
    const newItems = gallery.filter((image) => image.origin === 'new');
    if (newItems.length === 0) {
      showToast(MESSAGES.create, true);
      toggle();
      return;
    }
    const postId = createdPostId(response);
    if (postId === null) {
      // O post já existe: falha de imagem não pode parecer que a
      // publicação inteira falhou.
      showToast(MESSAGES.imageFailedAfterCreate, false);
      toggle();
      toggleUpdated?.();
      return;
    }
    const { createdIds, failures } = await uploadNewImages(postId, newItems);
    if (failures > 0) {
      showToast(MESSAGES.imageFailedAfterCreate, false);
      toggle();
      toggleUpdated?.();
      return;
    }
    const cropTargets = newItems
      .filter((image) => !sameCrop(image.crop, CARD_CROP_DEFAULT))
      .map((image) => ({
        imageId: createdIds.get(image.key) ?? '',
        crop: image.crop,
      }))
      .filter((target) => target.imageId !== '');
    const cropsSaved = await saveCrops(postId, cropTargets);
    showToast(
      cropsSaved ? MESSAGES.create : MESSAGES.cropFailedAfterSave,
      cropsSaved,
    );
    toggle();
    toggleUpdated?.();
  }

  /**
   * Edição de post antigo sem galeria carregada (#522): a capa
   * legada sai pelo fluxo de imagem única e as fotos novas sobem
   * pela galeria.
   */
  async function syncLegacyCoverOnUpdate(id: string) {
    const legacyKept = gallery.some((image) => image.origin === 'legacy');
    const newItems = gallery.filter((image) => image.origin === 'new');
    if (!legacyKept && newItems.length === 0) {
      await deletePostImageMutation.mutateAsync(id);
      return;
    }
    if (newItems.length > 0) {
      const { failures } = await uploadNewImages(id, newItems);
      if (!legacyKept) {
        // Limpeza best-effort, como na #522: se falhar, a troca se
        // completa numa próxima edição.
        try {
          await deletePostImageMutation.mutateAsync(id);
        } catch {
          // A foto nova já subiu; a capa antiga sai na próxima edição.
        }
      }
      if (failures > 0) {
        showToast(MESSAGES.imageFailedAfterUpdate, false);
        toggle();
        toggleUpdated?.();
        return;
      }
    }
    showToast(MESSAGES.update, true);
    toggle();
    toggleUpdated?.();
  }

  /**
   * Sincroniza a galeria na edição (#560): remoções primeiro (libera
   * o teto e o conjunto exato da reordem), uploads em sequência,
   * uma reordem com o conjunto final se a ordem mudou e, por fim,
   * os ajustes de recorte que mudaram.
   */
  async function syncGalleryOnUpdate(id: string) {
    const initialSavedIds = (postProps?.images ?? []).map(
      (image) => image.publicId,
    );
    const savedItems = gallery.filter((image) => image.origin === 'saved');
    const newItems = gallery.filter((image) => image.origin === 'new');
    const keptIds = savedItems
      .map((image) => image.publicId)
      .filter((imageId): imageId is string => imageId !== undefined);
    const removedIds = initialSavedIds.filter(
      (imageId) => !keptIds.includes(imageId),
    );

    let syncFailed = false;
    for (const imageId of removedIds) {
      try {
        await removePostImageMutation.mutateAsync({ postId: id, imageId });
      } catch {
        syncFailed = true;
      }
    }

    let createdIds = new Map<string, string>();
    if (!syncFailed && newItems.length > 0) {
      const uploaded = await uploadNewImages(id, newItems);
      createdIds = uploaded.createdIds;
      if (uploaded.failures > 0) syncFailed = true;
    }

    if (!syncFailed) {
      const desiredOrder = gallery
        .map((image) =>
          image.origin === 'saved' ? image.publicId : createdIds.get(image.key),
        )
        .filter((imageId): imageId is string => imageId !== undefined);
      const serverOrder = [
        ...initialSavedIds.filter((imageId) => keptIds.includes(imageId)),
        ...newItems
          .map((image) => createdIds.get(image.key))
          .filter((imageId): imageId is string => imageId !== undefined),
      ];
      if (
        desiredOrder.length === serverOrder.length &&
        desiredOrder.some((imageId, index) => imageId !== serverOrder[index])
      ) {
        try {
          await reorderPostImagesMutation.mutateAsync({
            postId: id,
            imageIds: desiredOrder,
          });
        } catch {
          syncFailed = true;
        }
      }
    }

    if (!syncFailed) {
      const cropTargets = [
        ...savedItems
          .filter((image) => !sameCrop(image.crop, image.savedCrop))
          .map((image) => ({
            imageId: image.publicId ?? '',
            crop: image.crop,
          })),
        ...newItems
          .filter((image) => !sameCrop(image.crop, CARD_CROP_DEFAULT))
          .map((image) => ({
            imageId: createdIds.get(image.key) ?? '',
            crop: image.crop,
          })),
      ].filter((target) => target.imageId !== '');
      const cropsSaved = await saveCrops(id, cropTargets);
      if (!cropsSaved) {
        showToast(MESSAGES.cropFailedAfterSave, false);
        toggle();
        toggleUpdated?.();
        return;
      }
    }

    if (syncFailed) {
      showToast(MESSAGES.imageFailedAfterUpdate, false);
      toggle();
      toggleUpdated?.();
      return;
    }
    showToast(MESSAGES.update, true);
    toggle();
    toggleUpdated?.();
  }

  async function submitUpdate() {
    const id = postProps?.publicId;
    if (id === undefined) {
      throw new Error('Publicação sem id para edição.');
    }
    const response = await updatePostMutation.mutateAsync({
      id,
      post: {
        ...post,
        categoriesId: [],
        ...(editVersion !== undefined ? { version: editVersion } : {}),
      },
    });
    if (response.status !== 200) return;
    const savedVersion = (response.data as Post | undefined)?.version;
    if (savedVersion !== undefined) {
      setEditVersion(savedVersion);
    }
    if (hasLegacyCover) {
      await syncLegacyCoverOnUpdate(id);
    } else {
      await syncGalleryOnUpdate(id);
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setEditConflict(false);
    setLoading(true);
    try {
      if (isUpdate) {
        await submitUpdate();
      } else {
        await submitCreate();
      }
    } catch (error) {
      handleApiError(error);
    } finally {
      setLoading(false);
    }
  };

  const selectedImage = gallery[selectedIndex];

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
        {...postDrop.handlers}
      >
        {postDrop.dragging && <DropOverlay />}
        <EditorHeader
          isUpdate={isUpdate}
          user={user}
          title={post.title}
          onToggle={toggle}
          onChange={onChange}
        >
          {selectedImage && (
            <Styled.ImagePreviewSlot>
              <ImagePreview
                imagePreview={selectedImage.url}
                crop={selectedImage.crop}
                onCrop={handleCropChange}
                onRemove={() => handleRemoveAt(selectedIndex)}
              />
              <GalleryStrip
                images={gallery}
                selectedIndex={selectedIndex}
                onSelect={setSelectedIndex}
                onRemove={handleRemoveAt}
                onReorder={handleReorder}
                onAddFiles={(files) => void handleAddFiles(files)}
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
          {editConflict && (
            <Styled.ErrorBox>
              <Styled.ErrorMessage role="alert">
                {MESSAGES.editConflict}
              </Styled.ErrorMessage>
            </Styled.ErrorBox>
          )}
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
