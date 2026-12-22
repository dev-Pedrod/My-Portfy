import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import { PWDRequisite } from '.';

describe('PWDRequisite', () => {
  it('lista os três requisitos da senha', () => {
    renderWithProviders(
      <PWDRequisite
        capsLetterFlag={false}
        numberFlag={false}
        lengthFlag={false}
      />,
    );

    expect(screen.getByText(/pelo menos um número/i)).toBeInTheDocument();
    expect(screen.getByText(/pelo menos 8 caracteres/i)).toBeInTheDocument();
    expect(
      screen.getByText(/pelo menos uma letra maiúscula/i),
    ).toBeInTheDocument();
  });

  it('marca requisito atendido com a cor de sucesso do tema', () => {
    renderWithProviders(
      <PWDRequisite capsLetterFlag numberFlag={false} lengthFlag />,
    );

    // mintDark (#0E7A4F): contraste AA sobre fundo claro
    expect(screen.getByText(/letra maiúscula/i)).toHaveStyle({
      color: '#0E7A4F',
    });
    expect(screen.getByText(/um número/i)).toHaveStyle({ color: '#DC143C' });
  });
});
