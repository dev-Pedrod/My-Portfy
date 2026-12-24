import { describe, expect, it } from 'vitest';

import {
  BLOCK_PRESETS,
  LIBRARY_CATEGORIES,
  sectionAsPreset,
  SECTION_PRESETS,
  duplicateSection,
  insertSectionAt,
  moveSectionTo,
  presetById,
  searchPresets,
} from './library';
import type { PortfolioSection } from './types';

const section = (title: string): PortfolioSection => ({
  id: 1,
  type: 'CUSTOM',
  title,
  text: null,
  visible: true,
  sortOrder: null,
  items: [],
});

describe('biblioteca de seções prontas', () => {
  it('cobre as categorias combinadas com presets editáveis', () => {
    for (const category of LIBRARY_CATEGORIES) {
      expect(
        SECTION_PRESETS.some((preset) => preset.category === category),
        category,
      ).toBe(true);
    }
    for (const preset of SECTION_PRESETS) {
      const built = preset.build();
      expect(built.id).toBeNull();
      expect(built.visible).toBe(true);
      expect(built.title?.trim()).toBeTruthy();
      // Conteúdo de exemplo presente (texto ou itens), nunca seção vazia
      // além das publicações, que o usuário escolhe dos próprios posts.
      if (built.type !== 'POSTS') {
        expect(Boolean(built.text) || built.items.length > 0).toBe(true);
      }
    }
  });

  it('cada build é independente (editar uma não altera o preset)', () => {
    const preset = presetById('projetos-cards')!;
    const first = preset.build();
    first.items[0].title = 'Alterado';
    expect(preset.build().items[0].title).not.toBe('Alterado');
  });

  it('busca ignora acento e caixa', () => {
    expect(searchPresets('publicacoes').map((p) => p.id)).toContain(
      'publicacoes',
    );
    expect(searchPresets('HABILIDADES').length).toBeGreaterThan(0);
    expect(searchPresets('depoimento').map((p) => p.id)).toContain(
      'depoimentos',
    );
    expect(searchPresets('xyz-inexistente')).toEqual([]);
    expect(searchPresets('')).toEqual(SECTION_PRESETS);
  });

  it('publicações é preset único', () => {
    expect(presetById('publicacoes')?.uniqueType).toBe('POSTS');
  });
});

describe('operações de seção', () => {
  it('insere na posição pedida e limita ao intervalo válido', () => {
    const sections = [section('A'), section('B')];
    expect(
      insertSectionAt(sections, section('X'), 1).map((s) => s.title),
    ).toEqual(['A', 'X', 'B']);
    expect(
      insertSectionAt(sections, section('X'), 99).map((s) => s.title),
    ).toEqual(['A', 'B', 'X']);
    expect(sections).toHaveLength(2);
  });

  it('reordena arrastando sem mutar a lista original', () => {
    const sections = [section('A'), section('B'), section('C')];
    expect(moveSectionTo(sections, 0, 2).map((s) => s.title)).toEqual([
      'B',
      'C',
      'A',
    ]);
    expect(moveSectionTo(sections, 2, 0).map((s) => s.title)).toEqual([
      'C',
      'A',
      'B',
    ]);
    expect(moveSectionTo(sections, 1, 1)).toBe(sections);
    expect(sections.map((s) => s.title)).toEqual(['A', 'B', 'C']);
  });

  it('duplica sem id e com itens independentes', () => {
    const original: PortfolioSection = {
      ...section('Projetos'),
      type: 'PROJECTS',
      items: [
        {
          title: 'Um',
          subtitle: null,
          description: null,
          imageUrl: null,
          linkUrl: null,
          sortOrder: 0,
        },
      ],
    };
    const copy = duplicateSection(original);
    expect(copy.id).toBeNull();
    expect(copy.title).toBe('Projetos (cópia)');
    copy.items[0].title = 'Mudou';
    expect(original.items[0].title).toBe('Um');
  });
});

describe('biblioteca etapa 2', () => {
  it('blocos cobrem texto, imagem, CTA, divisor, lista e card', () => {
    expect(BLOCK_PRESETS.map((b) => b.kind)).toEqual([
      'TEXT',
      'IMAGE',
      'CTA',
      'DIVIDER',
      'LIST',
      'CARD',
    ]);
    for (const block of BLOCK_PRESETS) {
      expect(block.build().kind).toBe(block.kind);
    }
    expect(BLOCK_PRESETS[0].build()).not.toBe(BLOCK_PRESETS[0].build());
  });

  it('preset próprio sai sem id nem vínculo com post', () => {
    const preset = sectionAsPreset({
      ...section('Minha seção'),
      id: 9,
      sortOrder: 3,
      items: [
        {
          title: 'Post',
          subtitle: null,
          description: null,
          imageUrl: null,
          linkUrl: null,
          sortOrder: 0,
          postPublicId: 'post-42',
          kind: 'CARD',
        },
      ],
    });
    expect(preset.id).toBeNull();
    expect(preset.items[0].postPublicId).toBeNull();
    expect(preset.items[0].kind).toBe('CARD');
  });
});
