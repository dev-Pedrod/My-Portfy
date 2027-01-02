import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../../../test/render';
import { Footer } from '.';

describe('Footer', () => {
  it('links com destino real são links de verdade', () => {
    renderWithProviders(<Footer />);
    expect(screen.getByRole('link', { name: 'Início' })).toHaveAttribute(
      'href',
      '/',
    );
    expect(screen.getByRole('link', { name: 'Modelos' })).toHaveAttribute(
      'href',
      '/#templates',
    );
    expect(screen.getByRole('link', { name: 'Entrar' })).toHaveAttribute(
      'href',
      '/signin',
    );
    expect(screen.getByRole('link', { name: 'Criar conta' })).toHaveAttribute(
      'href',
      '/signup',
    );
  });

  it('Termos e Privacidade já são links pras rotas futuras', () => {
    renderWithProviders(<Footer />);
    expect(screen.getByRole('link', { name: 'Termos de Uso' })).toHaveAttribute(
      'href',
      '/termos',
    );
    expect(screen.getByRole('link', { name: 'Privacidade' })).toHaveAttribute(
      'href',
      '/privacidade',
    );
  });

  it('assinatura só com o ano corrente e a marca, em pt-BR', () => {
    renderWithProviders(<Footer />);
    expect(
      screen.getByText(`© ${new Date().getFullYear()} My-Portfy`),
    ).toBeInTheDocument();
    expect(screen.queryByText(/direitos reservados/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/all rights reserved/i)).not.toBeInTheDocument();
  });

  it('sem colunas nem títulos de seção', () => {
    const { container } = renderWithProviders(<Footer />);
    expect(container.querySelectorAll('h1, h2')).toHaveLength(0);
    expect(screen.queryByText('Sobre Nós')).not.toBeInTheDocument();
    expect(screen.queryByText('Desenvolvedor')).not.toBeInTheDocument();
  });
});
