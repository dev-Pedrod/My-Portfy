import { describe, expect, it } from 'vitest';

import padraoB from '../../assets/images/padrao-b.svg';
import padraoBDark from '../../assets/images/padrao-b-dark.svg';
import f3 from '../../assets/images/personas/f3.svg';
import { LEGACY_DEFAULT_AVATAR_URL, resolveAvatarUrl } from './avatar';
import { builderAvatarSrc, DEFAULT_BUILDER_CONFIG } from './avatarBuilder';

const PERSONA_CHOICE = '{"kind":"PERSONA","id":"f3"}';
const CUSTOM_CHOICE = JSON.stringify({
  kind: 'CUSTOM',
  ...DEFAULT_BUILDER_CONFIG,
});

describe('resolveAvatarUrl', () => {
  it('sem foto e sem escolha, usa a bolinha para qualquer gênero (#1166)', () => {
    expect(resolveAvatarUrl({ gender: 'FEMALE' })).toBe(padraoB);
    expect(resolveAvatarUrl({ gender: 'MALE' })).toBe(padraoB);
    expect(resolveAvatarUrl({ gender: 'OTHER' })).toBe(padraoB);
    expect(resolveAvatarUrl({})).toBe(padraoB);
    expect(resolveAvatarUrl()).toBe(padraoB);
    expect(resolveAvatarUrl(null)).toBe(padraoB);
  });

  it('ignora a foto padrão legada (People.svg) e cai na bolinha', () => {
    expect(
      resolveAvatarUrl({
        profilePictureURL: LEGACY_DEFAULT_AVATAR_URL,
        gender: 'FEMALE',
      }),
    ).toBe(padraoB);
    expect(
      resolveAvatarUrl({
        profilePictureURL: 'https://my-portfy.s3.amazonaws.com/People.svg?v=1',
      }),
    ).toBe(padraoB);
  });

  it('sem foto, o avatar da galeria escolhido vence a bolinha', () => {
    expect(resolveAvatarUrl({ avatarChoice: PERSONA_CHOICE })).toBe(f3);
    expect(
      resolveAvatarUrl({
        profilePictureURL: LEGACY_DEFAULT_AVATAR_URL,
        avatarChoice: PERSONA_CHOICE,
      }),
    ).toBe(f3);
  });

  it('sem foto, o avatar montado resolve para o SVG composto no cliente', () => {
    expect(resolveAvatarUrl({ avatarChoice: CUSTOM_CHOICE })).toBe(
      builderAvatarSrc(DEFAULT_BUILDER_CONFIG),
    );
  });

  it('documento de escolha quebrado ou fora das listas cai na bolinha', () => {
    expect(resolveAvatarUrl({ avatarChoice: '{quebrado' })).toBe(padraoB);
    expect(
      resolveAvatarUrl({ avatarChoice: '{"kind":"PERSONA","id":"f9"}' }),
    ).toBe(padraoB);
    expect(resolveAvatarUrl({ avatarChoice: '' })).toBe(padraoB);
  });

  it('foto real vence sobre a escolha e sobre a bolinha', () => {
    const photo = 'https://cdn.example.com/users/ana.jpg';
    expect(
      resolveAvatarUrl({
        profilePictureURL: photo,
        avatarChoice: PERSONA_CHOICE,
      }),
    ).toBe(photo);
    expect(resolveAvatarUrl({ profilePictureURL: photo })).toBe(photo);
  });

  it('foto no Cloudinary vira derivada de 256px para o avatar (#523)', () => {
    const photo =
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto:best/v1/myportfy/USER-ana.jpg';
    expect(resolveAvatarUrl({ profilePictureURL: photo })).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto:good,w_256,c_limit/v1/myportfy/USER-ana.jpg',
    );
  });

  it('no escuro, a bolinha usa a variante dark e a escolha não muda (#873)', () => {
    expect(resolveAvatarUrl({ gender: 'FEMALE' }, true)).toBe(padraoBDark);
    expect(resolveAvatarUrl(null, true)).toBe(padraoBDark);
    expect(resolveAvatarUrl({ avatarChoice: PERSONA_CHOICE }, true)).toBe(f3);
    expect(resolveAvatarUrl({ avatarChoice: CUSTOM_CHOICE }, true)).toBe(
      builderAvatarSrc(DEFAULT_BUILDER_CONFIG),
    );
  });

  it('no escuro, foto real segue a mesma e a legada cai na bolinha dark', () => {
    const photo = 'https://cdn.example.com/users/ana.jpg';
    expect(resolveAvatarUrl({ profilePictureURL: photo }, true)).toBe(photo);
    expect(
      resolveAvatarUrl({ profilePictureURL: LEGACY_DEFAULT_AVATAR_URL }, true),
    ).toBe(padraoBDark);
  });

  it('trata foto vazia/em branco como ausência de foto', () => {
    expect(resolveAvatarUrl({ profilePictureURL: '  ' })).toBe(padraoB);
    expect(resolveAvatarUrl({ profilePictureURL: null })).toBe(padraoB);
  });
});
