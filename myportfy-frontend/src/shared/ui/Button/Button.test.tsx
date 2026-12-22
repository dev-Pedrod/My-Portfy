import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../test/render';
import { Button } from '.';

describe('Button', () => {
  it('renderiza um botão clicável', async () => {
    const onClick = vi.fn();
    renderWithProviders(<Button onClick={onClick}>Entrar</Button>);

    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('não dispara clique quando desabilitado', async () => {
    const onClick = vi.fn();
    renderWithProviders(
      <Button onClick={onClick} disabled>
        Entrar
      </Button>,
    );

    const button = screen.getByRole('button', { name: 'Entrar' });
    expect(button).toBeDisabled();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('em loading fica desabilitado e sinaliza aria-busy', () => {
    renderWithProviders(<Button loading>Salvando</Button>);

    const button = screen.getByRole('button', { name: /salvando/i });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
  });

  it('renderiza como link de rota', () => {
    renderWithProviders(
      <Button type="link" to="/signup">
        Cadastrar
      </Button>,
    );

    expect(screen.getByRole('link', { name: 'Cadastrar' })).toHaveAttribute(
      'href',
      '/signup',
    );
  });
});
