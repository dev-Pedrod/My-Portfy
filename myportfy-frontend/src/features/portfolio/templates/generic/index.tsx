import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent as ReactDragEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  FaArrowDown,
  FaArrowLeft,
  FaAlignCenter,
  FaAlignJustify,
  FaAlignLeft,
  FaAlignRight,
  FaArrowUp,
  FaBolt,
  FaBookmark,
  FaCamera,
  FaCopy,
  FaCropAlt,
  FaCheck,
  FaComment,
  FaEye,
  FaEyeSlash,
  FaGripVertical,
  FaPencilAlt,
  FaPlus,
  FaRedoAlt,
  FaSave,
  FaShareAlt,
  FaTimes,
  FaTrashAlt,
  FaUndoAlt,
  FaUpload,
} from 'react-icons/fa';

import customization from '../../../../assets/images/customization.svg';
import logo from '../../../../assets/images/logo.svg';
import personalData from '../../../../assets/images/personal-data.svg';
import portfolioImg from '../../../../assets/images/portfolio.svg';
import { Loading } from '../../../../shared/ui/Loading';
import { useToast } from '../../../../shared/ui/toast';
import {
  useMyPortfolio,
  usePublicPortfolio,
  useSavePortfolio,
} from '../../hooks/usePortfolio';
import { useAuthStore } from '../../../auth';
import { usePortfolioDraftStore } from '../../store';
import {
  createMyPreset,
  deleteMyPreset,
  getMyPosts,
  getMyPresets,
  uploadPortfolioCardImage,
  uploadPortfolioLogo,
  uploadPortfolioPhoto,
  type MyPost,
  type MyPreset,
} from '../../api/portfolio';
import {
  PHOTO_LIMITS,
  PHOTO_SHAPES,
  clampPhotoValue,
  clearedPhotoAdjustment,
  hasPhotoAdjustment,
  photoAdjustmentStyle,
  resolvePhotoAdjustment,
  resolvePhotoRotation,
  resolvePhotoShape,
} from '../../photo';
import { imageSrcSet } from '../../../../shared/lib/image-variants';

// Editor de foto (recorte/formas/remover fundo) só entra no bundle
// quando aberto: quem só visita o portfólio não baixa esse código.
const PhotoEditor = lazy(() => import('../../components/PhotoEditor'));
// Biblioteca de seções prontas sob demanda: só o editor baixa, e só
// quando a aba Biblioteca é aberta.
const SectionLibrary = lazy(() => import('../../components/SectionLibrary'));
import type {
  Portfolio,
  PortfolioItem,
  PortfolioSection,
  SectionType,
} from '../../types';
import {
  getApiErrorMessage,
  getApiFieldErrors,
} from '../../../../shared/api/api-error';
import {
  PALETTE_PRESETS,
  PORTFOLIO_FONTS,
  loadPortfolioFonts,
  portfolioCssVars,
  resolvePortfolioTheme,
} from '../../theme';
import {
  PORTFOLIO_LIMITS,
  hasPortfolioFieldErrors,
  isHttpUrl,
  safeHttpUrl,
  validatePortfolioFields,
} from '../../validation';
import {
  SOCIAL_NETWORKS,
  isValidSocialUrl,
  normalizeSocialUrl,
  socialNetwork,
} from '../../social';
import { InlineEditableText } from '../../components/InlineEditableText';
import {
  BLOCK_DRAG_TYPE,
  MAX_ITEMS,
  MAX_SECTIONS,
  PRESET_DRAG_TYPE,
  blockById,
  sectionAsPreset,
  duplicateSection,
  insertSectionAt,
  moveSectionTo,
  presetById,
  type BlockPreset,
  type SectionPreset,
} from '../../library';
import { RichText } from '../../../../shared/rich-text/RichText';
import { richTextPlainText } from '../../../../shared/rich-text/rich-text';
import * as Styled from './styles';

const RichTextEditor = lazy(
  () => import('../../../../shared/rich-text/RichTextEditor'),
);

type GenericTemplateProps = {
  /**
   * `true` nas rotas de edição (/editor, /test): carrega e salva o
   * portfólio do usuário logado. Na rota pública /:username, somente
   * leitura, com os dados daquele usuário.
   */
  editable?: boolean;
};

const SECTION_LABELS: Record<SectionType, string> = {
  HERO: 'Início',
  ABOUT: 'Sobre',
  PROJECTS: 'Projetos',
  SKILLS: 'Habilidades',
  EXPERIENCE: 'Experiência',
  CONTACT: 'Contato',
  POSTS: 'Publicações',
  CUSTOM: 'Nova seção',
};

const ACCENTS = [
  { name: 'Verde-menta', value: '#5CEBAE' },
  { name: 'Menta claro', value: '#A0F3D0' },
  { name: 'Navy', value: '#101522' },
  { name: 'Carmesim', value: '#DC143C' },
  { name: 'Coral', value: '#FF8A7A' },
  { name: 'Ardósia', value: '#2F2E41' },
];

const FONTS = PORTFOLIO_FONTS;
const PROJECT_ART = [portfolioImg, personalData, customization];

const sectionKey = (section: PortfolioSection, index: number) =>
  `${section.type.toLowerCase()}-${section.id ?? index}`;

/**
 * Id de âncora da seção no portfólio público/editor: a primeira seção
 * de cada tipo ganha o id semântico (`pf-projects`, `pf-contact`...)
 * para os links do topo e os botões do hero rolarem até ela; seções
 * repetidas usam a chave única.
 */
const sectionAnchorId = (
  sections: PortfolioSection[],
  section: PortfolioSection,
  index: number,
) =>
  sections.slice(0, index).some((other) => other.type === section.type)
    ? `pf-${sectionKey(section, index)}`
    : `pf-${section.type.toLowerCase()}`;

