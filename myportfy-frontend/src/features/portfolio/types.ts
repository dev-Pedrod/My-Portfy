export type Navbar = {
  background: string;
  hasBackground: boolean;
  shadow: boolean;
  navJustifyContent: string;
  border: boolean;
  navTextColor: string;
  linkBorderColor: string;
  linkBold: boolean;
  linkItalic: boolean;
  linkFont: string;
  linkSize: number;
  logoImg: string | null;
  logoText: string;
  logoFont: string;
  logoBold: boolean;
  logoItalic: boolean;
  logoColor: string;
  logoSize: number;
  sections: Array<string>;
};

import type { User } from '../../shared/types/user';

export type Template = {
  id: number;
  createdAt: string;
  disabledAt: string;
  updatedAt: string;
  owner: User;
  navbar: Navbar;
};

export type SectionType =
  | 'HERO'
  | 'ABOUT'
  | 'PROJECTS'
  | 'SKILLS'
  | 'EXPERIENCE'
  | 'CONTACT'
  | 'POSTS'
  | 'CUSTOM';

export type PortfolioItem = {
  title: string | null;
  subtitle: string | null;
  description: string | null;
  imageUrl: string | null;
  linkUrl: string | null;
  sortOrder: number | null;
  /** Post destacado (seção POSTS); null nos demais itens. */
  postId?: number | null;
  /** Identificador público do post destacado; links usam ele (#536). */
  postPublicId?: string | null;
  reactionCount?: number | null;
  commentCount?: number | null;
  /** Ajuste de recorte da imagem do card (#519); ausente = padrão. */
  imageFocusX?: number | null;
  imageFocusY?: number | null;
  imageScale?: number | null;
  // Ícone do link social (contatos); null/ausente nas demais seções.
  icon?: string | null;
  // Bloco interno da biblioteca; null/ausente = item comum legado.
  kind?: BlockKind | null;
};

export type BlockKind = 'TEXT' | 'IMAGE' | 'CTA' | 'DIVIDER' | 'LIST' | 'CARD';

export type PortfolioSection = {
  id: number | null;
  type: SectionType;
  title: string | null;
  text: string | null;
  visible: boolean;
  sortOrder: number | null;
  // Estilo de exibição dos itens (opcional; null/ausente = padrão).
  itemLayout?: 'chips' | 'list' | 'cards' | null;
  itemBackgroundColor?: string | null;
  itemTextColor?: string | null;
  itemBorderColor?: string | null;
  itemSize?: 'small' | 'normal' | 'large' | null;
  itemSpacing?: 'compact' | 'normal' | 'spacious' | null;
  // Links sociais: só ícone ou ícone + texto (null = só ícone).
  socialDisplay?: 'icon' | 'icon-text' | null;
  // Alinhamento do texto da seção (null/ausente = padrão atual).
  textAlignment?: 'left' | 'center' | 'right' | 'justify' | null;
  titleAlignment?: 'left' | 'center' | 'right' | 'justify' | null;
  // Largura da caixa de título/texto em % da seção (40–100; null = padrão).
  titleWidthPercent?: number | null;
  textWidthPercent?: number | null;
  items: PortfolioItem[];
};

/** Conteúdo completo do portfólio de um usuário (GET/PUT /templates/me). */
export type Portfolio = {
  publicId: string | null;
  username: string | null;
  displayName: string | null;
  headline: string | null;
  bio: string | null;
  photoUrl: string | null;
  accentColor: string | null;
  headingFont: string | null;
  bodyFont: string | null;
  // Personalização avançada (opcional; null/ausente = visual padrão).
  backgroundColor?: string | null;
  textColor?: string | null;
  headingColor?: string | null;
  buttonColor?: string | null;
  buttonTextColor?: string | null;
  logoColor?: string | null;
  logoText?: string | null;
  // Logo em imagem (opcional; null/ausente = logo em texto/iniciais).
  logoImageUrl?: string | null;
  logoImageAlt?: string | null;
  logoImageHeight?: number | null;
  logoAlignment?: 'left' | 'center' | null;
  ctaText?: string | null;
  // Rótulos editáveis da navbar (null/ausente = texto padrão).
  navProjectsLabel?: string | null;
  navPostsLabel?: string | null;
  navAboutLabel?: string | null;
  navContactLabel?: string | null;
  showNavbar?: boolean | null;
  heroAlignment?: 'left' | 'center' | null;
  containerWidth?: 'narrow' | 'normal' | 'wide' | 'full' | null;
  sectionSpacing?: 'compact' | 'normal' | 'spacious' | null;
  borderRadius?: 'square' | 'rounded' | 'pill' | null;
  buttonStyle?: 'solid' | 'outline' | 'soft' | null;
  // Ajuste da foto do hero (opcional; null/ausente = visual padrão).
  // zoom 1-3, posição X/Y em % (left/top), tamanho = largura em %.
  photoZoom?: number | null;
  photoPositionX?: number | null;
  photoPositionY?: number | null;
  photoSize?: number | null;
  // Forma da máscara da foto e rotação em graus (null = blob, 0).
  photoShape?:
    'blob' | 'circle' | 'rounded' | 'arch' | 'rectangle' | 'none' | null;
  photoRotation?: number | null;
  /** Contadores sociais (somente leitura). */
  followerCount?: number | null;
  followingCount?: number | null;
  followedByMe?: boolean | null;
  mutedByMe?: boolean | null;
  blockedByMe?: boolean | null;
  sections: PortfolioSection[];
};
