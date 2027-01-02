import { describe, expect, it } from 'vitest';

import { Gender } from '../../../../shared/types/user';
import {
  isBiographyWithinRules,
  isOtherGender,
  nextBiographyValue,
  validateGenderDescription,
  type ProfileForm,
} from './profile-form';

const formBase: ProfileForm = {
  fullName: '',
  birthDate: '',
  gender: '',
  genderDescription: '',
  username: '',
  email: '',
  biography: '',
};

describe('regras da biografia (#1045)', () => {
  it('aceita texto simples, vazio e os tetos exatos', () => {
    expect(isBiographyWithinRules('')).toBe(true);
    expect(isBiographyWithinRules('Bio curta')).toBe(true);
    expect(isBiographyWithinRules('a'.repeat(255))).toBe(true);
    // 3 quebras = 4 linhas, com 1 linha em branco no meio.
    expect(isBiographyWithinRules('um\n\ndois\ntrês')).toBe(true);
  });

  it('recusa acima de 255 caracteres', () => {
    expect(isBiographyWithinRules('a'.repeat(256))).toBe(false);
  });

  it('recusa a quarta quebra de linha', () => {
    expect(isBiographyWithinRules('um\ndois\ntrês\nquatro\ncinco')).toBe(false);
  });

  it('recusa duas linhas em branco seguidas', () => {
    expect(isBiographyWithinRules('um\n\n\ndois')).toBe(false);
    expect(isBiographyWithinRules('um\n\ndois')).toBe(true);
  });

  it('nextBiographyValue segura o último valor válido', () => {
    const atual = 'um\ndois';
    expect(nextBiographyValue(atual, 'um\ndois\ntrês')).toBe('um\ndois\ntrês');
    expect(nextBiographyValue(atual, 'um\n\n\ndois')).toBe(atual);
    expect(nextBiographyValue(atual, 'a'.repeat(256))).toBe(atual);
  });
});

describe('texto livre do gênero Outro na edição (#1128)', () => {
  // A API e o select trabalham com o nome do enum em maiúsculas.
  const outro = 'OTHER' as Gender;

  it('isOtherGender só reconhece o Outro', () => {
    expect(isOtherGender(outro)).toBe(true);
    expect(isOtherGender('MALE' as Gender)).toBe(false);
    expect(isOtherGender('FEMALE' as Gender)).toBe(false);
    expect(isOtherGender('')).toBe(false);
  });

  it('aceita vazio e o teto exato de 60 com gênero Outro', () => {
    expect(
      validateGenderDescription({ ...formBase, gender: outro }),
    ).toBeNull();
    expect(
      validateGenderDescription({
        ...formBase,
        gender: outro,
        genderDescription: 'a'.repeat(60),
      }),
    ).toBeNull();
  });

  it('barra acima de 60 com a mensagem do cadastro', () => {
    expect(
      validateGenderDescription({
        ...formBase,
        gender: outro,
        genderDescription: 'a'.repeat(61),
      }),
    ).toBe('A descrição deve ter no máximo 60 caracteres.');
  });

  it('fora do Outro o texto não é validado', () => {
    expect(
      validateGenderDescription({
        ...formBase,
        gender: 'FEMALE' as Gender,
        genderDescription: 'a'.repeat(61),
      }),
    ).toBeNull();
  });
});
