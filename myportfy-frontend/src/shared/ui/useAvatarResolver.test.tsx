import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import femaleAvatar from '../../assets/images/female_avatar.svg';
import femaleAvatarDark from '../../assets/images/female_avatar-dark.svg';
import maleAvatarDark from '../../assets/images/PeopleAvatar-dark.svg';
import neutralAvatar from '../../assets/images/neutral_avatar.svg';
import neutralAvatarDark from '../../assets/images/neutral_avatar-dark.svg';
import type { AvatarUser } from '../lib/avatar';
import { ThemeModeProvider } from './styles/theme-mode';
import { useAvatarResolver } from './useAvatarResolver';

const Probe = ({ user }: { user?: AvatarUser | null }) => {
  const avatarUrl = useAvatarResolver();
  return <img src={avatarUrl(user)} alt="avatar" />;
};

const renderProbe = (user?: AvatarUser | null) =>
  render(
    <ThemeModeProvider>
      <Probe user={user} />
    </ThemeModeProvider>,
  );

describe('useAvatarResolver', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('no claro, resolve o avatar padrão claro de cada gênero', () => {
    const { unmount } = renderProbe({ gender: 'FEMALE' });
    expect(screen.getByAltText('avatar').getAttribute('src')).toBe(
      femaleAvatar,
    );
    unmount();

    renderProbe({});
    expect(screen.getByAltText('avatar').getAttribute('src')).toBe(
      neutralAvatar,
    );
  });

  it('no escuro, resolve a variante dark do avatar padrão (#873)', () => {
    window.localStorage.setItem('myportfy:theme-mode', 'dark');
    const { unmount } = renderProbe({ gender: 'FEMALE' });
    expect(screen.getByAltText('avatar').getAttribute('src')).toBe(
      femaleAvatarDark,
    );
    unmount();

    renderProbe({ gender: 'MALE' });
    expect(screen.getByAltText('avatar').getAttribute('src')).toBe(
      maleAvatarDark,
    );
  });

  it('no escuro, quem tem foto real mantém a mesma foto', () => {
    window.localStorage.setItem('myportfy:theme-mode', 'dark');
    const photo = 'https://cdn.example.com/users/ana.jpg';
    renderProbe({ profilePictureURL: photo, gender: 'FEMALE' });
    expect(screen.getByAltText('avatar').getAttribute('src')).toBe(photo);
  });

  it('no escuro, usuário sem gênero cai no neutro dark', () => {
    window.localStorage.setItem('myportfy:theme-mode', 'dark');
    renderProbe(null);
    expect(screen.getByAltText('avatar').getAttribute('src')).toBe(
      neutralAvatarDark,
    );
  });
});
