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

import {
  EMAIL_CONFIRMATION_MESSAGES,
  useAuth,
  useResendConfirmationEmail,
} from '../../../auth';
import { assertGifWithinLimits } from '../../../../shared/lib/gif-image';
import { richTextPlainText } from '../../../../shared/rich-text/rich-text';
import { useCategories } from '../../hooks/useFeed';
import { usePostDetail } from '../../hooks/usePostDetail';
import {
  useAddPostImage,
  useCreatePost,
  useDeletePostImage,
  useRemovePostImage,
  useReorderPostImages,
  useUpdatePost,
  useUpdatePostImageFrame,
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
  selectionAfterMove,
  selectionAfterRemoval,
  type ComposerImage,
} from './composer-images';
import { EditorHeader } from './EditorHeader';
import { AttachEditor } from '../../../../shared/ui/AttachEditor';
import type { BurnResult } from '../../../../shared/ui/AttachEditor/burn';
import { FrameEditor } from './FrameEditor';
import { ImagePreview } from './ImagePreview';
import {
  imageFramesEqual,
  type ImageFrame,
} from '../PostComponent/feed-image-frame';
import { GalleryStrip } from './GalleryStrip';
import { EditorFooter } from './EditorFooter';
import { ErrorNotice } from './ErrorNotice';
import {
  ViewVisibilityPanel,
  type ViewVisibilityValue,
} from '../ViewVisibility';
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

/** GIF não entra no editor de anexar (viraria foto parada):
    publica animado, como está. */
const isGifImage = (image: ComposerImage) =>
  image.file?.type === 'image/gif' ||
  image.url.startsWith('data:image/gif') ||
  /\.gif($|\?)/i.test(image.url);

