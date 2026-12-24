import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import type { FeedSort } from '../../hooks/useFeed';
import { FilterBar } from './FilterBar';

/*
 * O jsdom não avalia media queries: a apresentação do celular
 * (seletor compacto) fica com display:none nos estilos base e a
 * do desktop, visível. Por isso as consultas do seletor usam
 * `hidden: true` e os cliques nele são fireEvent — no navegador
 * real quem aparece é ele, e as abas somem.
 */
function renderBar(sort: FeedSort = 'recent') {
  const onSelectScope = vi.fn();
  const onSelectSort = vi.fn();
  renderWithProviders(
    <FilterBar
      scope="general"
      sort={sort}
      onSelectScope={onSelectScope}
      onSelectSort={onSelectSort}
    />,
  );
  return { onSelectScope, onSelectSort };
}

const sortTrigger = (label: string) =>
  screen.getByRole('button', { name: `Ordenação: ${label}`, hidden: true });

describe('FilterBar', () => {
  it('desktop: escopo e ordenação seguem como abas de texto', async () => {
    const user = userEvent.setup();
    const { onSelectScope, onSelectSort } = renderBar();

    await user.click(screen.getByRole('button', { name: 'Seguindo' }));
    expect(onSelectScope).toHaveBeenCalledWith('following');

    const recent = screen.getByRole('button', { name: 'Mais recentes' });
    expect(recent).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Relevância' }));
    expect(onSelectSort).toHaveBeenCalledWith('relevant');
  });

  it('seletor compacto mostra a ordenação atual', () => {
    renderBar('relevant');

    expect(sortTrigger('Relevância')).toBeInTheDocument();
    expect(sortTrigger('Relevância')).toHaveAttribute('aria-expanded', 'false');
  });

  it('abrir o menu mostra as duas opções, com a ativa marcada', () => {
    renderBar('recent');

    fireEvent.click(sortTrigger('Mais recentes'));

    const menu = screen.getByRole('menu', { hidden: true });
    expect(
      within(menu).getByRole('menuitemradio', {
        name: 'Mais recentes',
        hidden: true,
      }),
    ).toHaveAttribute('aria-checked', 'true');
    expect(
      within(menu).getByRole('menuitemradio', {
        name: 'Relevância',
        hidden: true,
      }),
    ).toHaveAttribute('aria-checked', 'false');
  });

  it('escolher a outra opção chama a troca e fecha o menu', () => {
    const { onSelectSort } = renderBar('recent');

    fireEvent.click(sortTrigger('Mais recentes'));
    const menu = screen.getByRole('menu', { hidden: true });
    fireEvent.click(
      within(menu).getByRole('menuitemradio', {
        name: 'Relevância',
        hidden: true,
      }),
    );

    expect(onSelectSort).toHaveBeenCalledWith('relevant');
    expect(
      screen.queryByRole('menu', { hidden: true }),
    ).not.toBeInTheDocument();
  });

  it('tocar fora do seletor fecha o menu sem trocar a ordenação', () => {
    const onSelectSort = vi.fn();
    renderWithProviders(
      <>
        <FilterBar
          scope="general"
          sort="recent"
          onSelectScope={vi.fn()}
          onSelectSort={onSelectSort}
        />
        <button type="button">Fora do menu</button>
      </>,
    );

    fireEvent.click(sortTrigger('Mais recentes'));
    expect(screen.getByRole('menu', { hidden: true })).toBeInTheDocument();

    fireEvent.pointerDown(screen.getByRole('button', { name: 'Fora do menu' }));

    expect(
      screen.queryByRole('menu', { hidden: true }),
    ).not.toBeInTheDocument();
    expect(onSelectSort).not.toHaveBeenCalled();
  });
});
