import { describe, expect, it } from 'vitest';

import femaleAvatar from '../../assets/images/female_avatar.svg';
import maleAvatar from '../../assets/images/PeopleAvatar.svg';
import neutralAvatar from '../../assets/images/neutral_avatar.svg';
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

  it('trata foto vazia/em branco como ausência de foto', () => {
    expect(
      resolveAvatarUrl({ profilePictureURL: '  ', gender: 'Female' }),
    ).toBe(femaleAvatar);
    expect(resolveAvatarUrl({ profilePictureURL: null })).toBe(neutralAvatar);
  });
});
