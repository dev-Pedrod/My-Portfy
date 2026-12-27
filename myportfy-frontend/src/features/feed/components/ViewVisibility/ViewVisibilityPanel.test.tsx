import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import { ViewVisibilityPanel, type ViewVisibilityValue } from '.';

function renderPanel(
  overrides: Partial<Parameters<typeof ViewVisibilityPanel>[0]> = {},
) {
  const onSelect = vi.fn<(value: ViewVisibilityValue) => void>();
  const onClose = vi.fn();
  renderWithProviders(
    <ViewVisibilityPanel
      isOpen
      value={null}
      accountDefault="ONLY_AUTHOR"
      onSelect={onSelect}
      onClose={onClose}
      {...overrides}
    />,
  );
  return { onSelect, onClose };
}

describe('ViewVisibilityPanel (#853)', () => {
  it('mostra o estado efetivo e os três estados com o atual marcado', () => {
    renderPanel();
    expect(screen.getByText('Visualizações: só você')).toBeInTheDocument();
    expect(
      screen.getByRole('radio', { name: /Seguir o padrão da conta/ }),
    ).toHaveAttribute('aria-checked', 'true');
    expect(
      screen.getByRole('radio', { name: /Mostrar neste post/ }),
    ).toHaveAttribute('aria-checked', 'false');
    expect(
      screen.getByRole('radio', { name: /Ocultar neste post/ }),
    ).toHaveAttribute('aria-checked', 'false');
    // A opção de seguir explica o padrão atual da conta.
    expect(
      screen.getByText(
        'Hoje, o padrão da conta mostra o contador só para você.',
      ),
    ).toBeInTheDocument();
  });

  it('override PUBLIC marca "Mostrar neste post" e o título vira "todos"', () => {
    renderPanel({ value: 'PUBLIC' });
    expect(screen.getByText('Visualizações: todos')).toBeInTheDocument();
    expect(
      screen.getByRole('radio', { name: /Mostrar neste post/ }),
    ).toHaveAttribute('aria-checked', 'true');
  });

  it('clicar numa opção chama onSelect com o valor dela, inclusive o null', async () => {
    const { onSelect } = renderPanel({ value: 'PUBLIC' });
    await userEvent.click(
      screen.getByRole('radio', { name: /Ocultar neste post/ }),
    );
    expect(onSelect).toHaveBeenCalledWith('ONLY_AUTHOR');
    await userEvent.click(
      screen.getByRole('radio', { name: /Seguir o padrão da conta/ }),
    );
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it('pendente desabilita as opções e o erro aparece dentro do painel', () => {
    renderPanel({ pending: true, error: 'Não foi possível salvar.' });
    expect(
      screen.getByRole('radio', { name: /Mostrar neste post/ }),
    ).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Não foi possível salvar.',
    );
  });

  it('Fechar chama onClose', async () => {
    const { onClose } = renderPanel();
    await userEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('fechado, não renderiza nada', () => {
    renderPanel({ isOpen: false });
    expect(
      screen.queryByRole('dialog', { name: 'Visibilidade das visualizações' }),
    ).not.toBeInTheDocument();
  });
});
