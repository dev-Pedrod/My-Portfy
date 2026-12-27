import { render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { describe, expect, it } from 'vitest';

import { theme } from '../styles/theme';
import {
  CommentSkeleton,
  NotificationSkeleton,
  PortfolioSkeleton,
  PostSkeleton,
  ProfileSkeleton,
  ReactorListSkeleton,
  UserRowSkeleton,
} from '.';

function renderSkeleton(ui: React.ReactNode) {
  return render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);
}

describe('Skeleton (#636)', () => {
  it('PostSkeleton anuncia o carregamento e desenha os itens pedidos', () => {
    const { container } = renderSkeleton(<PostSkeleton count={3} />);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Carregando publicações',
    );
    // 3 quadros de post (cada um é o primeiro filho com borda inferior).
    expect(container.querySelectorAll('[aria-hidden="true"]')).toHaveLength(3);
  });

  it('ReactorListSkeleton anuncia as reações e desenha as linhas pedidas', () => {
    const { container } = renderSkeleton(<ReactorListSkeleton count={2} />);
    expect(screen.getByRole('status')).toHaveTextContent('Carregando reações');
    expect(container.querySelectorAll('[aria-hidden="true"]')).toHaveLength(2);
  });

  it('CommentSkeleton, NotificationSkeleton e UserRowSkeleton têm status próprio', () => {
    renderSkeleton(<CommentSkeleton count={2} />);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Carregando comentários',
    );
  });

  it('NotificationSkeleton anuncia notificações', () => {
    renderSkeleton(<NotificationSkeleton count={2} />);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Carregando notificações',
    );
  });

  it('UserRowSkeleton anuncia resultados', () => {
    renderSkeleton(<UserRowSkeleton count={2} />);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Carregando resultados',
    );
  });

  it('ProfileSkeleton anuncia o perfil (e traz posts embaixo)', () => {
    renderSkeleton(<ProfileSkeleton />);
    const statuses = screen.getAllByRole('status');
    expect(statuses[0]).toHaveTextContent('Carregando perfil');
  });

  it('PortfolioSkeleton anuncia o portfólio', () => {
    renderSkeleton(<PortfolioSkeleton />);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Carregando portfólio',
    );
  });
});
