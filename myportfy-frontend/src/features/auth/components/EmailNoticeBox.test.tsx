import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../test/render';
import { resendConfirmationEmail } from '../api/auth';
import { EMAIL_CONFIRMATION_MESSAGES } from '../email-confirmation';
import { EmailNoticeBox } from './EmailNoticeBox';
import source from './EmailNoticeBox.tsx?raw';

vi.mock('../api/auth', async (importOriginal) => {
  const original = await importOriginal<typeof import('../api/auth')>();
  return { ...original, resendConfirmationEmail: vi.fn() };
});

/** Bloco de CSS de um styled component, no padrão dos testes de estilo do repo. */
function blockOf(component: string): string {
  const block = source.match(
    new RegExp(`const ${component} = styled\\.\\w+\`([\\s\\S]*?)\`;`),
  );
  if (!block) throw new Error(`bloco de ${component} não encontrado`);
  return block[1];
}

describe('EmailNoticeBox (#1068)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(resendConfirmationEmail).mockResolvedValue({
      status: 200,
    } as never);
  });

  it('mostra a mensagem da ação e fecha pelo X', async () => {
    const onDismiss = vi.fn();
    renderWithProviders(
      <EmailNoticeBox
        message={EMAIL_CONFIRMATION_MESSAGES.interact}
        onDismiss={onDismiss}
      />,
    );

    expect(screen.getByText(/para interagir/i)).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', {
        name: 'Fechar aviso de confirmação de e-mail',
      }),
    );
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('reenvio chama a API e anuncia no próprio texto', async () => {
    renderWithProviders(
      <EmailNoticeBox
        message={EMAIL_CONFIRMATION_MESSAGES.follow}
        onDismiss={() => undefined}
      />,
    );

    await userEvent.click(
      screen.getByRole('button', { name: 'Reenviar e-mail de confirmação' }),
    );
    expect(resendConfirmationEmail).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByRole('button', {
        name: 'E-mail de confirmação reenviado',
      }),
    ).toBeDisabled();
  });

  it('formato aprovado: menta suave, X no canto superior e reenvio sublinhado, sem botão', () => {
    // Caixa no menta suave do tema.
    expect(blockOf('Box')).toContain('background: ${theme.colors.mintSoft}');
    // X fora da linha das ações: absoluto no canto superior direito.
    const dismiss = blockOf('DismissButton');
    expect(dismiss).toContain('position: absolute');
    expect(dismiss).toContain('top: 0.6rem');
    expect(dismiss).toContain('right: 0.6rem');
    // Reenvio é texto sublinhado, não pílula: sem fundo, sem raio
    // de pílula e sem o fundo navy do botão antigo em arquivo algum.
    const resend = blockOf('ResendText');
    expect(resend).toContain('text-decoration: underline');
    expect(resend).toContain('background: none');
    expect(source).not.toContain('navySurface');
    expect(source).not.toContain('radii.pill');
  });
});
