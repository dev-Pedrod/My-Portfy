import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from 'styled-components';
import { describe, expect, it, vi } from 'vitest';
import { theme } from '../styles/theme';
import { ProfileLink } from './index';

const wrap = (ui: React.ReactNode) =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter>{ui}</MemoryRouter>
    </ThemeProvider>,
  );

describe('ProfileLink', () => {
  it('links to /:username and does not trigger the parent card', async () => {
    const parent = vi.fn();
    wrap(
      <div onClick={parent}>
        <ProfileLink username="maria">Maria</ProfileLink>
      </div>,
    );
    const link = screen.getByRole('link', { name: /ver perfil de @maria/i });
    expect(link).toHaveAttribute('href', '/u/maria');
    await userEvent.click(link);
    expect(parent).not.toHaveBeenCalled();
  });
  it('renders plain content without username', () => {
    wrap(<ProfileLink username={null}>Sem perfil</ProfileLink>);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('Sem perfil')).toBeInTheDocument();
  });
});
