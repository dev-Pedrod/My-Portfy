import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../../../test/render';
import { Footer } from '.';

describe('Footer', () => {
  it('não usa h1 e mantém hierarquia com h2', () => {
    const { container } = renderWithProviders(<Footer />);
    expect(container.querySelectorAll('h1')).toHaveLength(0);
    expect(
      screen.getByRole('heading', { level: 2, name: /sobre nós/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: /desenvolvedor/i }),
    ).toBeInTheDocument();
  });

  it('links de ícone têm aria-label e grafia LinkedIn/GitHub', () => {
    renderWithProviders(<Footer />);
    expect(
      screen.getAllByRole('link', { name: /linkedin do desenvolvedor/i })
        .length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole('link', { name: /github do desenvolvedor/i }).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText('LinkedIn').length).toBeGreaterThan(0);
    expect(screen.getAllByText('GitHub').length).toBeGreaterThan(0);
    expect(screen.queryByText('...')).not.toBeInTheDocument();
  });

  it('rodapé em pt-BR', () => {
    renderWithProviders(<Footer />);
    expect(
      screen.getByText(/todos os direitos reservados/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/all rights reserved/i)).not.toBeInTheDocument();
  });
});
