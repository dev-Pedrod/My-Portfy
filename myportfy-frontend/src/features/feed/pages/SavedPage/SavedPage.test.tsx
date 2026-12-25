import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import { getFavorites } from '../../api/favorites';
import { SavedPage } from '.';

vi.mock('../../../../routes/layout/Navbar', () => ({
  Navbar: () => <nav aria-label="Navegação principal" />,
}));

vi.mock('../../api/favorites', () => ({
  getFavorites: vi.fn(),
}));

describe('SavedPage', () => {
  // Regressão da #438 (auditoria #734): a Navbar renderizava dentro
  // do contêiner estreito da página e saía espremida/cortada; ela é
  // irmã do <main> da página, nunca filha dele.
  it('navbar fora do main da página', async () => {
    vi.mocked(getFavorites).mockResolvedValue({
      items: [],
      nextCursor: null,
    } as never);
    const { container } = renderWithProviders(<SavedPage />);
    expect(await screen.findByRole('heading', { name: 'Salvos' })).toBeTruthy();
    const nav = screen.getByRole('navigation', {
      name: 'Navegação principal',
    });
    const main = container.querySelector('main');
    expect(main).toBeTruthy();
    expect(main?.contains(nav)).toBe(false);
  });
});
