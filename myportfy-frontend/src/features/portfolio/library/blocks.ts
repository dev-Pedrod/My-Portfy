import type { PortfolioItem, PortfolioSection } from '../types';
import { item } from './sections';

export const MAX_ITEMS = 30;

/** Tipo MIME do arrastar de bloco interno para dentro de uma seção. */
export const BLOCK_DRAG_TYPE = 'application/x-myportfy-block';

export type BlockPreset = {
  id: string;
  kind: NonNullable<PortfolioItem['kind']>;
  name: string;
  description: string;
  build: () => PortfolioItem;
};

/**
 * Blocos menores que entram dentro de uma seção existente. São itens
 * comuns com `kind` marcado: persistem no mesmo PUT /templates/me,
 * herdam tema/fontes e portfólios antigos (kind ausente) não mudam.
 */
export const BLOCK_PRESETS: BlockPreset[] = [
  {
    id: 'bloco-texto',
    kind: 'TEXT',
    name: 'Bloco de texto',
    description: 'Título e parágrafo editáveis',
    build: () =>
      item({
        kind: 'TEXT',
        title: 'Novo título',
        description:
          'Escreva aqui o texto deste bloco. Clique no lápis para editar com formatação.',
      }),
  },
  {
    id: 'bloco-imagem',
    kind: 'IMAGE',
    name: 'Imagem',
    description: 'Foto com legenda opcional',
    build: () => item({ kind: 'IMAGE', title: 'Legenda da imagem' }),
  },
  {
    id: 'bloco-cta',
    kind: 'CTA',
    name: 'Botão / chamada',
    description: 'Botão de ação com link',
    build: () => item({ kind: 'CTA', title: 'Falar comigo', linkUrl: null }),
  },
  {
    id: 'bloco-divisor',
    kind: 'DIVIDER',
    name: 'Divisor',
    description: 'Linha para separar conteúdos',
    build: () => item({ kind: 'DIVIDER' }),
  },
  {
    id: 'bloco-lista',
    kind: 'LIST',
    name: 'Lista',
    description: 'Itens um por linha',
    build: () =>
      item({
        kind: 'LIST',
        title: 'Destaques',
        description: 'Primeiro item\nSegundo item\nTerceiro item',
      }),
  },
  {
    id: 'bloco-card',
    kind: 'CARD',
    name: 'Card',
    description: 'Card com foto, título e texto',
    build: () =>
      item({
        kind: 'CARD',
        title: 'Novo card',
        description: 'Texto do card. Clique na foto para trocar a imagem.',
      }),
  },
];

export function blockById(id: string): BlockPreset | undefined {
  return BLOCK_PRESETS.find((block) => block.id === id);
}

/** Seção pronta para virar preset próprio: sem id nem vínculos. */
export function sectionAsPreset(section: PortfolioSection): PortfolioSection {
  return {
    ...section,
    id: null,
    sortOrder: null,
    items: section.items.map((sectionItem) => ({
      ...sectionItem,
      postPublicId: null,
      reactionCount: null,
      commentCount: null,
    })),
  };
}