/** PNG mantém PNG na queima do editor de anexar. */
const isPngImage = (image: ComposerImage) =>
  image.file?.type === 'image/png' || image.url.startsWith('data:image/png');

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
  const deletePostImageMutation = useDeletePostImage();
  const updateImageFrameMutation = useUpdatePostImageFrame();
  const resendConfirmationMutation = useResendConfirmationEmail();
  const dialogRef = useDialogFocus<HTMLDivElement>(toggle);
  const [errors, setErrors] = useState<string | null>(null);
  // Aviso amarelo da publicação vazia (#1042): estado próprio,
  // fora do canal de erro — publicar vazio não é erro, é aviso, e
  // some a qualquer alteração do formulário.
  const [emptyWarning, setEmptyWarning] = useState(false);
  const [emailConfirmationPending, setEmailConfirmationPending] =
    useState(false);
  const [resendState, setResendState] = useState<'idle' | 'sending' | 'sent'>(
    'idle',
  );
  const [isLoading, setLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('processando');
  // Galeria em edição (#560): até 5 fotos; a selecionada é a que
  // aparece na prévia grande. O ajuste de exibição de cada foto
  // (#1014) mora nela (frame x savedFrame, em composer-images).
  const [gallery, setGallery] = useState<ComposerImage[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  // Foto com o editor de ajuste aberto (#1014), ancorada pela
  // chave estável dela na galeria.
  const [frameEditorKey, setFrameEditorKey] = useState<string | null>(null);
  // Sessão do editor de anexar (fluxo do LinkedIn, proposta de
  // 2026-12-28): abre ao anexar (mode 'attach', com as fotos
  // recém-chegadas; o "Avançar" as joga na galeria já queimadas
  // e o fechar descarta) e pelo botão Editar da prévia (mode
  // 'edit', com a galeria inteira, começando na foto visível; o
  // "Avançar" troca os arquivos editados).
  const [attachSession, setAttachSession] = useState<{
    items: ComposerImage[];
    mode: 'attach' | 'edit';
    startIndex: number;
  } | null>(null);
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
  // Painel de visibilidade do contador (#853): a escolha mora no
  // próprio `post` (viewCountVisibilityOverride) e salva junto.
  const [showViewPanel, setShowViewPanel] = useState(false);
  const postDetail = usePostDetail(isUpdate ? (postProps?.publicId ?? '') : '');
  const appliedDetailFor = useRef<string | null>(null);
  // Inicialização da edição (#1020): o estado nasce do postProps e
  // é refinado pelo detalhe fresco uma vez por abertura. Depois
  // que o usuário mexe em qualquer campo, chegada tardia nenhuma
  // (o detalhe resolvendo, uma nova identidade do post na tela)
  // pode reinicializar por cima: no celular, onde o detalhe demora
  // a voltar, era isso que apagava o ajuste de foto não salvo — o
  // salvar comparava "sem mudança" e o PATCH do frame nunca saía.
  const initializedForRef = useRef<string | null>(null);
  const userEditedRef = useRef(false);
  // Versão de partida da edição (a do cartão atrás do modal): é
  // contra ela que o detalhe tardio é comparado para saber se o
  // post mudou em outro lugar durante a abertura (#1029).
  const initialVersionRef = useRef<number | undefined>(undefined);
  // Progresso do envio entre tentativas (#790): quando a imagem
  // falha, o modal fica aberto e salvar de novo retoma de onde
  // parou — o post criado não é duplicado, a remoção confirmada
  // não se repete e a foto enviada não sobe duas vezes.
  const createdPostIdRef = useRef<string | null>(null);
  const uploadedByKeyRef = useRef(new Map<string, string>());
  const removedImageIdsRef = useRef(new Set<string>());

  // Categorias vêm das #hashtags do texto; sem hashtag válida o
  // back usa a categoria base "Geral" (criação) ou mantém (edição).

  useEffect(() => {
    if (!isUpdate || !postProps) return;
    // Uma inicialização por post nesta abertura: a tela atrás pode
    // entregar o mesmo post com outra identidade (refetch do feed
    // ou do detalhe) sem que nada tenha mudado para a edição.
    if (initializedForRef.current === (postProps.publicId ?? null)) return;
    initializedForRef.current = postProps.publicId ?? null;
    userEditedRef.current = false;
    setPost(postProps);
    const initial = initialComposerImages(postProps);
    setGallery(initial);
    setHasLegacyCover(initial.some((image) => image.origin === 'legacy'));
    setSelectedIndex(0);
    setEditVersion(postProps.version);
    initialVersionRef.current = postProps.version;
    setEditConflict(false);
    appliedDetailFor.current = null;
  }, [postProps, isUpdate]);

  // Detalhe fresco ao abrir a edição: conteúdo, galeria e versão
  // atuais (o card do feed pode estar defasado). Aplica uma vez por
  // abertura; com edição em curso, o detalhe tardio só atualiza a
  // versão do locking otimista — nunca o conteúdo que o usuário já
  // mexeu (#1020). Se a versão dele diverge da de partida, o post
  // mudou em outro lugar durante a abertura: a versão nova vale
  // para o próximo salvar, mas o autor é avisado do conflito,
  // como no caminho do 409 (#665, #1029). Refetch posterior (o do
  // conflito) também só lê a versão.
  useEffect(() => {
    const detail = postDetail.data;
    if (!isUpdate || !detail || !postProps?.publicId) return;
    if (appliedDetailFor.current === postProps.publicId) return;
    appliedDetailFor.current = postProps.publicId;
    if (userEditedRef.current) {
      // Sem versão de partida não há divergência a apontar: o
      // cartão do feed não carrega a versão (a API só a devolve no
      // detalhe do autor e na resposta do update, #665), então o
      // primeiro detalhe fresco É a versão de partida (#1193).
      // Comparar com undefined marcava conflito falso em todo post
      // editado antes de o detalhe chegar.
      if (
        initialVersionRef.current !== undefined &&
        detail.version !== initialVersionRef.current
      ) {
        setEditConflict(true);
      }
      setEditVersion(detail.version);
      initialVersionRef.current = detail.version;
      return;
    }
    setPost(detail);
    const initial = initialComposerImages(detail);
    setGallery(initial);
    setHasLegacyCover(initial.some((image) => image.origin === 'legacy'));
    setSelectedIndex(0);
    setEditVersion(detail.version);
    initialVersionRef.current = detail.version;
  }, [postDetail.data, isUpdate, postProps?.publicId]);

  function onChange(
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    userEditedRef.current = true;
    setEmptyWarning(false);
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
    // Na edição, as fotos são intocáveis (decisão de 2027-01-01,
    // #1020): não entra foto nova por nenhum caminho (botão, faixa,
    // colar ou arrastar). Mudar as fotos é apagar o post e criar
    // outro.
    if (isUpdate) return;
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
      // Fluxo do LinkedIn (proposta de 2026-12-28): anexar abre
      // o editor na hora, com as fotos recém-chegadas; elas só
      // entram na galeria no "Avançar", já queimadas. Fechar o
      // editor descarta o anexo.
      setAttachSession({ items: accepted, mode: 'attach', startIndex: 0 });
    }
  };

  // Editor de anexar: o "Avançar" devolve os arquivos já
  // queimados (mapa por chave); foto fora do mapa segue como
  // está (sem edição, ou GIF). No anexo, as fotos entram na
  // galeria só aqui; na reedição pelo botão Editar, os arquivos
  // da galeria são trocados pelos novos.
  const applyBurned = (
    items: ComposerImage[],
    burned: Map<string, BurnResult>,
  ): ComposerImage[] =>
    items.map((image) => {
      const result = burned.get(image.key);
      return result
        ? { ...image, file: result.file, url: result.dataUrl }
        : image;
    });

  const handleAttachDone = (burned: Map<string, BurnResult>) => {
    if (!attachSession) return;
    userEditedRef.current = true;
    setEmptyWarning(false);
    if (attachSession.mode === 'attach') {
      const firstNewIndex = gallery.length;
      setGallery((current) => [
        ...current,
        ...applyBurned(attachSession.items, burned),
      ]);
      setSelectedIndex(firstNewIndex);
    } else {
      setGallery((current) => applyBurned(current, burned));
    }
    setAttachSession(null);
  };

  const openAttachEditor = () => {
    if (gallery.length === 0) return;
    setAttachSession({
      items: gallery,
      mode: 'edit',
      startIndex: selectedIndex,
    });
  };

  const imageHandler = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      void handleAddFiles(event.target.files);
    }
  };

  // Arrastar/soltar e colar entram pela mesma porta do seletor
  // de arquivos (#638); o campo de texto entrega os arquivos da
  // própria inserção pelo onPasteFiles (#968).
  useWindowFileDropGuard();
  const postDrop = useFileDrop((files) => {
    void handleAddFiles(files);
  });

  const handleRemoveAt = (index: number) => {
    userEditedRef.current = true;
    setEmptyWarning(false);
    const next = gallery.filter((_, i) => i !== index);
    setGallery(next);
    setSelectedIndex((selected) =>
      selectionAfterRemoval(selected, index, next.length),
    );
  };

  const handleReorder = (from: number, to: number) => {
    userEditedRef.current = true;
    setGallery((current) => moveItem(current, from, to));
    setSelectedIndex((selected) => selectionAfterMove(selected, from, to));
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
      // O texto é o da ação de publicar (#1068), não a mensagem
      // genérica do servidor.
      setErrors(EMAIL_CONFIRMATION_MESSAGES.publish);
      setEmailConfirmationPending(true);
      setResendState('idle');
    } else if (status === 422 && fieldErrors.length > 0) {
      setErrors(fieldErrors[0].message);
    } else if (status === 401) {
      // Sessão inválida/expirada: o cliente HTTP encerra a sessão e
      // volta ao login. 403 é falta de permissão, não desloga (#50).
    } else {
      // Inclusive o 500 (#790): o modal fica aberto com o erro
      // inline, em vez de fechar com toast.
      setErrors(getApiErrorMessage(error, MESSAGES.error));
    }
  }

  async function handleResendConfirmation() {
    if (resendState !== 'idle') return;
    setResendState('sending');
    try {
      await resendConfirmationMutation.mutateAsync();
      // Sem toast (#790): o próprio botão anuncia o reenvio
      // ("E-mail de confirmação reenviado"), como no aviso da #788.
      setResendState('sent');
    } catch {
      // Falha volta o botão ao estado inicial, pronto para tentar
      // de novo — sem toast, como no sucesso.
      setResendState('idle');
    }
  }

  /**
   * Sobe as fotos novas em sequência, na ordem da faixa: a ordem de
   * chegada no back já é a ordem escolhida, sem chamada de reordem
   * na criação. Falha de um arquivo não perde os outros. Cada envio
   * confirmado é registrado (`uploadedByKeyRef`) e a foto vira
   * `saved` na galeria: se o modal ficar aberto por uma falha
   * (#790), salvar de novo só envia o que falta.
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
        uploadedByKeyRef.current.set(item.key, response.data.publicId);
      } catch {
        failures += 1;
      }
    }
    if (createdIds.size > 0) {
      setGallery((current) =>
        current.map((image) => {
          const uploadedId = uploadedByKeyRef.current.get(image.key);
          return uploadedId && image.origin === 'new'
            ? {
                ...image,
                origin: 'saved' as const,
                publicId: uploadedId,
                file: undefined,
              }
            : image;
        }),
      );
    }
    return { createdIds, failures };
  }

  /**
   * Aplica os ajustes de exibição pendentes (#1014): uma chamada
   * ao PATCH do frame por foto cujo `frame` difere do `savedFrame`
   * — depois do upload e da reordenação, quando toda foto ajustada
   * já tem publicId. Ajuste confirmado vira o novo `savedFrame`:
   * salvar de novo (retomada da #790) não repete a chamada. A capa
   * legada não tem linha na galeria para endereçar e é pulada.
   * Devolve quantos ajustes falharam.
   */
  async function applyAdjustedFrames(
    postId: string,
    items: ComposerImage[],
  ): Promise<number> {
    let failures = 0;
    for (const item of items) {
      if (item.origin === 'legacy') continue;
      if (imageFramesEqual(item.frame, item.savedFrame)) continue;
      const imageId = item.publicId ?? uploadedByKeyRef.current.get(item.key);
      if (!imageId) continue;
      try {
        const response = await updateImageFrameMutation.mutateAsync({
          postId,
          imageId,
          frame: {
            focusX: item.frame.focusX,
            focusY: item.frame.focusY,
            scale: item.frame.scale,
            detailCrop: item.frame.detailCrop,
          },
        });
        if (response.status !== 200) {
          throw new Error('Ajuste de imagem não confirmado.');
        }
        const applied = item.frame;
        setGallery((current) =>
          current.map((image) =>
            image.key === item.key ? { ...image, savedFrame: applied } : image,
          ),
        );
      } catch {
        failures += 1;
      }
    }
    return failures;
  }

  async function submitCreate() {
    window.scrollTo(0, 0);
    // Numa nova tentativa após falha de imagem (#790), o post já
    // existe: criar de novo duplicaria a publicação. Só as imagens
    // pendentes são enviadas.
    const resumedPostId = createdPostIdRef.current;
    let postId = resumedPostId;
    if (postId === null) {
      const response = await createPostMutation.mutateAsync({
        ...post,
        categoriesId: [],
      });
      if (response.status !== 201) return;
      postId = createdPostId(response);
      if (postId === null) {
        // O post já existe, mas sem o id não há como endereçar as
        // imagens nem reter o modal (reenviar duplicaria): fecha
        // como antes, sem toast.
        toggle();
        toggleUpdated?.();
        return;
      }
      createdPostIdRef.current = postId;
    }
    const newItems = gallery.filter((image) => image.origin === 'new');
    if (newItems.length > 0) {
      const { failures } = await uploadNewImages(postId, newItems);
      // O post já está no feed, com as fotos que subiram: atualiza
      // atrás do modal, feche ele ou não.
      toggleUpdated?.();
      if (failures > 0) {
        // Erro inline no modal aberto (#790): o post só é dado como
        // pronto quando a imagem confirma; salvar de novo envia só
        // as pendentes.
        setErrors(MESSAGES.imageFailedAfterCreate);
        return;
      }
    }
    // Ajustes de exibição (#1014) entram depois dos uploads, com
    // a foto já endereçável pelo publicId dela.
    const frameFailures = await applyAdjustedFrames(postId, gallery);
    if (frameFailures > 0) {
      setErrors(MESSAGES.frameFailedAfterCreate);
      toggleUpdated?.();
      return;
    }
    toggle();
    // Na retomada sem foto nova, fotos/ajustes já subiram numa
    // tentativa anterior: atualiza o feed atrás, como no caminho
    // com imagens.
    if (resumedPostId !== null && newItems.length === 0) toggleUpdated?.();
  }

  /**
   * Edição de post antigo sem galeria carregada (#522): a capa
   * legada sai pelo fluxo de imagem única e as fotos novas sobem
   * pela galeria. Retorna false quando alguma imagem falhou: o
   * modal fica aberto com o erro inline (#790) e salvar de novo
   * retoma — as fotos enviadas já viraram `saved`.
   */
  async function syncLegacyCoverOnUpdate(id: string): Promise<boolean> {
    const legacyKept = gallery.some((image) => image.origin === 'legacy');
    const newItems = gallery.filter((image) => image.origin === 'new');
    if (!legacyKept && newItems.length === 0) {
      await deletePostImageMutation.mutateAsync(id);
      return true;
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
      if (failures > 0) return false;
    }
    return true;
  }

  /**
   * Sincroniza a galeria na edição (#560): remoções primeiro (libera
   * o teto e o conjunto exato da reordem), uploads em sequência,
   * uma reordem com o conjunto final se a ordem mudou. Retorna
   * false quando algo falhou: o modal fica aberto com o erro
   * inline (#790) e salvar de novo retoma do progresso registrado
   * (remoções confirmadas não se repetem; fotos enviadas viraram
   * `saved` e não sobem de novo).
   */
  async function syncGalleryOnUpdate(id: string): Promise<boolean> {
    const initialSavedIds = (postProps?.images ?? []).map(
      (image) => image.publicId,
    );
    const savedItems = gallery.filter((image) => image.origin === 'saved');
    const newItems = gallery.filter((image) => image.origin === 'new');
    const keptIds = savedItems
      .map((image) => image.publicId)
      .filter((imageId): imageId is string => imageId !== undefined);
    // Candidatas a sair: as salvas na abertura e as enviadas numa
    // tentativa anterior deste mesmo modal, menos as que ficaram
    // e as cuja remoção já foi confirmada.
    const removableIds = [
      ...initialSavedIds,
      ...uploadedByKeyRef.current.values(),
    ];
    const removedIds = removableIds.filter(
      (imageId) =>
        !keptIds.includes(imageId) && !removedImageIdsRef.current.has(imageId),
    );

    let syncFailed = false;
    for (const imageId of removedIds) {
      try {
        await removePostImageMutation.mutateAsync({ postId: id, imageId });
        removedImageIdsRef.current.add(imageId);
      } catch {
        syncFailed = true;
      }
    }

    if (!syncFailed && newItems.length > 0) {
      const uploaded = await uploadNewImages(id, newItems);
      if (uploaded.failures > 0) syncFailed = true;
    }

    if (!syncFailed) {
      const desiredOrder = gallery
        .map((image) =>
          image.origin === 'saved'
            ? image.publicId
            : uploadedByKeyRef.current.get(image.key),
        )
        .filter((imageId): imageId is string => imageId !== undefined);
      const serverOrder = [
        ...initialSavedIds.filter((imageId) => keptIds.includes(imageId)),
        ...uploadedByKeyRef.current.values(),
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

    return !syncFailed;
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
    const synced = hasLegacyCover
      ? await syncLegacyCoverOnUpdate(id)
      : await syncGalleryOnUpdate(id);
    if (!synced) {
      // Erro inline no modal aberto (#790): as alterações de texto
      // já salvaram; salvar de novo retoma só a sincronização das
      // imagens, do progresso já confirmado.
      setErrors(MESSAGES.imageFailedAfterUpdate);
      return;
    }
    // Ajustes de exibição (#1014) entram depois da sincronização
    // (remoções, uploads e reordenação), com a galeria final no ar.
    const frameFailures = await applyAdjustedFrames(id, gallery);
    if (frameFailures > 0) {
      setErrors(MESSAGES.frameFailedAfterUpdate);
      return;
    }
    toggle();
    toggleUpdated?.();
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Publicação totalmente vazia não sai do front (#1042): sem
    // título, sem texto e sem foto é aviso amarelo, sem chamada —
    // foto sozinha pode, texto sozinho pode, título sozinho pode.
    const isEmptyPost =
      post.title.trim() === '' &&
      richTextPlainText(post.content).length === 0 &&
      gallery.length === 0;
    if (isEmptyPost) {
      setEmptyWarning(true);
      return;
    }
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

  // Estado do contador neste post (#853): o rótulo da linha reflete
  // o override do post; sem override, ele segue o padrão da conta.
  const viewOverride: ViewVisibilityValue =
    post.viewCountVisibilityOverride ?? null;
  const accountViewDefault = user?.viewCountVisibility ?? 'ONLY_AUTHOR';
  const viewOverrideLabel =
    viewOverride === 'PUBLIC'
      ? 'Mostrar neste post'
      : viewOverride === 'ONLY_AUTHOR'
        ? 'Ocultar neste post'
        : 'Padrão da conta';
  const effectiveViewVisibility = viewOverride ?? accountViewDefault;

  const selectedImage = gallery[selectedIndex];

  // Foto com o editor de ajuste aberto (#1014); o "Pronto" grava
  // o ajuste nela (frame), e o salvar compara com o savedFrame.
  const frameEditorImage = frameEditorKey
    ? (gallery.find((image) => image.key === frameEditorKey) ?? null)
    : null;

  const handleFrameDone = (frame: ImageFrame) => {
    userEditedRef.current = true;
    setGallery((current) =>
      current.map((image) =>
        image.key === frameEditorKey ? { ...image, frame } : image,
      ),
    );
    setFrameEditorKey(null);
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
        {...postDrop.handlers}
      >
        {postDrop.dragging && <DropOverlay />}
        <EditorHeader
          isUpdate={isUpdate}
          user={user}
          title={post.title}
          viewLabel={viewOverrideLabel}
          viewPublic={effectiveViewVisibility === 'PUBLIC'}
          onOpenViewPanel={() => setShowViewPanel(true)}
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
              value={post.content ?? ''}
              maxLength={1500}
              rows={5}
              variant="plain"
              showCharCounter
              onPasteFiles={(files) => void handleAddFiles(files)}
              onChange={(content) => {
                userEditedRef.current = true;
                setEmptyWarning(false);
                setPost((current) => ({ ...current, content }));
                if (!emailConfirmationPending) setErrors(null);
              }}
            />
          </Suspense>
          {selectedImage && (
            <Styled.ImagePreviewSlot>
              <ImagePreview
                imagePreview={selectedImage.url}
                frame={selectedImage.frame}
                onRemove={
                  isUpdate ? undefined : () => handleRemoveAt(selectedIndex)
                }
                onAdjust={
                  !isUpdate && selectedImage.origin !== 'legacy'
                    ? () => setFrameEditorKey(selectedImage.key)
                    : undefined
                }
                onEdit={
                  !isUpdate && selectedImage.origin !== 'legacy'
                    ? openAttachEditor
                    : undefined
                }
              />
              <GalleryStrip
                images={gallery}
                selectedIndex={selectedIndex}
                onSelect={setSelectedIndex}
                onRemove={handleRemoveAt}
                onReorder={handleReorder}
                onAddFiles={(files) => void handleAddFiles(files)}
                readOnly={isUpdate}
              />
            </Styled.ImagePreviewSlot>
          )}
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
          {emptyWarning && (
            <Styled.WarningNotice role="alert">
              {MESSAGES.emptyPost}
            </Styled.WarningNotice>
          )}

          <ViewVisibilityPanel
            isOpen={showViewPanel}
            value={viewOverride}
            accountDefault={accountViewDefault}
            onSelect={(next) => {
              userEditedRef.current = true;
              setPost((current) => ({
                ...current,
                viewCountVisibilityOverride: next,
              }));
              setShowViewPanel(false);
            }}
            onClose={() => setShowViewPanel(false)}
          />

          <EditorFooter
            isLoading={isLoading}
            loadingText={loadingText}
            isUpdate={isUpdate}
            onImageChange={imageHandler}
          />
        </Styled.PostForm>
      </Styled.ContainerModal>
      {frameEditorImage && (
        <FrameEditor
          imageUrl={frameEditorImage.url}
          initialFrame={frameEditorImage.frame}
          onDone={handleFrameDone}
          onClose={() => setFrameEditorKey(null)}
        />
      )}
      {attachSession && (
        <AttachEditor
          photos={attachSession.items.map((image) => ({
            key: image.key,
            url: image.url,
            isGif: isGifImage(image),
            isPng: isPngImage(image),
          }))}
          initialIndex={attachSession.startIndex}
          onDone={handleAttachDone}
          onClose={() => setAttachSession(null)}
        />
      )}
    </>,
    document.body,
  );
};
