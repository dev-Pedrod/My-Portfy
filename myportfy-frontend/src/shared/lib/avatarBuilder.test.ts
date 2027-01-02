import { describe, expect, it } from 'vitest';

import {
  composeAvatarSvg,
  DEFAULT_BUILDER_CONFIG,
  parseBuilderConfig,
  type BuilderConfig,
} from './avatarBuilder';
import { parseAvatarChoice, serializeAvatarChoice } from './personas';

const CUSTOM: BuilderConfig = {
  skinColor: '92594B',
  hair: 'Pigtails',
  hairColor: 'F2C94C',
  eyes: 'Glasses',
  mouth: 'Laugh',
  facialHair: 'Goatee',
  body: 'Stripes',
  bodyColor: 'F55D81',
};

describe('composeAvatarSvg (#1166)', () => {
  it('compõe as camadas na ordem da biblioteca, com as cores da combinação', () => {
    const svg = composeAvatarSvg(CUSTOM);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('viewBox="0 0 64 64"');
    // Fundo menta do montador.
    expect(svg).toContain('<rect width="64" height="64" fill="#B8EBC5"/>');
    // Pele na cabeça e no nariz, cabelo e barba na cor do cabelo,
    // roupa na cor dela: nenhum marcador sobra na saída.
    expect(svg).not.toContain('__SKIN__');
    expect(svg).not.toContain('__HAIR__');
    expect(svg).not.toContain('__BODY__');
    expect(svg).toContain('#92594B');
    expect(svg).toContain('#F2C94C');
    expect(svg).toContain('#F55D81');
  });

  it('barba None não adiciona camada e careca não usa a cor do cabelo na cabeça', () => {
    const svg = composeAvatarSvg(DEFAULT_BUILDER_CONFIG);
    expect(svg).not.toContain('__HAIR__');
    expect(svg).toContain('#E4A070');
  });
});

describe('parseBuilderConfig (#1166)', () => {
  it('aceita a combinação padrão e rejeita peça fora da lista', () => {
    expect(parseBuilderConfig({ ...DEFAULT_BUILDER_CONFIG })).toEqual(
      DEFAULT_BUILDER_CONFIG,
    );
    expect(
      parseBuilderConfig({ ...DEFAULT_BUILDER_CONFIG, hair: 'RaboDeCavalo' }),
    ).toBeNull();
    expect(
      parseBuilderConfig({ ...DEFAULT_BUILDER_CONFIG, skinColor: '000000' }),
    ).toBeNull();
    expect(parseBuilderConfig(null)).toBeNull();
    expect(parseBuilderConfig('CUSTOM')).toBeNull();
  });
});

describe('documento da escolha (#1166)', () => {
  it('galeria: serializa e lê de volta o id', () => {
    expect(serializeAvatarChoice('n7')).toBe('{"kind":"PERSONA","id":"n7"}');
    expect(parseAvatarChoice('{"kind":"PERSONA","id":"n7"}')).toBe('n7');
    expect(serializeAvatarChoice(null)).toBeNull();
    expect(parseAvatarChoice(null)).toBeNull();
    expect(parseAvatarChoice(undefined)).toBeNull();
  });

  it('montador: serializa e lê de volta a combinação', () => {
    const raw = serializeAvatarChoice({ config: CUSTOM });
    expect(JSON.parse(raw ?? '')).toEqual({ kind: 'CUSTOM', ...CUSTOM });
    expect(parseAvatarChoice(raw)).toEqual({ config: CUSTOM });
  });

  it('documento inválido volta null (padrão), sem quebrar', () => {
    expect(parseAvatarChoice('{quebrado')).toBeNull();
    expect(parseAvatarChoice('{"kind":"PERSONA","id":"x9"}')).toBeNull();
    expect(parseAvatarChoice('{"kind":"CUSTOM","hair":"Bald"}')).toBeNull();
    expect(parseAvatarChoice('{"kind":"OUTRO"}')).toBeNull();
  });
});
