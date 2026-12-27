import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { UserError } from '../../../../shared/types/user';
import { renderWithProviders } from '../../../../test/render';
import type { UsernameAvailabilityState } from '../../hooks/useUsernameAvailability';
import type { SignupForm } from './signup-form';
import { StepAccount } from './StepAccount';

const form: SignupForm = {
  email: 'joao@example.com',
  fullName: 'João Pedro',
  username: 'joao.pedro',
  birthDate: '',
  gender: '',
  genderDescription: '',
};

function renderStepAccount(
  errors: UserError = {},
  usernameAvailability: UsernameAvailabilityState = 'idle',
) {
  return renderWithProviders(
    <StepAccount
      data={form}
      errors={errors}
      onChange={vi.fn()}
      usernameAvailability={usernameAvailability}
    />,
  );
}

/** A linha de mensagem é o irmão logo depois da caixa do input. */
function messageLineAfterUsernameInput() {
  const input = screen.getByLabelText(/nome de usuário/i);
  return input.parentElement?.nextElementSibling;
}

describe('StepAccount — linha única de mensagem do usuário (#923)', () => {
  it('nome em uso aparece na linha colada no campo, sem slot vazio antes', () => {
    const { container } = renderStepAccount({}, 'taken');
    const hint = screen.getByText(/este nome de usuário já está em uso/i);
    expect(messageLineAfterUsernameInput()).toBe(hint);
    expect(container.querySelector('#username-error')).toBeNull();
    expect(hint.nextElementSibling?.textContent).toMatch(/myportfy\.app/);
  });

  it('nome livre aparece na linha colada no campo, sem slot vazio antes', () => {
    const { container } = renderStepAccount({}, 'available');
    const hint = screen.getByText(/@joao\.pedro está livre/i);
    expect(messageLineAfterUsernameInput()).toBe(hint);
    expect(container.querySelector('#username-error')).toBeNull();
  });

  it('verificando aparece na linha colada no campo, sem slot vazio antes', () => {
    const { container } = renderStepAccount({}, 'checking');
    const hint = screen.getByText(/verificando disponibilidade do nome/i);
    expect(messageLineAfterUsernameInput()).toBe(hint);
    expect(container.querySelector('#username-error')).toBeNull();
  });

  it('erro do campo tem precedência sobre a dica de disponibilidade', () => {
    renderStepAccount(
      { username: 'Use somente letras, números e ._- entre as letras.' },
      'taken',
    );
    const error = screen.getByText(/use somente letras/i);
    expect(error).toHaveAttribute('id', 'username-error');
    expect(error).toHaveAttribute('role', 'alert');
    expect(messageLineAfterUsernameInput()).toBe(error);
    expect(
      screen.queryByText(/este nome de usuário já está em uso/i),
    ).toBeNull();
  });

  it('sem erro nem disponibilidade, uma única linha vazia reserva a altura', () => {
    const { container } = renderStepAccount({}, 'idle');
    const reserved = container.querySelector('#username-error');
    expect(reserved).not.toBeNull();
    expect(reserved?.textContent).toBe('');
    expect(messageLineAfterUsernameInput()).toBe(reserved);
    expect(reserved?.nextElementSibling?.textContent).toMatch(/myportfy\.app/);
  });
});
