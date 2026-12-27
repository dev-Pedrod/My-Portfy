import { describe, expect, it } from 'vitest';

import femaleAvatar from '../../assets/images/female_avatar.svg';
import femaleAvatarDark from '../../assets/images/female_avatar-dark.svg';
import maleAvatar from '../../assets/images/PeopleAvatar.svg';
import maleAvatarDark from '../../assets/images/PeopleAvatar-dark.svg';
import neutralAvatar from '../../assets/images/neutral_avatar.svg';
import neutralAvatarDark from '../../assets/images/neutral_avatar-dark.svg';
import { LEGACY_DEFAULT_AVATAR_URL, resolveAvatarUrl } from './avatar';

describe('resolveAvatarUrl', () => {
  it('usa o avatar feminino para FEMALE e Female', () => {
    expect(resolveAvatarUrl({ gender: 'FEMALE' })).toBe(femaleAvatar);
    expect(resolveAvatarUrl({ gender: 'Female' })).toBe(femaleAvatar);
  });

  it('usa o avatar masculino para MALE e Male', () => {
    expect(resolveAvatarUrl({ gender: 'MALE' })).toBe(maleAvatar);
    expect(resolveAvatarUrl({ gender: 'Male' })).toBe(maleAvatar);
  });

  it('usa o avatar neutro para outro gênero, ausente ou usuário vazio', () => {
    expect(resolveAvatarUrl({ gender: 'OTHER' })).toBe(neutralAvatar);
    expect(resolveAvatarUrl({ gender: 'Other' })).toBe(neutralAvatar);
    expect(resolveAvatarUrl({})).toBe(neutralAvatar);
    expect(resolveAvatarUrl()).toBe(neutralAvatar);
    expect(resolveAvatarUrl(null)).toBe(neutralAvatar);
  });

  it('ignora a foto padrão legada (People.svg) e cai no avatar do gênero', () => {
    expect(
      resolveAvatarUrl({
        profilePictureURL: LEGACY_DEFAULT_AVATAR_URL,
        gender: 'FEMALE',
      }),
    ).toBe(femaleAvatar);
    expect(
      resolveAvatarUrl({ profilePictureURL: LEGACY_DEFAULT_AVATAR_URL }),
    ).toBe(neutralAvatar);
    expect(
      resolveAvatarUrl({
        profilePictureURL: 'https://my-portfy.s3.amazonaws.com/People.svg?v=1',
        gender: 'MALE',
      }),
    ).toBe(maleAvatar);
  });

  it('foto real vence sobre o avatar padrão de qualquer gênero', () => {
    const photo = 'https://cdn.example.com/users/ana.jpg';
    expect(
      resolveAvatarUrl({ profilePictureURL: photo, gender: 'FEMALE' }),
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

  it('no escuro, usa a variante dark do avatar padrão de cada gênero (#873)', () => {
    expect(resolveAvatarUrl({ gender: 'FEMALE' }, true)).toBe(femaleAvatarDark);
    expect(resolveAvatarUrl({ gender: 'Female' }, true)).toBe(femaleAvatarDark);
    expect(resolveAvatarUrl({ gender: 'MALE' }, true)).toBe(maleAvatarDark);
    expect(resolveAvatarUrl({ gender: 'OTHER' }, true)).toBe(neutralAvatarDark);
    expect(resolveAvatarUrl({}, true)).toBe(neutralAvatarDark);
    expect(resolveAvatarUrl(null, true)).toBe(neutralAvatarDark);
  });

  it('no escuro, foto real segue a mesma e a legada cai no padrão dark (#873)', () => {
    const photo = 'https://cdn.example.com/users/ana.jpg';
    expect(resolveAvatarUrl({ profilePictureURL: photo }, true)).toBe(photo);
    expect(
      resolveAvatarUrl(
        { profilePictureURL: LEGACY_DEFAULT_AVATAR_URL, gender: 'MALE' },
        true,
      ),
    ).toBe(maleAvatarDark);
  });

  it('trata foto vazia/em branco como ausência de foto', () => {
    expect(
      resolveAvatarUrl({ profilePictureURL: '  ', gender: 'Female' }),
    ).toBe(femaleAvatar);
    expect(resolveAvatarUrl({ profilePictureURL: null })).toBe(neutralAvatar);
  });
});