const initials = (name: string | null) =>
  (name ?? '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || '?';

const isNotFound = (error: unknown) =>
  typeof error === 'object' &&
  error !== null &&
  'response' in error &&
  (error as { response?: { status?: number } }).response?.status === 404;

export const GenericTemplate = ({ editable = false }: GenericTemplateProps) => {
  const { username } = useParams();
  const location = useLocation();
  const sessionUsername = useAuthStore((state) => state.user?.username);
  const isOwner =
    !editable &&
    !!username &&
    !!sessionUsername &&
    sessionUsername.toLowerCase() === username.toLowerCase();
  const { showToast } = useToast();
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [preview, setPreview] = useState(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<string | null>(null);
  const [iconSearch, setIconSearch] = useState('');
  const dragItem = useRef<{ section: number; item: number } | null>(null);
  const [dirty, setDirty] = useState(false);
  // Último estado confirmado pelo servidor: é para ele que o
  // Descartar volta, sem depender de refetch.
  const savedSnapshot = useRef<Portfolio | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoEditorOpen, setPhotoEditorOpen] = useState(false);
  const cardImageInputRef = useRef<HTMLInputElement>(null);
  const cardImageTarget = useRef<{ section: number; item: number } | null>(
    null,
  );
  const [uploadingCardImage, setUploadingCardImage] = useState<string | null>(
    null,
  );
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [postSearch, setPostSearch] = useState('');
  const [myPosts, setMyPosts] = useState<MyPost[]>([]);
  const [postsLoading, setPostsLoading] = useState(false);
  const photoDrag = useRef<{
    startX: number;
    startY: number;
    positionX: number;
    positionY: number;
    width: number;
    height: number;
  } | null>(null);
  const initializedFor = useRef<string | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [myPresets, setMyPresets] = useState<MyPreset[]>([]);
  const touchSectionDrag = useRef<number | null>(null);
  const dragSectionIndex = useRef<number | null>(null);
  // Histórico de desfazer/refazer do editor (snapshots do portfólio).
  const portfolioRef = useRef<Portfolio | null>(null);
  const historyPast = useRef<Portfolio[]>([]);
  const historyFuture = useRef<Portfolio[]>([]);
  const lastHistoryAt = useRef(0);
  const [historyVersion, setHistoryVersion] = useState(0);

  const myQuery = useMyPortfolio(editable);
  const publicQuery = usePublicPortfolio(editable ? '' : (username ?? ''));
  const query = editable ? myQuery : publicQuery;
  const saveMutation = useSavePortfolio();
  const saving = saveMutation.isPending;
  const loading = query.isPending;
  const notFound = !editable && query.isError && isNotFound(query.error);
  const loadError = query.isError && !notFound;
  const load = () => query.refetch();

  // Inicializa o editor/página uma vez por portfólio carregado.
  // No editor, um rascunho salvo do mesmo dono é restaurado para
  // não perder edição ao fechar a aba.
  useEffect(() => {
    const data = query.data;
    if (!data) return;
    const key = `${editable ? 'me' : username}:${data.id ?? data.username ?? ''}`;
    if (initializedFor.current === key) return;
    initializedFor.current = key;
    savedSnapshot.current = data;
    historyPast.current = [];
    historyFuture.current = [];
    setHistoryVersion((version) => version + 1);
    if (editable) {
      const {
        owner,
        draft,
        base,
        dirty: draftDirty,
      } = usePortfolioDraftStore.getState();
      if (draft && draftDirty && owner === data.username) {
        // Rascunho só vale se partiu do estado atual do servidor.
        // Se o servidor mudou desde então (salvou em outra aba ou
        // sessão), o rascunho velho mascarava foto/contatos salvos:
        // descarta o rascunho e mostra o estado salvo.
        const baseMatches =
          base !== null && JSON.stringify(base) === JSON.stringify(data);
        if (baseMatches) {
          setPortfolio(draft);
          setDirty(true);
          return;
        }
        usePortfolioDraftStore.getState().clearDraft();
      }
    }
    setPortfolio(data);
    setDirty(false);
  }, [query.data, editable, username]);

  useEffect(() => {
    if (!editable || !libraryOpen) return;
    getMyPresets()
      .then(setMyPresets)
      .catch(() => setMyPresets([]));
  }, [editable, libraryOpen]);

  useEffect(() => {
    document.title = portfolio?.displayName
      ? `${portfolio.displayName} | MyPortfy`
      : 'Portfólio | MyPortfy';
  }, [portfolio?.displayName]);

  useEffect(() => {
    if (portfolio) {
      const theme = resolvePortfolioTheme(portfolio);
      loadPortfolioFonts([theme.headingFont, theme.bodyFont]);
    }
  }, [portfolio]);

  useEffect(() => {
    portfolioRef.current = portfolio;
  }, [portfolio]);

  const applyHistoryState = (next: Portfolio) => {
    setPortfolio(next);
    const isDirty =
      JSON.stringify(next) !== JSON.stringify(savedSnapshot.current);
    setDirty(isDirty);
    if (editable) {
      if (isDirty) {
        usePortfolioDraftStore
          .getState()
          .setDraft(next.username, next, true, savedSnapshot.current);
      } else {
        usePortfolioDraftStore.getState().clearDraft();
      }
    }
    setHistoryVersion((version) => version + 1);
  };

  const undo = useCallback(() => {
    const current = portfolioRef.current;
    const previous = historyPast.current.pop();
    if (!current || !previous) return;
    historyFuture.current.push(current);
    applyHistoryState(previous);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editable]);

  const redo = useCallback(() => {
    const current = portfolioRef.current;
    const next = historyFuture.current.pop();
    if (!current || !next) return;
    historyPast.current.push(current);
    applyHistoryState(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editable]);

  useEffect(() => {
    if (!editable) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      // Dentro de campo de texto, Ctrl+Z é do campo, não do editor.
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        undo();
      } else if (key === 'y' || (key === 'z' && event.shiftKey)) {
        event.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editable, undo, redo]);

  const update = (patch: Partial<Portfolio>, forceHistory = false) => {
    // Registra o estado anterior para desfazer, agrupando digitação
    // contínua num passo só (janela de 800 ms).
    const previous = portfolioRef.current;
    const now = Date.now();
    if (
      editable &&
      previous &&
      (forceHistory || now - lastHistoryAt.current > 800)
    ) {
      historyPast.current = [...historyPast.current.slice(-49), previous];
      historyFuture.current = [];
      lastHistoryAt.current = now;
      setHistoryVersion((version) => version + 1);
    }
    setPortfolio((current) => {
      if (!current) return current;
      const next = { ...current, ...patch };
      if (editable) {
        usePortfolioDraftStore
          .getState()
          .setDraft(next.username, next, true, savedSnapshot.current);
      }
      return next;
    });
    setDirty(true);
  };

  const updateSections = (sections: PortfolioSection[], structural = false) =>
    update(
      {
        sections: sections.map((section, index) => ({
          ...section,
          sortOrder: index,
          items: section.items.map((item, itemIndex) => ({
            ...item,
            sortOrder: itemIndex,
          })),
        })),
      },
      structural,
    );

  const patchSection = (index: number, patch: Partial<PortfolioSection>) => {
    if (!portfolio) return;
    updateSections(
      portfolio.sections.map((section, i) =>
        i === index ? { ...section, ...patch } : section,
      ),
    );
  };

  const patchItem = (
    sectionIndex: number,
    itemIndex: number,
    patch: Partial<PortfolioItem>,
  ) => {
    if (!portfolio) return;
    const section = portfolio.sections[sectionIndex];
    patchSection(sectionIndex, {
      items: section.items.map((item, i) =>
        i === itemIndex ? { ...item, ...patch } : item,
      ),
    });
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    if (!portfolio) return;
    const target = index + direction;
    if (target < 0 || target >= portfolio.sections.length) return;
    const sections = [...portfolio.sections];
    [sections[index], sections[target]] = [sections[target], sections[index]];
    updateSections(sections, true);
  };

  const addSection = () => {
    if (!portfolio) return;
    updateSections(
      [
        ...portfolio.sections,
        {
          id: null,
          type: 'CUSTOM',
          title: 'Nova seção',
          text: 'Conte aqui um pouco mais sobre você, seus projetos ou o que quiser destacar.',
          visible: true,
          sortOrder: portfolio.sections.length,
          items: [],
        },
      ],
      true,
    );
  };

  const addPostsSection = () => {
    if (!portfolio || portfolio.sections.some((s) => s.type === 'POSTS'))
      return;
    const contactIndex = portfolio.sections.findIndex(
      (section) => section.type === 'CONTACT',
    );
    const section: PortfolioSection = {
      id: null,
      type: 'POSTS',
      title: 'Publicações',
      text: null,
      visible: true,
      sortOrder: portfolio.sections.length,
      items: [],
    };
    const sections = [...portfolio.sections];
    if (contactIndex >= 0) sections.splice(contactIndex, 0, section);
    else sections.push(section);
    updateSections(sections, true);
  };

  const toggleFeaturedPost = (
    section: PortfolioSection,
    sectionIndex: number,
    post: MyPost,
  ) => {
    const selected = section.items.some((item) => item.postId === post.id);
    if (selected) {
      patchSection(sectionIndex, {
        items: section.items.filter((item) => item.postId !== post.id),
      });
      return;
    }
    if (section.items.length >= 6) {
      showToast('A seção de publicações aceita no máximo 6 posts.', false);
      return;
    }
    patchSection(sectionIndex, {
      items: [
        ...section.items,
        {
          title: post.title,
          subtitle: null,
          description: post.content,
          imageUrl: post.imageURL,
          linkUrl: null,
          sortOrder: section.items.length,
          postId: post.id,
          reactionCount: post.reactionCount,
          commentCount: post.commentCount,
        },
      ],
    });
  };

  const removeSection = (index: number) => {
    if (!portfolio) return;
    updateSections(
      portfolio.sections.filter((_, i) => i !== index),
      true,
    );
  };

  /** Motivo para um preset da biblioteca estar indisponível. */
  const presetDisabledReason = (preset: SectionPreset): string | null => {
    if (!portfolio) return null;
    if (portfolio.sections.length >= MAX_SECTIONS) {
      return `Limite de ${MAX_SECTIONS} seções atingido.`;
    }
    if (
      preset.uniqueType &&
      portfolio.sections.some((section) => section.type === preset.uniqueType)
    ) {
      return 'Já existe no seu portfólio.';
    }
    return null;
  };

  /**
   * Adiciona seção pronta da biblioteca. Sem posição (clique), entra
   * antes do contato, como as publicações; arrastando, na posição
   * soltada. O conteúdo de exemplo já nasce editável inline.
   */
  const addPresetSection = (preset: SectionPreset, atIndex?: number) => {
    if (!portfolio || presetDisabledReason(preset)) return;
    const contactIndex = portfolio.sections.findIndex(
      (section) => section.type === 'CONTACT',
    );
    const index =
      atIndex ?? (contactIndex >= 0 ? contactIndex : portfolio.sections.length);
    updateSections(
      insertSectionAt(portfolio.sections, preset.build(), index),
      true,
    );
    showToast(
      `Seção "${preset.name}" adicionada. Clique nela para editar.`,
      true,
    );
  };

  const duplicateSectionAt = (index: number) => {
    if (!portfolio) return;
    if (portfolio.sections.length >= MAX_SECTIONS) {
      showToast(`Limite de ${MAX_SECTIONS} seções atingido.`, false);
      return;
    }
    updateSections(
      insertSectionAt(
        portfolio.sections,
        duplicateSection(portfolio.sections[index]),
        index + 1,
      ),
      true,
    );
  };

  const BLOCK_SECTION_TYPES: SectionType[] = ['CUSTOM', 'ABOUT'];

  /** Adiciona bloco interno numa seção de texto (ativa, indicada ou nova). */
  const addBlock = (block: BlockPreset, sectionIndex?: number) => {
    if (!portfolio) return;
    let target = sectionIndex;
    if (target === undefined) {
      const active = portfolio.sections.findIndex(
        (section, i) => sectionKey(section, i) === activeKey,
      );
      target =
        active >= 0 &&
        BLOCK_SECTION_TYPES.includes(portfolio.sections[active].type)
          ? active
          : portfolio.sections.findIndex((section) =>
              BLOCK_SECTION_TYPES.includes(section.type),
            );
    }
    if (
      target < 0 ||
      !BLOCK_SECTION_TYPES.includes(portfolio.sections[target].type)
    ) {
      if (portfolio.sections.length >= MAX_SECTIONS) {
        showToast(`Limite de ${MAX_SECTIONS} seções atingido.`, false);
        return;
      }
      const section: PortfolioSection = {
        id: null,
        type: 'CUSTOM',
        title: 'Nova seção',
        text: null,
        visible: true,
        sortOrder: portfolio.sections.length,
        items: [{ ...block.build(), sortOrder: 0 }],
      };
      updateSections([...portfolio.sections, section], true);
      showToast(`Bloco "${block.name}" adicionado numa nova seção.`, true);
      return;
    }
    const section = portfolio.sections[target];
    if (section.items.length >= MAX_ITEMS) {
      showToast(`Essa seção já tem ${MAX_ITEMS} itens.`, false);
      return;
    }
    patchSection(target, {
      items: [
        ...section.items,
        { ...block.build(), sortOrder: section.items.length },
      ],
    });
    setActiveKey(sectionKey(section, target));
    setEditingItem(itemKey(target, section.items.length));
    showToast(
      `Bloco "${block.name}" adicionado. Clique no lápis para editar.`,
      true,
    );
  };

  const addMyPresetSection = (preset: MyPreset, atIndex?: number) => {
    if (!portfolio) return;
    if (portfolio.sections.length >= MAX_SECTIONS) {
      showToast(`Limite de ${MAX_SECTIONS} seções atingido.`, false);
      return;
    }
    const section = sectionAsPreset(structuredClone(preset.section));
    section.visible = true;
    const contactIndex = portfolio.sections.findIndex(
      (s) => s.type === 'CONTACT',
    );
    const index =
      atIndex ?? (contactIndex >= 0 ? contactIndex : portfolio.sections.length);
    updateSections(insertSectionAt(portfolio.sections, section, index), true);
    showToast(`Preset "${preset.name}" adicionado.`, true);
  };

  const saveSectionAsPreset = async (section: PortfolioSection) => {
    const name = window
      .prompt('Nome do preset', section.title || 'Meu preset')
      ?.trim();
    if (!name) return;
    try {
      const created = await createMyPreset(
        name,
        sectionAsPreset(structuredClone(section)),
      );
      setMyPresets((current) =>
        [...current, created].sort((a, b) => a.name.localeCompare(b.name)),
      );
      showToast(`Preset "${created.name}" salvo na biblioteca.`, true);
    } catch (error) {
      showToast(
        getApiErrorMessage(error, 'Não foi possível salvar o preset.'),
        false,
      );
    }
  };

  const removeMyPreset = async (preset: MyPreset) => {
    if (!window.confirm(`Remover o preset "${preset.name}"?`)) return;
    try {
      await deleteMyPreset(preset.id);
      setMyPresets((current) => current.filter((p) => p.id !== preset.id));
      showToast('Preset removido.', true);
    } catch (error) {
      showToast(
        getApiErrorMessage(error, 'Não foi possível remover o preset.'),
        false,
      );
    }
  };

  /** Arrastar por toque da biblioteca: resolve seção/posição pelo ponto solto. */
  const handleTouchDrop = (
    kind: 'preset' | 'block' | 'my-preset',
    id: string,
    x: number,
    y: number,
  ) => {
    if (!portfolio) return;
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const sectionEl = el?.closest<HTMLElement>('[data-section-index]');
    const listEl = el?.closest<HTMLElement>('[data-section-item]');
    const index = sectionEl
      ? Number(sectionEl.dataset.sectionIndex)
      : listEl
        ? Number(listEl.dataset.sectionItem)
        : undefined;
    if (kind === 'block') {
      const block = blockById(id);
      if (block) addBlock(block, index);
    } else if (kind === 'my-preset') {
      const preset = myPresets.find((p) => String(p.id) === id);
      if (preset) addMyPresetSection(preset, index);
    } else {
      const preset = presetById(id);
      if (preset) addPresetSection(preset, index);
    }
  };

  /** Soltar sobre a lista de seções: preset novo ou reordenar arrastando. */
  const handleSectionDrop =
    (targetIndex: number) => (event: ReactDragEvent) => {
      event.preventDefault();
      setDropIndex(null);
      if (!portfolio) return;
      const presetId = event.dataTransfer.getData(PRESET_DRAG_TYPE);
      if (presetId) {
        if (presetId.startsWith('mine:')) {
          const mine = myPresets.find((p) => `mine:${p.id}` === presetId);
          if (mine) addMyPresetSection(mine, targetIndex);
        } else {
          const preset = presetById(presetId);
          if (preset) addPresetSection(preset, targetIndex);
        }
        return;
      }
      const from = dragSectionIndex.current;
      dragSectionIndex.current = null;
      if (from !== null && from !== targetIndex) {
        updateSections(
          moveSectionTo(portfolio.sections, from, targetIndex),
          true,
        );
      }
    };

  const handleSectionDragOver = (index: number) => (event: ReactDragEvent) => {
    if (
      event.dataTransfer.types.includes(PRESET_DRAG_TYPE) ||
      dragSectionIndex.current !== null
    ) {
      event.preventDefault();
      event.dataTransfer.dropEffect =
        dragSectionIndex.current !== null ? 'move' : 'copy';
      setDropIndex(index);
    }
  };

  const scrollToAnchor = (anchorId: string) => {
    const target =
      canvasRef.current?.querySelector(`#${anchorId}`) ??
      document.getElementById(anchorId);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scrollToSection = (section: PortfolioSection, index: number) => {
    if (!portfolio) return;
    setActiveKey(sectionKey(section, index));
    scrollToAnchor(sectionAnchorId(portfolio.sections, section, index));
  };

  const hasVisibleSection = (type: SectionType) =>
    portfolio?.sections.some(
      (section) => section.type === type && section.visible,
    ) ?? false;

  const scrollToType = (type: SectionType) => {
    if (!portfolio) return;
    const index = portfolio.sections.findIndex(
      (section) => section.type === type && section.visible,
    );
    if (index >= 0) {
      scrollToAnchor(
        sectionAnchorId(portfolio.sections, portfolio.sections[index], index),
      );
    }
  };

  /** Clique numa âncora do portfólio: rola suave sem recarregar nem trocar de rota. */
  const handleAnchorClick =
    (type: SectionType) => (event: ReactMouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      scrollToType(type);
    };

  const share = async () => {
    const url = portfolio?.username
      ? `${window.location.origin}/${portfolio.username}`
      : window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Link do portfólio copiado!', true);
    } catch {
      showToast('Não foi possível copiar o link.', false);
    }
  };

  /**
   * Upload da foto: o back só hospeda e devolve a URL; ela entra no
   * rascunho (ajustes resetados para o padrão) e só vira pública no
   * Salvar (PUT /templates/me).
   */
  const handlePhotoFile = async (file: File | undefined) => {
    if (!file || uploadingPhoto) return;
    setUploadingPhoto(true);
    try {
      const photoUrl = await uploadPortfolioPhoto(file);
      update({ photoUrl, ...clearedPhotoAdjustment });
      showToast('Foto enviada! Ajuste e salve para publicar.', true);
    } catch (error) {
      showToast(
        getApiErrorMessage(
          error,
          'Não foi possível enviar a foto. Use PNG, JPG ou WebP de até 5MB.',
        ),
        false,
      );
    } finally {
      setUploadingPhoto(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  };

  /** Foto editada no editor visual: sobe e entra no rascunho. */
  const handleEditedPhoto = async (file: File) => {
    const photoUrl = await uploadPortfolioPhoto(file);
    update({
      photoUrl,
      photoZoom: null,
      photoPositionX: null,
      photoPositionY: null,
      photoSize: null,
      photoRotation: null,
    });
    showToast('Foto editada! Salve para publicar.', true);
  };

  /**
   * Trocar a foto de um card: upload com qualidade de card/retina,
   * URL entra no item do rascunho e só publica no Salvar. Arquivo
   * inválido mantém a foto anterior do card.
   */
  const handleCardImageFile = async (file: File | undefined) => {
    const target = cardImageTarget.current;
    if (!file || !target || uploadingCardImage) return;
    setUploadingCardImage(`${target.section}-${target.item}`);
    try {
      const imageUrl = await uploadPortfolioCardImage(file);
      patchItem(target.section, target.item, { imageUrl });
      showToast('Foto do card enviada! Salve para publicar.', true);
    } catch (error) {
      showToast(
        getApiErrorMessage(
          error,
          'Não foi possível enviar a foto do card. Use PNG, JPG ou WebP de até 5MB.',
        ),
        false,
      );
    } finally {
      setUploadingCardImage(null);
      cardImageTarget.current = null;
      if (cardImageInputRef.current) cardImageInputRef.current.value = '';
    }
  };

  const openCardImagePicker = (section: number, item: number) => {
    cardImageTarget.current = { section, item };
    cardImageInputRef.current?.click();
  };

  /**
   * Upload da logo em imagem: o back valida/sanitiza (SVG) e hospeda;
   * a URL entra no rascunho e só vira pública no Salvar. Arquivo
   * inválido mantém a logo anterior.
   */
  const handleLogoFile = async (file: File | undefined) => {
    if (!file || uploadingLogo) return;
    setUploadingLogo(true);
    try {
      const logoImageUrl = await uploadPortfolioLogo(file);
      update({ logoImageUrl });
      showToast('Logo enviada! Salve para publicar.', true);
    } catch (error) {
      showToast(
        getApiErrorMessage(
          error,
          'Não foi possível enviar a logo. Use PNG, JPG, WebP de até 5MB ou SVG de até 512KB.',
        ),
        false,
      );
    } finally {
      setUploadingLogo(false);
      if (logoInputRef.current) logoInputRef.current.value = '';
    }
  };

  /** Arrastar no preview move a foto: delta em px vira % do preview. */
  const handlePhotoDragStart = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!portfolio) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const { positionX, positionY } = resolvePhotoAdjustment(portfolio);
    photoDrag.current = {
      startX: event.clientX,
      startY: event.clientY,
      positionX,
      positionY,
      width: rect.width,
      height: rect.height,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handlePhotoDragMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = photoDrag.current;
    if (!drag) return;
    const round = (value: number) => Math.round(value * 10) / 10;
    update({
      photoPositionX: round(
        clampPhotoValue(
          drag.positionX + ((event.clientX - drag.startX) / drag.width) * 100,
          PHOTO_LIMITS.positionX,
        ),
      ),
      photoPositionY: round(
        clampPhotoValue(
          drag.positionY + ((event.clientY - drag.startY) / drag.height) * 100,
          PHOTO_LIMITS.positionY,
        ),
      ),
    });
  };

  const handlePhotoDragEnd = () => {
    photoDrag.current = null;
  };

  const hasPostsSection = portfolio?.sections.some(
    (section) => section.type === 'POSTS',
  );
  const editingPosts = editable && !preview && hasPostsSection;
  useEffect(() => {
    if (!editingPosts) return;
    let cancelled = false;
    setPostsLoading(true);
    const timer = setTimeout(() => {
      getMyPosts(postSearch)
        .then((posts) => {
          if (!cancelled) setMyPosts(posts);
        })
        .catch(() => {
          if (!cancelled) setMyPosts([]);
        })
        .finally(() => {
          if (!cancelled) setPostsLoading(false);
        });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [editingPosts, postSearch]);

  const fieldErrors = portfolio ? validatePortfolioFields(portfolio) : {};
  const hasInvalidProjectLink =
    portfolio?.sections.some(
      (section) =>
        section.type === 'PROJECTS' &&
        section.items.some(
          (item) => item.linkUrl?.trim() && !isHttpUrl(item.linkUrl),
        ),
    ) ?? false;
  const hasInvalidSocialLink =
    portfolio?.sections.some(
      (section) =>
        section.type === 'CONTACT' &&
        section.items.some(
          (item) =>
            item.linkUrl?.trim() && !isValidSocialUrl(item.icon, item.linkUrl),
        ),
    ) ?? false;

  const save = async () => {
    if (!portfolio || saving) return;
    // Não salva inválido: os erros já estão inline nos campos (#53).
    if (
      hasPortfolioFieldErrors(fieldErrors) ||
      hasInvalidProjectLink ||
      hasInvalidSocialLink
    ) {
      showToast(
        'Confira os campos destacados antes de salvar o portfólio.',
        false,
      );
      return;
    }
    try {
      const saved = await saveMutation.mutateAsync({
        ...portfolio,
        displayName: portfolio.displayName?.trim() ?? null,
        headline: portfolio.headline?.trim() || null,
        bio: portfolio.bio?.trim() || null,
        photoUrl: portfolio.photoUrl?.trim() || null,
        sections: portfolio.sections.map((section) => {
          if (section.type === 'CONTACT') {
            return {
              ...section,
              // Item ainda sem link é preservado: salvar sem tocar
              // não apaga contato nenhum do editor.
              items: section.items.map((item) => ({
                ...item,
                title: item.title?.trim() || socialNetwork(item.icon).label,
                linkUrl: item.linkUrl?.trim()
                  ? normalizeSocialUrl(item.icon, item.linkUrl)
                  : null,
              })),
            };
          }
          if (section.type === 'POSTS') {
            return {
              ...section,
              // Só o postId vai para o servidor: título/descrição/
              // imagem são derivados do post atual na leitura.
              // Enviar a cópia fazia o salvar falhar quando o texto
              // do post passava do limite de descrição do item.
              items: section.items.map((item, index) => ({
                title: null,
                subtitle: null,
                description: null,
                imageUrl: null,
                linkUrl: null,
                sortOrder: index,
                postId: item.postId ?? null,
                icon: null,
              })),
            };
          }
          return section;
        }),
      });
      setPortfolio(saved);
      savedSnapshot.current = saved;
      historyPast.current = [];
      historyFuture.current = [];
      setHistoryVersion((version) => version + 1);
      setDirty(false);
      usePortfolioDraftStore.getState().clearDraft();
      showToast('Portfólio salvo com sucesso!', true);
    } catch (error) {
      const [firstFieldError] = getApiFieldErrors(error);
      showToast(
        firstFieldError?.message ??
          getApiErrorMessage(
            error,
            'Não foi possível salvar o portfólio. Tente de novo.',
          ),
        false,
      );
    }
  };

  /** Descartar volta ao último estado salvo, com confirmação. */
  const discard = () => {
    if (!dirty || saving) return;
    if (
      !window.confirm(
        'Descartar as alterações não salvas e voltar ao portfólio salvo?',
      )
    ) {
      return;
    }
    const saved = savedSnapshot.current ?? query.data;
    if (!saved) return;
    setPortfolio(saved);
    setDirty(false);
    historyPast.current = [];
    historyFuture.current = [];
    setHistoryVersion((version) => version + 1);
    setEditingItem(null);
    usePortfolioDraftStore.getState().clearDraft();
    showToast('Alterações descartadas.', true);
  };

  if (loading) {
    return <Loading />;
  }

  if (notFound) {
    return (
      <Styled.StateMessage>
        <h1>Portfólio não encontrado</h1>
        <p>
          Não existe um portfólio público para “{username}”. Confira o nome de
          usuário ou crie o seu no MyPortfy.
        </p>
        <Link to="/">Voltar para o MyPortfy</Link>
      </Styled.StateMessage>
    );
  }

  if (loadError || !portfolio) {
    return (
      <Styled.StateMessage>
        <h1>Não foi possível carregar o portfólio</h1>
        <p>Algo deu errado ao buscar os dados. Tente novamente em instantes.</p>
        <button type="button" onClick={() => void load()}>
          Tentar de novo
        </button>
      </Styled.StateMessage>
    );
  }

  const editing = editable && !preview;
  const theme = resolvePortfolioTheme(portfolio);
  const accent = theme.accent;
  const headingFont = theme.headingFont;
  const bodyFont = theme.bodyFont;

  const renderAlignmentToolbar = (section: PortfolioSection, index: number) => {
    if (!editing) return null;
    const options = [
      ['left', 'À esquerda', FaAlignLeft],
      ['center', 'Centralizado', FaAlignCenter],
      ['right', 'À direita', FaAlignRight],
      ['justify', 'Justificado', FaAlignJustify],
    ] as const;
    const row = (field: 'titleAlignment' | 'textAlignment', label: string) => (
      <>
        <span>{label}</span>
        <button
          type="button"
          aria-label={`Alinhar ${label.toLowerCase()} da seção ${SECTION_LABELS[section.type]}: padrão`}
          aria-pressed={!section[field]}
          onClick={() => patchSection(index, { [field]: null })}
        >
          Padrão
        </button>
        {options.map(([value, optionLabel, Icon]) => (
          <button
            key={value}
            type="button"
            aria-label={`Alinhar ${label.toLowerCase()} da seção ${SECTION_LABELS[section.type]}: ${optionLabel.toLowerCase()}`}
            aria-pressed={section[field] === value}
            title={optionLabel}
            onClick={() => patchSection(index, { [field]: value })}
          >
            <Icon aria-hidden="true" />
            <span>{optionLabel}</span>
          </button>
        ))}
      </>
    );
    const widthRow = (
      field: 'titleWidthPercent' | 'textWidthPercent',
      label: string,
    ) => (
      <span className="pf-width-row">
        <span>Largura {label.toLowerCase()}</span>
        <input
          type="range"
          min={40}
          max={100}
          step={1}
          aria-label={`Largura ${label.toLowerCase()} da seção ${SECTION_LABELS[section.type]} em porcentagem`}
          value={section[field] ?? 100}
          onChange={(event) =>
            patchSection(index, { [field]: Number(event.target.value) })
          }
        />
        <output>{section[field] ? `${section[field]}%` : 'Padrão'}</output>
        <button
          type="button"
          aria-label={`Largura ${label.toLowerCase()} da seção ${SECTION_LABELS[section.type]}: padrão`}
          aria-pressed={!section[field]}
          onClick={() => patchSection(index, { [field]: null })}
        >
          Padrão
        </button>
      </span>
    );
    return (
      <Styled.AlignmentBar
        role="group"
        aria-label={`Alinhamento da seção ${SECTION_LABELS[section.type]}`}
      >
        {row('titleAlignment', 'Título')}
        {widthRow('titleWidthPercent', 'Título')}
        {row('textAlignment', 'Texto')}
        {widthRow('textWidthPercent', 'Texto')}
      </Styled.AlignmentBar>
    );
  };

  const renderSectionTitle = (
    section: PortfolioSection,
    index: number,
    fallback: string,
  ) =>
    editing ? (
      <InlineEditableText
        value={section.title}
        fallback={fallback}
        label={`Título da seção ${SECTION_LABELS[section.type]}`}
        maxLength={120}
        onCommit={(title) => patchSection(index, { title })}
      />
    ) : (
      section.title?.trim() || fallback
    );

  const sectionAlignmentProps = (section: PortfolioSection) => ({
    'data-text-alignment': section.textAlignment ?? undefined,
    'data-title-alignment': section.titleAlignment ?? undefined,
    style: {
      ...(section.titleWidthPercent
        ? { '--pf-title-width': `${section.titleWidthPercent}%` }
        : {}),
      ...(section.textWidthPercent
        ? { '--pf-text-width': `${section.textWidthPercent}%` }
        : {}),
    } as CSSProperties,
  });

  const itemKey = (sectionIndex: number, itemIndex: number) =>
    `${sectionIndex}:${itemIndex}`;

  const defaultLayout = (section: PortfolioSection) =>
    section.itemLayout ??
    (section.type === 'SKILLS'
      ? 'chips'
      : section.type === 'PROJECTS'
        ? 'cards'
        : 'list');

  const itemStyleVars = (section: PortfolioSection): CSSProperties =>
    ({
      ...(section.itemBackgroundColor
        ? { '--pf-item-bg': section.itemBackgroundColor }
        : {}),
      ...(section.itemTextColor
        ? { '--pf-item-text': section.itemTextColor }
        : {}),
      ...(section.itemBorderColor
        ? { '--pf-item-border': section.itemBorderColor }
        : {}),
      '--pf-item-gap':
        section.itemSpacing === 'compact'
          ? '0.6rem'
          : section.itemSpacing === 'spacious'
            ? '2rem'
            : '1rem',
      '--pf-item-font':
        section.itemSize === 'small'
          ? '1.25rem'
          : section.itemSize === 'large'
            ? '1.65rem'
            : '1.4rem',
      '--pf-item-pad':
        section.itemSize === 'small'
          ? '0.4rem 1.1rem'
          : section.itemSize === 'large'
            ? '1rem 2rem'
            : '0.7rem 1.6rem',
    }) as CSSProperties;

  const removeItem = (
    section: PortfolioSection,
    sectionIndex: number,
    itemIndex: number,
  ) => {
    setEditingItem(null);
    patchSection(sectionIndex, {
      items: section.items.filter((_, i) => i !== itemIndex),
    });
  };

  const moveItem = (
    section: PortfolioSection,
    sectionIndex: number,
    from: number,
    to: number,
  ) => {
    if (from === to || to < 0 || to >= section.items.length) return;
    const items = [...section.items];
    const [moved] = items.splice(from, 1);
    items.splice(to, 0, moved);
    patchSection(sectionIndex, { items });
  };

  /** Ações compactas no próprio item: arrastar, lápis e x. */
  const renderItemActions = (
    section: PortfolioSection,
    sectionIndex: number,
    item: PortfolioItem,
    itemIndex: number,
  ) =>
    editing ? (
      <Styled.ItemActions>
        <button
          type="button"
          draggable
          aria-label={`Arrastar item ${item.title ?? itemIndex + 1} para reordenar`}
          title="Arraste para reordenar"
          onDragStart={(event: ReactDragEvent) => {
            dragItem.current = { section: sectionIndex, item: itemIndex };
            event.dataTransfer.effectAllowed = 'move';
          }}
          onDragEnd={() => {
            dragItem.current = null;
          }}
        >
          <FaGripVertical aria-hidden="true" />
        </button>
        {section.type !== 'POSTS' && (
          <button
            type="button"
            aria-label={`Editar item ${item.title ?? itemIndex + 1}`}
            aria-expanded={editingItem === itemKey(sectionIndex, itemIndex)}
            onClick={() =>
              setEditingItem((current) =>
                current === itemKey(sectionIndex, itemIndex)
                  ? null
                  : itemKey(sectionIndex, itemIndex),
              )
            }
          >
            <FaPencilAlt aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          aria-label={`Remover item ${item.title ?? itemIndex + 1}`}
          onClick={() => removeItem(section, sectionIndex, itemIndex)}
        >
          <FaTimes aria-hidden="true" />
        </button>
      </Styled.ItemActions>
    ) : null;

  const itemDropProps = (
    section: PortfolioSection,
    sectionIndex: number,
    itemIndex: number,
  ) =>
    editing
      ? {
          onDragOver: (event: ReactDragEvent) => event.preventDefault(),
          onDrop: (event: ReactDragEvent) => {
            event.preventDefault();
            const drag = dragItem.current;
            if (drag && drag.section === sectionIndex) {
              moveItem(section, sectionIndex, drag.item, itemIndex);
            }
            dragItem.current = null;
          },
        }
      : {};

  /** Editor inline do item aberto pelo lápis (um por vez). */
  const renderItemEditor = (
    section: PortfolioSection,
    sectionIndex: number,
  ) => {
    if (!editing || !editingItem) return null;
    const [openSection, openItem] = editingItem.split(':').map(Number);
    if (openSection !== sectionIndex) return null;
    const item = section.items[openItem];
    if (!item) return null;
    if (section.type === 'CONTACT') {
      const network = socialNetwork(item.icon);
      const query = iconSearch.trim().toLowerCase();
      const options = SOCIAL_NETWORKS.filter(
        (option) =>
          !query ||
          option.label.toLowerCase().includes(query) ||
          option.id.includes(query),
      );
      const invalid =
        Boolean(item.linkUrl?.trim()) &&
        !isValidSocialUrl(item.icon, item.linkUrl);
      return (
        <Styled.ItemEdit>
          <Styled.IconPicker>
            <input
              aria-label="Buscar rede social"
              value={iconSearch}
              placeholder="Buscar rede (ex.: github, instagram...)"
              onChange={(event) => setIconSearch(event.target.value)}
            />
            <div
              className="grid"
              role="group"
              aria-label="Ícone da rede social"
            >
              {options.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={network.id === option.id}
                  onClick={() =>
                    patchItem(sectionIndex, openItem, {
                      icon: option.id,
                      title:
                        !item.title?.trim() || item.title === network.label
                          ? option.label
                          : item.title,
                    })
                  }
                >
                  <option.Icon aria-hidden="true" /> {option.label}
                </button>
              ))}
              {options.length === 0 && <span>Nenhuma rede encontrada.</span>}
            </div>
          </Styled.IconPicker>
          <input
            aria-label={`Texto do link ${openItem + 1}`}
            value={item.title ?? ''}
            placeholder={`Texto exibido (ex.: ${network.label})`}
            onChange={(event) =>
              patchItem(sectionIndex, openItem, { title: event.target.value })
            }
          />
          <input
            aria-label={`URL do link ${openItem + 1}`}
            aria-invalid={invalid || undefined}
            value={item.linkUrl ?? ''}
            placeholder={network.placeholder}
            onChange={(event) =>
              patchItem(sectionIndex, openItem, {
                linkUrl: event.target.value || null,
              })
            }
          />
          {invalid && (
            <Styled.FieldError role="alert">
              Informe um link válido para {network.label} — ou remova o item.
            </Styled.FieldError>
          )}
          <Styled.SmallButton
            type="button"
            onClick={() => setEditingItem(null)}
          >
            <FaCheck aria-hidden="true" /> Concluir
          </Styled.SmallButton>
        </Styled.ItemEdit>
      );
    }
    return (
      <Styled.ItemEdit>
        <input
          aria-label={`Título do item ${openItem + 1}`}
          value={item.title ?? ''}
          placeholder="Título"
          autoFocus
          onChange={(event) =>
            patchItem(sectionIndex, openItem, { title: event.target.value })
          }
        />
        {section.type === 'EXPERIENCE' && (
          <input
            aria-label={`Período do item ${openItem + 1}`}
            value={item.subtitle ?? ''}
            placeholder="Período (ex.: 2023 — hoje)"
            onChange={(event) =>
              patchItem(sectionIndex, openItem, {
                subtitle: event.target.value,
              })
            }
          />
        )}
        {section.type !== 'SKILLS' && (
          <Suspense fallback={null}>
            <RichTextEditor
              ariaLabel={`Descrição do item ${openItem + 1}`}
              rows={2}
              value={item.description ?? ''}
              placeholder="Descrição"
              maxLength={1000}
              allowHeadings={false}
              onChange={(description) =>
                patchItem(sectionIndex, openItem, { description })
              }
            />
          </Suspense>
        )}
        {(section.type === 'PROJECTS' ||
          item.kind === 'CTA' ||
          item.kind === 'CARD' ||
          item.kind === 'IMAGE') && (
          <>
            <input
              aria-label={`Link do projeto ${openItem + 1}`}
              aria-invalid={
                item.linkUrl?.trim() ? !isHttpUrl(item.linkUrl) : undefined
              }
              value={item.linkUrl ?? ''}
              placeholder="Link do projeto (https://..., opcional)"
              onChange={(event) =>
                patchItem(sectionIndex, openItem, {
                  linkUrl: event.target.value || null,
                })
              }
            />
            {item.linkUrl?.trim() && !isHttpUrl(item.linkUrl) && (
              <Styled.FieldError role="alert">
                Use um link válido começando com http:// ou https:// — ou deixe
                o campo vazio.
              </Styled.FieldError>
            )}
            {(section.type === 'PROJECTS' ||
              item.kind === 'IMAGE' ||
              item.kind === 'CARD') && (
              <Styled.PhotoActions>
                <Styled.SmallButton
                  type="button"
                  disabled={
                    uploadingCardImage === `${sectionIndex}-${openItem}`
                  }
                  onClick={() => openCardImagePicker(sectionIndex, openItem)}
                >
                  <FaCamera aria-hidden="true" />
                  {uploadingCardImage === `${sectionIndex}-${openItem}`
                    ? 'Enviando foto...'
                    : item.imageUrl
                      ? 'Trocar foto do card'
                      : 'Adicionar foto do card'}
                </Styled.SmallButton>
                {item.imageUrl && (
                  <Styled.SmallButton
                    type="button"
                    onClick={() =>
                      patchItem(sectionIndex, openItem, { imageUrl: null })
                    }
                  >
                    <FaTrashAlt aria-hidden="true" /> Remover foto do card
                  </Styled.SmallButton>
                )}
              </Styled.PhotoActions>
            )}
          </>
        )}
        <Styled.SmallButton type="button" onClick={() => setEditingItem(null)}>
          <FaCheck aria-hidden="true" /> Concluir
        </Styled.SmallButton>
      </Styled.ItemEdit>
    );
  };

  const styleColor = (
    section: PortfolioSection,
    sectionIndex: number,
    label: string,
    field: 'itemBackgroundColor' | 'itemTextColor' | 'itemBorderColor',
    fallback: string,
  ) => (
    <label>
      {label}
      <input
        type="color"
        aria-label={`${label} dos itens`}
        value={section[field] ?? fallback}
        onChange={(event) =>
          patchSection(sectionIndex, { [field]: event.target.value })
        }
      />
    </label>
  );

  /** Barra compacta de estilo da seção + adicionar item. */
  const renderItemsToolbar = (
    section: PortfolioSection,
    sectionIndex: number,
  ) =>
    editing ? (
      <>
        <Styled.ItemStyleBar aria-label="Estilo de exibição dos itens">
          <label>
            Formato
            <select
              aria-label="Formato de exibição dos itens"
              value={defaultLayout(section)}
              onChange={(event) =>
                patchSection(sectionIndex, {
                  itemLayout: event.target
                    .value as PortfolioSection['itemLayout'],
                })
              }
            >
              <option value="chips">Botões (chips)</option>
              <option value="list">Lista</option>
              <option value="cards">Cards</option>
            </select>
          </label>
          <label>
            Tamanho
            <select
              aria-label="Tamanho dos itens"
              value={section.itemSize ?? 'normal'}
              onChange={(event) =>
                patchSection(sectionIndex, {
                  itemSize: event.target.value as PortfolioSection['itemSize'],
                })
              }
            >
              <option value="small">Pequeno</option>
              <option value="normal">Normal</option>
              <option value="large">Grande</option>
            </select>
          </label>
          <label>
            Espaçamento
            <select
              aria-label="Espaçamento dos itens"
              value={section.itemSpacing ?? 'normal'}
              onChange={(event) =>
                patchSection(sectionIndex, {
                  itemSpacing: event.target
                    .value as PortfolioSection['itemSpacing'],
                })
              }
            >
              <option value="compact">Compacto</option>
              <option value="normal">Normal</option>
              <option value="spacious">Amplo</option>
            </select>
          </label>
          {styleColor(
            section,
            sectionIndex,
            'Fundo',
            'itemBackgroundColor',
            '#A0F3D0',
          )}
          {styleColor(
            section,
            sectionIndex,
            'Texto',
            'itemTextColor',
            '#101522',
          )}
          {styleColor(
            section,
            sectionIndex,
            'Borda',
            'itemBorderColor',
            '#5CEBAE',
          )}
          {(section.itemBackgroundColor ||
            section.itemTextColor ||
            section.itemBorderColor) && (
            <button
              type="button"
              onClick={() =>
                patchSection(sectionIndex, {
                  itemBackgroundColor: null,
                  itemTextColor: null,
                  itemBorderColor: null,
                })
              }
            >
              Cores padrão
            </button>
          )}
        </Styled.ItemStyleBar>
        {renderItemEditor(section, sectionIndex)}
        <Styled.SmallButton
          type="button"
          onClick={() => {
            patchSection(sectionIndex, {
              items: [
                ...section.items,
                {
                  title: 'Novo item',
                  subtitle: null,
                  description: '',
                  imageUrl: null,
                  linkUrl: null,
                  sortOrder: section.items.length,
                },
              ],
            });
            setEditingItem(itemKey(sectionIndex, section.items.length));
          }}
        >
          <FaPlus aria-hidden="true" /> Adicionar item
        </Styled.SmallButton>
      </>
    ) : null;

  /** Itens de habilidades/experiência no formato escolhido. */
  const renderItems = (section: PortfolioSection, sectionIndex: number) => {
    const layout = defaultLayout(section);
    const style = itemStyleVars(section);
    if (layout === 'chips') {
      return (
        <Styled.SkillsList className="pf-align-flex" style={style}>
          {section.items.map((item, itemIndex) => (
            <li
              key={itemIndex}
              {...itemDropProps(section, sectionIndex, itemIndex)}
            >
              {item.title}
              {renderItemActions(section, sectionIndex, item, itemIndex)}
            </li>
          ))}
        </Styled.SkillsList>
      );
    }
    if (layout === 'cards') {
      return (
        <Styled.ItemCards style={style}>
          {section.items.map((item, itemIndex) => (
            <li
              key={itemIndex}
              {...itemDropProps(section, sectionIndex, itemIndex)}
            >
              <strong>{item.title}</strong>
              {item.subtitle && <span>{item.subtitle}</span>}
              {item.description && <RichText value={item.description} />}
              {renderItemActions(section, sectionIndex, item, itemIndex)}
            </li>
          ))}
        </Styled.ItemCards>
      );
    }
    return (
      <Styled.Timeline style={style}>
        {section.items.map((item, itemIndex) => (
          <li
            key={itemIndex}
            {...itemDropProps(section, sectionIndex, itemIndex)}
          >
            <strong>{item.title}</strong>
            {item.subtitle && <span>{item.subtitle}</span>}
            {item.description && <RichText value={item.description} />}
            {renderItemActions(section, sectionIndex, item, itemIndex)}
          </li>
        ))}
      </Styled.Timeline>
    );
  };

  /** Links sociais da seção de contatos, clicáveis no público. */
  const renderSocialLinks = (
    section: PortfolioSection,
    sectionIndex: number,
  ) => {
    const links = section.items.filter(
      (item) => editing || normalizeSocialUrl(item.icon, item.linkUrl),
    );
    if (links.length === 0) return null;
    const showText = section.socialDisplay === 'icon-text';
    return (
      <Styled.SocialList className="pf-align-flex" aria-label="Redes sociais">
        {section.items.map((item, itemIndex) => {
          const network = socialNetwork(item.icon);
          const href = normalizeSocialUrl(item.icon, item.linkUrl);
          if (!editing && !href) return null;
          const label = item.title?.trim() || network.label;
          const content = (
            <>
              <network.Icon aria-hidden="true" />
              {showText && <span>{label}</span>}
            </>
          );
          return (
            <li
              key={itemIndex}
              {...itemDropProps(section, sectionIndex, itemIndex)}
            >
              {href && !editing ? (
                <a
                  href={href}
                  {...(href.startsWith('http')
                    ? { target: '_blank', rel: 'noopener noreferrer' }
                    : {})}
                  aria-label={`${label} (abre em nova aba)`}
                  title={label}
                >
                  {content}
                </a>
              ) : (
                <a
                  href={href ?? '#'}
                  onClick={(event) => event.preventDefault()}
                  title={label}
                  aria-label={label}
                >
                  {content}
                </a>
              )}
              {renderItemActions(section, sectionIndex, item, itemIndex)}
            </li>
          );
        })}
      </Styled.SocialList>
    );
  };

  /** Barra do editor de contatos: exibição + adicionar link. */
  const renderSocialToolbar = (
    section: PortfolioSection,
    sectionIndex: number,
  ) =>
    editing ? (
      <>
        <Styled.ItemStyleBar aria-label="Exibição dos links sociais">
          <label>
            Exibição
            <select
              aria-label="Exibição dos links sociais"
              value={section.socialDisplay ?? 'icon'}
              onChange={(event) =>
                patchSection(sectionIndex, {
                  socialDisplay: event.target
                    .value as PortfolioSection['socialDisplay'],
                })
              }
            >
              <option value="icon">Só ícone</option>
              <option value="icon-text">Ícone + texto</option>
            </select>
          </label>
        </Styled.ItemStyleBar>
        {renderItemEditor(section, sectionIndex)}
        <Styled.SmallButton
          type="button"
          onClick={() => {
            patchSection(sectionIndex, {
              items: [
                ...section.items,
                {
                  title: 'GitHub',
                  subtitle: null,
                  description: null,
                  imageUrl: null,
                  linkUrl: null,
                  sortOrder: section.items.length,
                  icon: 'github',
                },
              ],
            });
            setIconSearch('');
            setEditingItem(itemKey(sectionIndex, section.items.length));
          }}
        >
          <FaPlus aria-hidden="true" /> Adicionar link social
        </Styled.SmallButton>
      </>
    ) : null;

  /** Blocos internos (biblioteca etapa 2) de uma seção de texto. */
  const renderBlocks = (section: PortfolioSection, sectionIndex: number) => {
    const blocks = section.items
      .map((item, itemIndex) => ({ item, itemIndex }))
      .filter(({ item }) => item.kind);
    if (blocks.length === 0 && !editing) return null;
    return (
      <Styled.BlockList>
        {blocks.map(({ item, itemIndex }) => {
          const actions = renderItemActions(
            section,
            sectionIndex,
            item,
            itemIndex,
          );
          const drop = itemDropProps(section, sectionIndex, itemIndex);
          const imageUrl = safeHttpUrl(item.imageUrl);
          const linkUrl = safeHttpUrl(item.linkUrl);
          switch (item.kind) {
            case 'DIVIDER':
              return (
                <Styled.BlockDivider key={itemIndex} {...drop}>
                  <hr />
                  {actions}
                </Styled.BlockDivider>
              );
            case 'CTA':
              return (
                <Styled.BlockCta key={itemIndex} {...drop}>
                  {linkUrl && !editing ? (
                    <a href={linkUrl} target="_blank" rel="noopener noreferrer">
                      {item.title || 'Saiba mais'}
                    </a>
                  ) : (
                    <span>{item.title || 'Saiba mais'}</span>
                  )}
                  {actions}
                </Styled.BlockCta>
              );
            case 'IMAGE':
              return (
                <Styled.BlockImage key={itemIndex} {...drop}>
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      srcSet={imageSrcSet(imageUrl, [480, 800, 1200, 1600])}
                      sizes="(max-width: 768px) 90vw, 720px"
                      alt={item.title ?? ''}
                      loading="lazy"
                    />
                  ) : editing ? (
                    <button
                      type="button"
                      onClick={() =>
                        openCardImagePicker(sectionIndex, itemIndex)
                      }
                    >
                      <FaCamera aria-hidden="true" /> Adicionar imagem
                    </button>
                  ) : null}
                  {item.title && <figcaption>{item.title}</figcaption>}
                  {actions}
                </Styled.BlockImage>
              );
            case 'LIST':
              return (
                <Styled.BlockText key={itemIndex} {...drop}>
                  {item.title && <h3>{item.title}</h3>}
                  <ul>
                    {(item.description ?? '')
                      .split('\n')
                      .filter(Boolean)
                      .map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                  </ul>
                  {actions}
                </Styled.BlockText>
              );
            case 'CARD':
              return (
                <Styled.BlockCard key={itemIndex} {...drop}>
                  {imageUrl && <img src={imageUrl} alt="" loading="lazy" />}
                  <div>
                    {item.title && <h3>{item.title}</h3>}
                    {item.description && <RichText value={item.description} />}
                    {linkUrl && !editing && (
                      <a
                        href={linkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Ver mais
                      </a>
                    )}
                  </div>
                  {actions}
                </Styled.BlockCard>
              );
            default:
              return (
                <Styled.BlockText key={itemIndex} {...drop}>
                  {item.title && <h3>{item.title}</h3>}
                  {item.description && <RichText value={item.description} />}
                  {actions}
                </Styled.BlockText>
              );
          }
        })}
        {editing && renderItemEditor(section, sectionIndex)}
      </Styled.BlockList>
    );
  };

  const renderSection = (section: PortfolioSection, index: number) => {
    if (!section.visible) return null;
    const key = sectionKey(section, index);
    const anchorId = sectionAnchorId(portfolio.sections, section, index);

    switch (section.type) {
      case 'HERO': {
        // Foto legada com esquema inválido (ex.: javascript:) nunca
        // vai para o <img>: cai na ilustração padrão (#53).
        const photoUrl = safeHttpUrl(portfolio.photoUrl);
        return (
          <Styled.PortfolioSection
            key={key}
            id={anchorId}
            className="pf-hero"
            {...sectionAlignmentProps(section)}
          >
            <Styled.HeroGrid className="pf-hero-grid">
              <div>
                <Styled.HeroTitle>
                  {editing ? (
                    <InlineEditableText
                      value={portfolio.headline}
                      fallback={portfolio.displayName ?? 'Meu portfólio'}
                      label="Título principal"
                      maxLength={PORTFOLIO_LIMITS.headline}
                      onCommit={(headline) => update({ headline })}
                    />
                  ) : (
                    (portfolio.headline ?? portfolio.displayName)
                  )}
                </Styled.HeroTitle>
                <Styled.HeroText as="div" className="pf-text-box">
                  <RichText value={portfolio.bio} />
                </Styled.HeroText>
                {(hasVisibleSection('PROJECTS') ||
                  hasVisibleSection('CONTACT')) && (
                  <Styled.HeroActions className="pf-hero-actions">
                    {hasVisibleSection('PROJECTS') && (
                      <Styled.AccentLink
                        className="pf-cta"
                        href="#pf-projects"
                        onClick={handleAnchorClick('PROJECTS')}
                      >
                        Ver meu trabalho
                      </Styled.AccentLink>
                    )}
                    {hasVisibleSection('CONTACT') && (
                      <Styled.GhostLink
                        href="#pf-contact"
                        onClick={handleAnchorClick('CONTACT')}
                      >
                        Falar comigo
                      </Styled.GhostLink>
                    )}
                  </Styled.HeroActions>
                )}
                {renderAlignmentToolbar(section, index)}
              </div>
              <Styled.HeroArt
                className="pf-hero-art"
                data-shape={resolvePhotoShape(portfolio)}
              >
                <img
                  style={photoUrl ? photoAdjustmentStyle(portfolio) : undefined}
                  src={photoUrl ?? customization}
                  srcSet={
                    photoUrl
                      ? imageSrcSet(photoUrl, [480, 800, 1200, 1600, 2048])
                      : undefined
                  }
                  sizes="(max-width: 768px) 90vw, 560px"
                  alt={
                    photoUrl
                      ? `Foto de ${portfolio.displayName ?? 'portfólio'}`
                      : 'Ilustração do portfólio'
                  }
                />
              </Styled.HeroArt>
            </Styled.HeroGrid>
          </Styled.PortfolioSection>
        );
      }
      case 'ABOUT':
      case 'CUSTOM':
        return (
          <Styled.PortfolioSection
            key={key}
            id={anchorId}
            data-section-index={index}
            {...sectionAlignmentProps(section)}
          >
            <Styled.SectionHeading>
              {renderSectionTitle(
                section,
                index,
                section.type === 'ABOUT' ? 'Sobre mim' : 'Nova seção',
              )}
            </Styled.SectionHeading>
            {editing ? (
              <Styled.CustomSectionText
                aria-label="Texto da seção"
                rows={3}
                value={section.text ?? ''}
                onChange={(event) =>
                  patchSection(index, { text: event.target.value })
                }
              />
            ) : (
              <Styled.SectionLead className="pf-text-box">
                {section.text}
              </Styled.SectionLead>
            )}
            {renderBlocks(section, index)}
            {renderAlignmentToolbar(section, index)}
          </Styled.PortfolioSection>
        );
      case 'PROJECTS':
        return (
          <Styled.PortfolioSection
            key={key}
            id={anchorId}
            {...sectionAlignmentProps(section)}
          >
            <Styled.SectionHeading>
              {renderSectionTitle(section, index, 'Projetos em destaque')}
            </Styled.SectionHeading>
            {renderAlignmentToolbar(section, index)}
            {defaultLayout(section) !== 'cards' ? (
              renderItems(section, index)
            ) : (
              <Styled.ProjectsGrid style={itemStyleVars(section)}>
                {section.items.map((item, itemIndex) => {
                  const linkUrl = safeHttpUrl(item.linkUrl);
                  const imageUrl =
                    safeHttpUrl(item.imageUrl) ??
                    PROJECT_ART[itemIndex % PROJECT_ART.length];
                  const cardImage = editing ? (
                    <Styled.CardImageButton
                      type="button"
                      disabled={uploadingCardImage === `${index}-${itemIndex}`}
                      aria-label={`Trocar foto do card ${item.title ?? itemIndex + 1}`}
                      onClick={() => openCardImagePicker(index, itemIndex)}
                    >
                      <img
                        src={imageUrl}
                        srcSet={imageSrcSet(
                          safeHttpUrl(item.imageUrl),
                          [480, 800, 1200, 1600],
                        )}
                        sizes="(max-width: 768px) 90vw, 400px"
                        alt=""
                      />
                      <span>
                        <FaCamera aria-hidden="true" />
                        {uploadingCardImage === `${index}-${itemIndex}`
                          ? 'Enviando...'
                          : 'Trocar foto'}
                      </span>
                    </Styled.CardImageButton>
                  ) : (
                    <img
                      src={imageUrl}
                      srcSet={imageSrcSet(
                        safeHttpUrl(item.imageUrl),
                        [480, 800, 1200, 1600],
                      )}
                      sizes="(max-width: 768px) 90vw, 400px"
                      alt=""
                    />
                  );
                  const cardContent = (
                    <>
                      {cardImage}
                      <div>
                        <h3>{item.title}</h3>
                        <RichText value={item.description} />
                        {linkUrl && (
                          <Styled.ProjectCardCta>
                            Ver projeto
                          </Styled.ProjectCardCta>
                        )}
                      </div>
                    </>
                  );
                  // Com link http/https válido o card inteiro é clicável;
                  // sem link é só um card, sem parecer botão morto (#58).
                  if (editing) {
                    return (
                      <Styled.ProjectCard
                        key={itemIndex}
                        {...itemDropProps(section, index, itemIndex)}
                      >
                        {cardContent}
                        {renderItemActions(section, index, item, itemIndex)}
                      </Styled.ProjectCard>
                    );
                  }
                  return linkUrl ? (
                    <Styled.ProjectCardLink
                      key={itemIndex}
                      href={linkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Ver projeto ${item.title ?? ''} (abre em nova aba)`}
                    >
                      {cardContent}
                    </Styled.ProjectCardLink>
                  ) : (
                    <Styled.ProjectCard key={itemIndex}>
                      {cardContent}
                    </Styled.ProjectCard>
                  );
                })}
              </Styled.ProjectsGrid>
            )}
            {renderItemsToolbar(section, index)}
          </Styled.PortfolioSection>
        );
      case 'SKILLS':
        return (
          <Styled.PortfolioSection
            key={key}
            id={anchorId}
            {...sectionAlignmentProps(section)}
          >
            <Styled.SectionHeading>
              {renderSectionTitle(section, index, 'Habilidades')}
            </Styled.SectionHeading>
            {renderAlignmentToolbar(section, index)}
            {renderItems(section, index)}
            {renderItemsToolbar(section, index)}
          </Styled.PortfolioSection>
        );
      case 'EXPERIENCE':
        return (
          <Styled.PortfolioSection
            key={key}
            id={anchorId}
            {...sectionAlignmentProps(section)}
          >
            <Styled.SectionHeading>
              {renderSectionTitle(section, index, 'Experiência')}
            </Styled.SectionHeading>
            {renderAlignmentToolbar(section, index)}
            {renderItems(section, index)}
            {renderItemsToolbar(section, index)}
          </Styled.PortfolioSection>
        );
      case 'POSTS':
        return (
          <Styled.PortfolioSection
            key={key}
            id={anchorId}
            {...sectionAlignmentProps(section)}
          >
            <Styled.SectionHeading>
              {renderSectionTitle(section, index, 'Publicações')}
            </Styled.SectionHeading>
            {renderAlignmentToolbar(section, index)}
            {section.items.length === 0 && !editing && (
              <Styled.SectionLead className="pf-text-box">
                Nenhuma publicação destacada ainda.
              </Styled.SectionLead>
            )}
            <Styled.ProjectsGrid style={itemStyleVars(section)}>
              {section.items.map((item, itemIndex) => {
                const imageUrl = safeHttpUrl(item.imageUrl);
                // Publicação sem título ainda precisa de texto visível
                // e rótulo acessível no card clicável.
                const heading =
                  item.title?.trim() ||
                  richTextPlainText(item.description) ||
                  'Publicação sem título';
                const card = (
                  <>
                    {imageUrl && (
                      <img
                        src={imageUrl}
                        srcSet={imageSrcSet(imageUrl, [480, 800, 1200, 1600])}
                        sizes="(max-width: 768px) 90vw, 400px"
                        alt=""
                      />
                    )}
                    <div>
                      <h3>{heading}</h3>
                      {item.description &&
                        richTextPlainText(item.description) !== heading && (
                          <RichText value={item.description} />
                        )}
                      <Styled.PostCardMeta>
                        <span>
                          <FaBolt aria-hidden="true" />{' '}
                          {item.reactionCount ?? 0}
                        </span>
                        <span>
                          <FaComment aria-hidden="true" />{' '}
                          {item.commentCount ?? 0}
                        </span>
                      </Styled.PostCardMeta>
                    </div>
                  </>
                );
                if (editing) {
                  return (
                    <Styled.ProjectCard
                      key={item.postId ?? itemIndex}
                      {...itemDropProps(section, index, itemIndex)}
                    >
                      {card}
                      {renderItemActions(section, index, item, itemIndex)}
                    </Styled.ProjectCard>
                  );
                }
                return (
                  <Styled.FeaturedPostCard
                    key={item.postId ?? itemIndex}
                    to={`/post/${item.postId}`}
                    state={{ background: location }}
                    aria-label={`Abrir publicação ${heading}`}
                  >
                    {card}
                  </Styled.FeaturedPostCard>
                );
              })}
            </Styled.ProjectsGrid>
            {editing && (
              <Styled.PostPicker aria-label="Escolher publicações destacadas">
                <input
                  aria-label="Buscar nas minhas publicações"
                  placeholder="Buscar nas minhas publicações..."
                  value={postSearch}
                  onChange={(event) => setPostSearch(event.target.value)}
                />
                {postsLoading ? (
                  <p>Carregando suas publicações...</p>
                ) : myPosts.length === 0 ? (
                  <p>
                    Nenhuma publicação encontrada. Publique no feed para
                    destacar aqui.
                  </p>
                ) : (
                  <ul>
                    {myPosts.map((post) => {
                      const selected = section.items.some(
                        (item) => item.postId === post.id,
                      );
                      return (
                        <li key={post.id}>
                          <button
                            type="button"
                            aria-pressed={selected}
                            disabled={!selected && section.items.length >= 6}
                            onClick={() =>
                              toggleFeaturedPost(section, index, post)
                            }
                          >
                            {selected ? (
                              <FaCheck aria-hidden="true" />
                            ) : (
                              <FaPlus aria-hidden="true" />
                            )}
                            {post.title}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <p>
                  {section.items.length}/6 publicações escolhidas. Arraste os
                  cards para reordenar.
                </p>
              </Styled.PostPicker>
            )}
          </Styled.PortfolioSection>
        );
      case 'CONTACT':
        return (
          <Styled.PortfolioSection
            key={key}
            id={anchorId}
            {...sectionAlignmentProps(section)}
          >
            <Styled.ContactBox>
              <h2>
                {renderSectionTitle(section, index, 'Vamos trabalhar juntos?')}
              </h2>
              {editing ? (
                <Styled.CustomSectionText
                  aria-label="Texto da seção de contato"
                  rows={2}
                  value={section.text ?? ''}
                  onChange={(event) =>
                    patchSection(index, { text: event.target.value })
                  }
                />
              ) : (
                <p>{section.text}</p>
              )}
              {renderAlignmentToolbar(section, index)}
              {renderSocialLinks(section, index)}
              {renderSocialToolbar(section, index)}
              <Styled.AccentButton
                className="pf-cta"
                type="button"
                onClick={share}
              >
                Compartilhar este portfólio
              </Styled.AccentButton>
            </Styled.ContactBox>
          </Styled.PortfolioSection>
        );
      default:
        return null;
    }
  };

  const portfolioView = (
    <Styled.Portfolio
      ref={canvasRef}
      data-landing={!editable || preview ? 'true' : undefined}
      data-hero-align={theme.heroAlignment}
      data-button-style={theme.buttonStyle}
      style={portfolioCssVars(theme)}
    >
      {portfolio.showNavbar !== false && (
        <Styled.PortfolioNav
          data-logo-align={portfolio.logoAlignment ?? 'left'}
          data-editing={editing ? 'true' : undefined}
        >
          <span className="brand">
            {safeHttpUrl(portfolio.logoImageUrl) ? (
              <Styled.LogoImage
                src={safeHttpUrl(portfolio.logoImageUrl) ?? undefined}
                alt={
                  portfolio.logoImageAlt?.trim() ||
                  `Logo de ${portfolio.displayName ?? 'portfólio'}`
                }
                style={{
                  height: `${portfolio.logoImageHeight ?? 40}px`,
                }}
              />
            ) : editing ? (
              <>
                <Styled.Avatar>
                  <InlineEditableText
                    className="inline-logo-text"
                    value={portfolio.logoText}
                    fallback={initials(portfolio.displayName)}
                    label="Texto da logo"
                    maxLength={30}
                    onCommit={(logoText) => update({ logoText })}
                  />
                </Styled.Avatar>
                <InlineEditableText
                  value={portfolio.displayName}
                  fallback="Meu portfólio"
                  label="Nome exibido na barra de navegação"
                  maxLength={PORTFOLIO_LIMITS.displayName}
                  onCommit={(displayName) => update({ displayName })}
                />
              </>
            ) : (
              <>
                <Styled.Avatar aria-hidden="true">
                  {portfolio.logoText?.trim() ||
                    initials(portfolio.displayName)}
                </Styled.Avatar>
                {portfolio.displayName}
              </>
            )}
          </span>
          <span className="links">
            {(
              [
                ['PROJECTS', 'navProjectsLabel', 'Projetos', '#pf-projects'],
                ['POSTS', 'navPostsLabel', 'Publicações', '#pf-posts'],
                ['ABOUT', 'navAboutLabel', 'Sobre', '#pf-about'],
                ['CONTACT', 'navContactLabel', 'Contato', '#pf-contact'],
              ] as const
            ).map(([type, field, fallback, href]) =>
              hasVisibleSection(type) ? (
                editing ? (
                  <InlineEditableText
                    key={field}
                    value={portfolio[field]}
                    fallback={fallback}
                    label={`Item ${fallback} da barra de navegação`}
                    maxLength={40}
                    onCommit={(label) => update({ [field]: label })}
                  />
                ) : (
                  <a key={field} href={href} onClick={handleAnchorClick(type)}>
                    {portfolio[field]?.trim() || fallback}
                  </a>
                )
              ) : null,
            )}
          </span>
          {hasVisibleSection('CONTACT') &&
            (editing ? (
              <Styled.HireButton as="div" className="pf-cta">
                <InlineEditableText
                  value={portfolio.ctaText}
                  fallback="Contrate-me"
                  label="Texto do botão de contato"
                  maxLength={40}
                  onCommit={(ctaText) => update({ ctaText })}
                />
              </Styled.HireButton>
            ) : (
              <Styled.HireLink
                className="pf-cta"
                href="#pf-contact"
                onClick={handleAnchorClick('CONTACT')}
              >
                {portfolio.ctaText?.trim() || 'Contrate-me'}
              </Styled.HireLink>
            ))}
        </Styled.PortfolioNav>
      )}
      {portfolio.sections.map(renderSection)}
    </Styled.Portfolio>
  );

  if (!editable) {
    return (
      <Styled.PublicWrap>
        <Styled.Canvas $public>{portfolioView}</Styled.Canvas>
        {isOwner && (
          <Styled.EditPortfolioButton to="/editor">
            <FaPencilAlt aria-hidden="true" /> Editar portfólio
          </Styled.EditPortfolioButton>
        )}
      </Styled.PublicWrap>
    );
  }

  const colorControl = (
    label: string,
    field:
      | 'accentColor'
      | 'backgroundColor'
      | 'textColor'
      | 'headingColor'
      | 'buttonColor'
      | 'buttonTextColor'
      | 'logoColor',
    value: string,
  ) => (
    <Styled.ColorField key={field}>
      <input
        type="color"
        aria-label={`${label} (seletor)`}
        value={value}
        onChange={(event) => update({ [field]: event.target.value })}
      />
      {label}
      <input
        type="text"
        aria-label={`${label} (hexadecimal)`}
        value={value}
        maxLength={7}
        onChange={(event) => {
          const next = event.target.value;
          if (/^#[0-9a-fA-F]{6}$/.test(next)) update({ [field]: next });
        }}
      />
    </Styled.ColorField>
  );

  const selectControl = (
    label: string,
    value: string,
    options: { value: string; label: string }[],
    onChange: (value: string) => void,
  ) => (
    <Styled.FieldRow key={label}>
      {label}
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Styled.FieldRow>
  );

  const photoSlider = (
    label: string,
    value: number,
    limits: { min: number; max: number },
    step: number,
    onChange: (value: number) => void,
    format: (value: number) => string,
  ) => (
    <Styled.PhotoSlider key={label}>
      {label}
      <span>{format(value)}</span>
      <input
        type="range"
        aria-label={label}
        min={limits.min}
        max={limits.max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </Styled.PhotoSlider>
  );

  return (
    <Styled.EditorShell>
      <Styled.Toolbar>
        <Styled.ToolbarBrand to="/" aria-label="Voltar para o MyPortfy">
          <FaArrowLeft aria-hidden="true" />
          <img src={logo} alt="" />
        </Styled.ToolbarBrand>
        <Styled.ToolbarDivider aria-hidden="true" />
        <Styled.PortfolioName>
          <FaPencilAlt aria-hidden="true" /> Meu portfólio
        </Styled.PortfolioName>
        <Styled.SavedStatus>
          {saving ? 'Salvando...' : dirty ? 'Alterações pendentes' : 'Salvo'}
        </Styled.SavedStatus>
        <Styled.ToolbarActions>
          <Styled.ToolbarButton
            type="button"
            aria-label="Desfazer"
            title="Desfazer (Ctrl+Z)"
            disabled={historyVersion >= 0 && historyPast.current.length === 0}
            onClick={undo}
          >
            <FaUndoAlt aria-hidden="true" />{' '}
            <span className="toolbar-label">Desfazer</span>
          </Styled.ToolbarButton>
          <Styled.ToolbarButton
            type="button"
            aria-label="Refazer"
            title="Refazer (Ctrl+Y)"
            disabled={historyFuture.current.length === 0}
            onClick={redo}
          >
            <FaRedoAlt aria-hidden="true" />{' '}
            <span className="toolbar-label">Refazer</span>
          </Styled.ToolbarButton>
          <Styled.ToolbarButton
            type="button"
            aria-label={preview ? 'Editar' : 'Pré-visualizar'}
            aria-pressed={preview}
            onClick={() => setPreview((value) => !value)}
          >
            <FaEye aria-hidden="true" />{' '}
            <span className="toolbar-label">
              {preview ? 'Editar' : 'Pré-visualizar'}
            </span>
          </Styled.ToolbarButton>
          <Styled.ToolbarButton
            type="button"
            aria-label="Compartilhar"
            onClick={share}
          >
            <FaShareAlt aria-hidden="true" />{' '}
            <span className="toolbar-label">Compartilhar</span>
          </Styled.ToolbarButton>
          <Styled.ToolbarButton
            type="button"
            $primary
            disabled={saving || !dirty}
            onClick={() => void save()}
          >
            <FaSave aria-hidden="true" /> {saving ? 'Salvando...' : 'Salvar'}
          </Styled.ToolbarButton>
        </Styled.ToolbarActions>
      </Styled.Toolbar>

      <Styled.EditorBody $preview={preview}>
        {!preview && (
          <Styled.SectionsPanel aria-label="Seções do portfólio">
            <Styled.PanelTabs role="tablist" aria-label="Editor de seções">
              <button
                type="button"
                role="tab"
                aria-selected={!libraryOpen}
                onClick={() => setLibraryOpen(false)}
              >
                Seções
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={libraryOpen}
                onClick={() => setLibraryOpen(true)}
              >
                <FaPlus aria-hidden="true" /> Biblioteca
              </button>
            </Styled.PanelTabs>
            {libraryOpen ? (
              <Suspense fallback={<p>Carregando biblioteca...</p>}>
                <SectionLibrary
                  onAdd={(preset) => addPresetSection(preset)}
                  disabledReason={presetDisabledReason}
                  onAddBlock={(block) => addBlock(block)}
                  myPresets={myPresets}
                  onAddMyPreset={(preset) => addMyPresetSection(preset)}
                  onDeleteMyPreset={(preset) => void removeMyPreset(preset)}
                  onTouchDrop={handleTouchDrop}
                />
              </Suspense>
            ) : (
              <>
                <Styled.SectionList>
                  {portfolio.sections.map((section, index) => {
                    const key = sectionKey(section, index);
                    const label =
                      section.type === 'CUSTOM'
                        ? section.title || SECTION_LABELS.CUSTOM
                        : SECTION_LABELS[section.type];
                    return (
                      <Styled.SectionItem
                        key={key}
                        data-section-item={index}
                        $active={activeKey === key}
                        $hidden={!section.visible}
                        $dropTarget={dropIndex === index}
                        onDragOver={handleSectionDragOver(index)}
                        onDragLeave={() => setDropIndex(null)}
                        onDrop={handleSectionDrop(index)}
                      >
                        <span
                          className="section-grip"
                          draggable
                          aria-hidden="true"
                          title="Arraste para reordenar"
                          onDragStart={(event) => {
                            dragSectionIndex.current = index;
                            event.dataTransfer.effectAllowed = 'move';
                            event.dataTransfer.setData('text/plain', label);
                          }}
                          onDragEnd={() => {
                            dragSectionIndex.current = null;
                            setDropIndex(null);
                          }}
                          style={{ touchAction: 'none' }}
                          onPointerDown={(event) => {
                            if (event.pointerType === 'mouse') return;
                            touchSectionDrag.current = index;
                            (event.target as HTMLElement).setPointerCapture?.(
                              event.pointerId,
                            );
                          }}
                          onPointerUp={(event) => {
                            const from = touchSectionDrag.current;
                            touchSectionDrag.current = null;
                            if (from === null || event.pointerType === 'mouse')
                              return;
                            const el = document.elementFromPoint(
                              event.clientX,
                              event.clientY,
                            ) as HTMLElement | null;
                            const target = el?.closest<HTMLElement>(
                              '[data-section-item]',
                            );
                            if (target) {
                              const to = Number(target.dataset.sectionItem);
                              if (to !== from)
                                updateSections(
                                  moveSectionTo(portfolio.sections, from, to),
                                  true,
                                );
                            }
                          }}
                          onPointerCancel={() => {
                            touchSectionDrag.current = null;
                          }}
                        >
                          <FaGripVertical aria-hidden="true" />
                        </span>
                        <button
                          type="button"
                          className="section-name"
                          onClick={() => scrollToSection(section, index)}
                        >
                          {label}
                        </button>
                        <Styled.SectionActions>
                          <button
                            type="button"
                            aria-label={`Mover seção ${label} para cima`}
                            disabled={index === 0}
                            onClick={() => moveSection(index, -1)}
                          >
                            <FaArrowUp aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Mover seção ${label} para baixo`}
                            disabled={index === portfolio.sections.length - 1}
                            onClick={() => moveSection(index, 1)}
                          >
                            <FaArrowDown aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={
                              section.visible
                                ? `Ocultar seção ${label}`
                                : `Mostrar seção ${label}`
                            }
                            aria-pressed={!section.visible}
                            onClick={() =>
                              patchSection(index, { visible: !section.visible })
                            }
                          >
                            {section.visible ? <FaEye /> : <FaEyeSlash />}
                          </button>
                          {section.type !== 'HERO' &&
                            section.type !== 'POSTS' && (
                              <button
                                type="button"
                                aria-label={`Duplicar seção ${label}`}
                                title="Duplicar seção"
                                onClick={() => duplicateSectionAt(index)}
                              >
                                <FaCopy aria-hidden="true" />
                              </button>
                            )}
                          {section.type !== 'HERO' &&
                            section.type !== 'POSTS' && (
                              <button
                                type="button"
                                aria-label={`Salvar seção ${label} como preset`}
                                title="Salvar como preset na biblioteca"
                                onClick={() =>
                                  void saveSectionAsPreset(section)
                                }
                              >
                                <FaBookmark aria-hidden="true" />
                              </button>
                            )}
                          {section.type !== 'HERO' && (
                            <button
                              type="button"
                              aria-label={`Remover seção ${label}`}
                              title="Remover seção (dá para desfazer)"
                              onClick={() => removeSection(index)}
                            >
                              <FaTrashAlt aria-hidden="true" />
                            </button>
                          )}
                        </Styled.SectionActions>
                      </Styled.SectionItem>
                    );
                  })}
                </Styled.SectionList>
                <Styled.AddSectionButton type="button" onClick={addSection}>
                  <FaPlus aria-hidden="true" /> Adicionar seção
                </Styled.AddSectionButton>
                {!portfolio.sections.some(
                  (section) => section.type === 'POSTS',
                ) && (
                  <Styled.AddSectionButton
                    type="button"
                    onClick={addPostsSection}
                  >
                    <FaPlus aria-hidden="true" /> Adicionar publicações
                  </Styled.AddSectionButton>
                )}
                <Styled.AddSectionButton
                  type="button"
                  onClick={() => setLibraryOpen(true)}
                >
                  <FaPlus aria-hidden="true" /> Seções prontas da biblioteca
                </Styled.AddSectionButton>
              </>
            )}
          </Styled.SectionsPanel>
        )}

        <Styled.CanvasWrap
          onDragOver={(event) => {
            if (
              event.dataTransfer.types.includes(PRESET_DRAG_TYPE) ||
              event.dataTransfer.types.includes(BLOCK_DRAG_TYPE)
            ) {
              event.preventDefault();
              event.dataTransfer.dropEffect = 'copy';
            }
          }}
          onDrop={(event) => {
            const blockId = event.dataTransfer.getData(BLOCK_DRAG_TYPE);
            const sectionEl = (
              event.target as HTMLElement
            ).closest<HTMLElement>('[data-section-index]');
            const sectionIndex = sectionEl
              ? Number(sectionEl.dataset.sectionIndex)
              : undefined;
            if (blockId) {
              event.preventDefault();
              const block = blockById(blockId);
              if (block) addBlock(block, sectionIndex);
              return;
            }
            const presetId = event.dataTransfer.getData(PRESET_DRAG_TYPE);
            if (!presetId) return;
            event.preventDefault();
            if (presetId.startsWith('mine:')) {
              const mine = myPresets.find((p) => `mine:${p.id}` === presetId);
              if (mine) addMyPresetSection(mine, sectionIndex);
              return;
            }
            const preset = presetById(presetId);
            if (preset) addPresetSection(preset, sectionIndex);
          }}
        >
          <Styled.Canvas>{portfolioView}</Styled.Canvas>
        </Styled.CanvasWrap>

        {!preview && (
          <Styled.CustomizePanel aria-label="Personalizar portfólio">
            <h2>Personalizar</h2>

            <h3>Conteúdo</h3>
            <Styled.EditorField>
              Nome exibido
              <input
                value={portfolio.displayName ?? ''}
                maxLength={PORTFOLIO_LIMITS.displayName}
                aria-invalid={fieldErrors.displayName ? true : undefined}
                aria-describedby={
                  fieldErrors.displayName ? 'pf-display-name-error' : undefined
                }
                onChange={(event) =>
                  update({ displayName: event.target.value })
                }
              />
              {fieldErrors.displayName && (
                <Styled.FieldError id="pf-display-name-error" role="alert">
                  {fieldErrors.displayName}
                </Styled.FieldError>
              )}
            </Styled.EditorField>
            <Styled.EditorField>
              Headline
              <textarea
                rows={2}
                value={portfolio.headline ?? ''}
                maxLength={PORTFOLIO_LIMITS.headline}
                aria-invalid={fieldErrors.headline ? true : undefined}
                aria-describedby={
                  fieldErrors.headline ? 'pf-headline-error' : undefined
                }
                onChange={(event) => update({ headline: event.target.value })}
              />
              <Styled.FieldHint>
                {(portfolio.headline ?? '').length}/{PORTFOLIO_LIMITS.headline}{' '}
                caracteres
              </Styled.FieldHint>
              {fieldErrors.headline && (
                <Styled.FieldError id="pf-headline-error" role="alert">
                  {fieldErrors.headline}
                </Styled.FieldError>
              )}
            </Styled.EditorField>
            <Styled.EditorField as="div">
              Bio
              <Suspense fallback={null}>
                <RichTextEditor
                  ariaLabel="Bio"
                  rows={3}
                  value={portfolio.bio ?? ''}
                  placeholder="Conte um pouco sobre você"
                  maxLength={PORTFOLIO_LIMITS.bio}
                  onChange={(bio) => update({ bio })}
                />
              </Suspense>
              <Styled.FieldHint>
                {richTextPlainText(portfolio.bio).length}/{PORTFOLIO_LIMITS.bio}{' '}
                caracteres
              </Styled.FieldHint>
              {fieldErrors.bio && (
                <Styled.FieldError id="pf-bio-error" role="alert">
                  {fieldErrors.bio}
                </Styled.FieldError>
              )}
            </Styled.EditorField>
            <Styled.EditorField>
              URL da foto
              <input
                value={portfolio.photoUrl ?? ''}
                placeholder="https://..."
                maxLength={PORTFOLIO_LIMITS.photoUrl}
                aria-invalid={fieldErrors.photoUrl ? true : undefined}
                aria-describedby={
                  fieldErrors.photoUrl ? 'pf-photo-url-error' : undefined
                }
                onChange={(event) =>
                  update({ photoUrl: event.target.value || null })
                }
              />
              {fieldErrors.photoUrl && (
                <Styled.FieldError id="pf-photo-url-error" role="alert">
                  {fieldErrors.photoUrl}
                </Styled.FieldError>
              )}
            </Styled.EditorField>

            {safeHttpUrl(portfolio.photoUrl) && (
              <Styled.PhotoPreview
                data-shape={resolvePhotoShape(portfolio)}
                role="img"
                aria-label="Pré-visualização da foto. Arraste para posicionar."
                onPointerDown={handlePhotoDragStart}
                onPointerMove={handlePhotoDragMove}
                onPointerUp={handlePhotoDragEnd}
                onPointerCancel={handlePhotoDragEnd}
              >
                <img
                  src={safeHttpUrl(portfolio.photoUrl) ?? undefined}
                  alt=""
                  draggable={false}
                  style={
                    photoAdjustmentStyle(portfolio) ?? {
                      width: '104%',
                      left: '50%',
                      top: '13%',
                      transform: 'translateX(-50%)',
                    }
                  }
                />
              </Styled.PhotoPreview>
            )}
            <Styled.PhotoActions>
              <Styled.SmallButton
                type="button"
                disabled={uploadingPhoto}
                onClick={() => photoInputRef.current?.click()}
              >
                <FaUpload aria-hidden="true" />
                {uploadingPhoto
                  ? 'Enviando foto...'
                  : portfolio.photoUrl
                    ? 'Trocar foto'
                    : 'Enviar foto'}
              </Styled.SmallButton>
              {portfolio.photoUrl && (
                <Styled.SmallButton
                  type="button"
                  onClick={() =>
                    update({ photoUrl: null, ...clearedPhotoAdjustment })
                  }
                >
                  <FaTrashAlt aria-hidden="true" /> Remover foto
                </Styled.SmallButton>
              )}
              {hasPhotoAdjustment(portfolio) && (
                <Styled.SmallButton
                  type="button"
                  onClick={() => update({ ...clearedPhotoAdjustment })}
                >
                  <FaUndoAlt aria-hidden="true" /> Restaurar padrão
                </Styled.SmallButton>
              )}
              {safeHttpUrl(portfolio.photoUrl) && (
                <Styled.SmallButton
                  type="button"
                  onClick={() => setPhotoEditorOpen(true)}
                >
                  <FaCropAlt aria-hidden="true" /> Editar foto
                </Styled.SmallButton>
              )}
              <Styled.HiddenFileInput
                ref={photoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                aria-label="Enviar foto do portfólio"
                onChange={(event) =>
                  void handlePhotoFile(event.target.files?.[0])
                }
              />
            </Styled.PhotoActions>
            {safeHttpUrl(portfolio.photoUrl) && (
              <>
                <Styled.FieldHint>
                  Arraste a foto na pré-visualização ou use os controles.
                </Styled.FieldHint>
                {photoSlider(
                  'Zoom da foto',
                  resolvePhotoAdjustment(portfolio).zoom,
                  PHOTO_LIMITS.zoom,
                  0.05,
                  (value) => update({ photoZoom: value }),
                  (value) => `${value.toFixed(2).replace('.', ',')}x`,
                )}
                {photoSlider(
                  'Tamanho da foto',
                  resolvePhotoAdjustment(portfolio).size,
                  PHOTO_LIMITS.size,
                  1,
                  (value) => update({ photoSize: value }),
                  (value) => `${Math.round(value)}%`,
                )}
                {photoSlider(
                  'Posição horizontal da foto',
                  resolvePhotoAdjustment(portfolio).positionX,
                  PHOTO_LIMITS.positionX,
                  1,
                  (value) => update({ photoPositionX: value }),
                  (value) => `${Math.round(value)}%`,
                )}
                {photoSlider(
                  'Posição vertical da foto',
                  resolvePhotoAdjustment(portfolio).positionY,
                  PHOTO_LIMITS.positionY,
                  1,
                  (value) => update({ photoPositionY: value }),
                  (value) => `${Math.round(value)}%`,
                )}
                {photoSlider(
                  'Rotação da foto',
                  resolvePhotoRotation(portfolio),
                  PHOTO_LIMITS.rotation,
                  1,
                  (value) => update({ photoRotation: value }),
                  (value) => `${Math.round(value)}°`,
                )}
                <Styled.FieldHint>Forma da foto</Styled.FieldHint>
                <Styled.PhotoShapeRow role="group" aria-label="Forma da foto">
                  {PHOTO_SHAPES.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={
                        resolvePhotoShape(portfolio) === option.value
                      }
                      onClick={() => update({ photoShape: option.value })}
                    >
                      {option.label}
                    </button>
                  ))}
                </Styled.PhotoShapeRow>
              </>
            )}

            <h3>Paletas prontas</h3>
            <Styled.PaletteGrid>
              {PALETTE_PRESETS.map((palette) => (
                <Styled.PaletteButton
                  key={palette.name}
                  type="button"
                  onClick={() => update(palette.values)}
                >
                  <span className="dots" aria-hidden="true">
                    {[
                      palette.values.accentColor,
                      palette.values.backgroundColor,
                      palette.values.buttonColor,
                      palette.values.headingColor,
                    ].map((color, i) => (
                      <span
                        key={i}
                        className="dot"
                        style={{ background: color ?? undefined }}
                      />
                    ))}
                  </span>
                  {palette.name}
                </Styled.PaletteButton>
              ))}
            </Styled.PaletteGrid>

            <h3>Cores</h3>
            <Styled.Swatches>
              {ACCENTS.map((color) => (
                <Styled.Swatch
                  key={color.value}
                  type="button"
                  $color={color.value}
                  $active={accent === color.value}
                  aria-label={`Cor de destaque: ${color.name}`}
                  aria-pressed={accent === color.value}
                  onClick={() => update({ accentColor: color.value })}
                >
                  {accent === color.value && <FaCheck aria-hidden="true" />}
                </Styled.Swatch>
              ))}
            </Styled.Swatches>
            {colorControl('Destaque', 'accentColor', theme.accent)}
            {colorControl(
              'Fundo da página',
              'backgroundColor',
              theme.background,
            )}
            {colorControl('Texto', 'textColor', theme.text)}
            {colorControl('Títulos', 'headingColor', theme.heading)}
            {colorControl('Botões', 'buttonColor', theme.button)}
            {colorControl(
              'Texto dos botões',
              'buttonTextColor',
              theme.buttonText,
            )}
            {colorControl('Logo', 'logoColor', theme.logo)}

            <h3>Fontes</h3>
            {selectControl(
              'Fonte dos títulos',
              headingFont,
              FONTS.map((font) => ({ value: font, label: font })),
              (value) => update({ headingFont: value }),
            )}
            {selectControl(
              'Fonte do texto',
              bodyFont,
              FONTS.map((font) => ({ value: font, label: font })),
              (value) => update({ bodyFont: value }),
            )}

            <h3>Logo e topo</h3>
            <Styled.EditorField>
              Texto da logo (iniciais)
              <input
                value={portfolio.logoText ?? ''}
                placeholder={initials(portfolio.displayName)}
                maxLength={30}
                onChange={(event) =>
                  update({ logoText: event.target.value || null })
                }
              />
            </Styled.EditorField>
            {safeHttpUrl(portfolio.logoImageUrl) && (
              <Styled.LogoPreview>
                <img
                  src={safeHttpUrl(portfolio.logoImageUrl) ?? undefined}
                  alt={
                    portfolio.logoImageAlt?.trim() ||
                    `Logo de ${portfolio.displayName ?? 'portfólio'}`
                  }
                  style={{
                    height: `${portfolio.logoImageHeight ?? 40}px`,
                  }}
                />
              </Styled.LogoPreview>
            )}
            <Styled.PhotoActions>
              <Styled.SmallButton
                type="button"
                disabled={uploadingLogo}
                onClick={() => logoInputRef.current?.click()}
              >
                <FaUpload aria-hidden="true" />
                {uploadingLogo
                  ? 'Enviando logo...'
                  : portfolio.logoImageUrl
                    ? 'Trocar logo'
                    : 'Enviar logo'}
              </Styled.SmallButton>
              {portfolio.logoImageUrl && (
                <Styled.SmallButton
                  type="button"
                  onClick={() =>
                    update({
                      logoImageUrl: null,
                      logoImageAlt: null,
                      logoImageHeight: null,
                      logoAlignment: null,
                    })
                  }
                >
                  <FaTrashAlt aria-hidden="true" /> Remover logo
                </Styled.SmallButton>
              )}
              <Styled.HiddenFileInput
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg"
                aria-label="Enviar logo do portfólio"
                onChange={(event) =>
                  void handleLogoFile(event.target.files?.[0])
                }
              />
            </Styled.PhotoActions>
            <Styled.FieldHint>
              PNG, JPG ou WebP de até 5MB, ou SVG de até 512KB. Sem logo em
              imagem, vale o texto/iniciais acima.
            </Styled.FieldHint>
            {portfolio.logoImageUrl && (
              <>
                <Styled.EditorField>
                  Texto alternativo da logo
                  <input
                    value={portfolio.logoImageAlt ?? ''}
                    placeholder={`Logo de ${portfolio.displayName ?? 'portfólio'}`}
                    maxLength={80}
                    onChange={(event) =>
                      update({ logoImageAlt: event.target.value || null })
                    }
                  />
                </Styled.EditorField>
                {photoSlider(
                  'Altura da logo',
                  portfolio.logoImageHeight ?? 40,
                  { min: 24, max: 96 },
                  2,
                  (value) => update({ logoImageHeight: value }),
                  (value) => `${Math.round(value)}px`,
                )}
                {selectControl(
                  'Alinhamento da logo',
                  portfolio.logoAlignment ?? 'left',
                  [
                    { value: 'left', label: 'À esquerda' },
                    { value: 'center', label: 'Centralizada' },
                  ],
                  (value) =>
                    update({
                      logoAlignment: value as 'left' | 'center',
                    }),
                )}
              </>
            )}
            <Styled.EditorField>
              Texto do botão de contato
              <input
                value={portfolio.ctaText ?? ''}
                placeholder="Contrate-me"
                maxLength={40}
                onChange={(event) =>
                  update({ ctaText: event.target.value || null })
                }
              />
            </Styled.EditorField>
            {(
              [
                [
                  'navProjectsLabel',
                  'Rótulo Projetos da barra de navegação',
                  'Projetos',
                ],
                [
                  'navPostsLabel',
                  'Rótulo Publicações da barra de navegação',
                  'Publicações',
                ],
                [
                  'navAboutLabel',
                  'Rótulo Sobre da barra de navegação',
                  'Sobre',
                ],
                [
                  'navContactLabel',
                  'Rótulo Contato da barra de navegação',
                  'Contato',
                ],
              ] as const
            ).map(([field, label, placeholder]) => (
              <Styled.EditorField key={field}>
                {label}
                <input
                  value={portfolio[field] ?? ''}
                  placeholder={placeholder}
                  maxLength={40}
                  onChange={(event) =>
                    update({ [field]: event.target.value || null })
                  }
                />
              </Styled.EditorField>
            ))}
            <Styled.ToggleField>
              <input
                type="checkbox"
                checked={portfolio.showNavbar !== false}
                onChange={(event) =>
                  update({ showNavbar: event.target.checked })
                }
              />
              Mostrar barra de navegação
            </Styled.ToggleField>

            <h3>Layout</h3>
            {selectControl(
              'Alinhamento do hero',
              theme.heroAlignment,
              [
                { value: 'left', label: 'À esquerda' },
                { value: 'center', label: 'Centralizado' },
              ],
              (value) => update({ heroAlignment: value as 'left' | 'center' }),
            )}
            {selectControl(
              'Largura do conteúdo',
              portfolio.containerWidth ?? 'normal',
              [
                { value: 'narrow', label: 'Estreita' },
                { value: 'normal', label: 'Normal' },
                { value: 'wide', label: 'Larga' },
                { value: 'full', label: 'Tela inteira' },
              ],
              (value) =>
                update({
                  containerWidth: value as Portfolio['containerWidth'],
                }),
            )}
            {selectControl(
              'Espaçamento das seções',
              portfolio.sectionSpacing ?? 'normal',
              [
                { value: 'compact', label: 'Compacto' },
                { value: 'normal', label: 'Normal' },
                { value: 'spacious', label: 'Espaçoso' },
              ],
              (value) =>
                update({
                  sectionSpacing: value as Portfolio['sectionSpacing'],
                }),
            )}
            {selectControl(
              'Raio das bordas',
              portfolio.borderRadius ?? 'rounded',
              [
                { value: 'square', label: 'Quadrado' },
                { value: 'rounded', label: 'Arredondado' },
                { value: 'pill', label: 'Pill (redondo)' },
              ],
              (value) =>
                update({ borderRadius: value as Portfolio['borderRadius'] }),
            )}
            {selectControl(
              'Estilo dos botões',
              theme.buttonStyle,
              [
                { value: 'solid', label: 'Preenchido' },
                { value: 'outline', label: 'Contorno' },
                { value: 'soft', label: 'Suave' },
              ],
              (value) =>
                update({ buttonStyle: value as Portfolio['buttonStyle'] }),
            )}

            <Styled.PanelActions>
              <Styled.PanelButton
                type="button"
                disabled={!dirty || saving}
                onClick={discard}
              >
                Descartar
              </Styled.PanelButton>
              <Styled.PanelButton
                type="button"
                $primary
                disabled={saving || !dirty}
                onClick={() => void save()}
              >
                {saving ? 'Salvando...' : 'Salvar'}
              </Styled.PanelButton>
            </Styled.PanelActions>
            <Styled.PanelNote>
              As alterações são salvas no servidor e aparecem no seu portfólio
              público
              {portfolio.username ? ` em /${portfolio.username}` : ''}.
            </Styled.PanelNote>
          </Styled.CustomizePanel>
        )}
      </Styled.EditorBody>
      <Styled.HiddenFileInput
        ref={cardImageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        aria-label="Enviar foto do card"
        onChange={(event) => void handleCardImageFile(event.target.files?.[0])}
      />
      {photoEditorOpen && safeHttpUrl(portfolio.photoUrl) && (
        <Suspense fallback={null}>
          <PhotoEditor
            photoUrl={safeHttpUrl(portfolio.photoUrl) as string}
            shape={resolvePhotoShape(portfolio)}
            onShapeChange={(photoShape) => update({ photoShape })}
            onApply={handleEditedPhoto}
            onClose={() => setPhotoEditorOpen(false)}
          />
        </Suspense>
      )}
    </Styled.EditorShell>
  );
};
