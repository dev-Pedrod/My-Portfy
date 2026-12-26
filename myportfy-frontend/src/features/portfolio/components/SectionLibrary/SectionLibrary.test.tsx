import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import { SectionLibrary } from '.';

describe('SectionLibrary', () => {
  it('busca, filtra por categoria e adiciona pelo clique', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    renderWithProviders(
      <SectionLibrary onAdd={onAdd} disabledReason={() => null} />,
    );

    expect(screen.getByText('Projetos em cards')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Buscar seção pronta'), 'depoimento');
    expect(
      screen.getByText('Cards com elogios de clientes e colegas'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Projetos em cards')).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Adicionar seção Depoimentos' }),
    );
    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'depoimentos' }),
    );

    await user.clear(screen.getByLabelText('Buscar seção pronta'));
    await user.click(screen.getByRole('button', { name: 'Contato' }));
    expect(screen.getByText('Contato e redes sociais')).toBeInTheDocument();
    expect(
      screen.queryByText('Cards com elogios de clientes e colegas'),
    ).not.toBeInTheDocument();
  });

  it('preset indisponível mostra o motivo e não adiciona', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    renderWithProviders(
      <SectionLibrary
        onAdd={onAdd}
        disabledReason={(preset) =>
          preset.id === 'publicacoes' ? 'Já existe no seu portfólio.' : null
        }
      />,
    );

    expect(screen.getByText('Já existe no seu portfólio.')).toBeInTheDocument();
    const button = screen.getByRole('button', {
      name: 'Adicionar seção Publicações destacadas',
    });
    expect(button).toBeDisabled();
    await user.click(button);
    expect(onAdd).not.toHaveBeenCalled();
  });
});
