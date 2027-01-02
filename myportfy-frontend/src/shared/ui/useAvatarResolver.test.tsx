import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import padraoB from '../../assets/images/padrao-b.svg';
import padraoBDark from '../../assets/images/padrao-b-dark.svg';
import m5 from '../../assets/images/personas/m5.svg';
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

  it('no claro, resolve a bolinha para quem não tem foto nem escolha (#1166)', () => {
    const { unmount } = renderProbe({ gender: 'FEMALE' });
    expect(screen.getByAltText('avatar').getAttribute('src')).toBe(padraoB);
    unmount();

    renderProbe({});
    expect(screen.getByAltText('avatar').getAttribute('src')).toBe(padraoB);
  });

  it('no escuro, resolve a variante dark da bolinha', () => {
    window.localStorage.setItem('myportfy:theme-mode', 'dark');
    const { unmount } = renderProbe({ gender: 'FEMALE' });
    expect(screen.getByAltText('avatar').getAttribute('src')).toBe(padraoBDark);
    unmount();

    renderProbe(null);
    expect(screen.getByAltText('avatar').getAttribute('src')).toBe(padraoBDark);
  });

  it('a escolha da galeria vale nos dois temas', () => {
    const choice = '{"kind":"PERSONA","id":"m5"}';
    const { unmount } = renderProbe({ avatarChoice: choice });
    expect(screen.getByAltText('avatar').getAttribute('src')).toBe(m5);
    unmount();

    window.localStorage.setItem('myportfy:theme-mode', 'dark');
    renderProbe({ avatarChoice: choice });
    expect(screen.getByAltText('avatar').getAttribute('src')).toBe(m5);
  });

  it('quem tem foto real mantém a mesma foto nos dois temas', () => {
    const photo = 'https://cdn.example.com/users/ana.jpg';
    const { unmount } = renderProbe({
      profilePictureURL: photo,
      avatarChoice: '{"kind":"PERSONA","id":"m5"}',
    });
    expect(screen.getByAltText('avatar').getAttribute('src')).toBe(photo);
    unmount();

    window.localStorage.setItem('myportfy:theme-mode', 'dark');
    renderProbe({ profilePictureURL: photo });
    expect(screen.getByAltText('avatar').getAttribute('src')).toBe(photo);
  });
});
