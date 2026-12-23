import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '../../../../shared/ui/toast';
import { renderWithProviders } from '../../../../test/render';
import {
  getExternalIdentities,
  getExternalProviders,
  unlinkExternalIdentity,
} from '../../../auth/api/external';
import { ConnectedAccounts } from '.';

vi.mock('../../../auth/api/external', () => ({
  getExternalIdentities: vi.fn(),
  getExternalProviders: vi.fn(),
  unlinkExternalIdentity: vi.fn(),
  externalAuthorizeUrl: (provider: string, intent?: string) =>
    `http://localhost:8080/auth/oauth/${provider.toLowerCase()}/authorize${
      intent === 'link' ? '?intent=link' : ''
    }`,
}));

const identitiesMock = vi.mocked(getExternalIdentities);
const providersMock = vi.mocked(getExternalProviders);
const unlinkMock = vi.mocked(unlinkExternalIdentity);

function renderAccounts() {
  return renderWithProviders(
    <ToastProvider>
      <ConnectedAccounts />
    </ToastProvider>,
    '/settings',
  );
}

describe('ConnectedAccounts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    unlinkMock.mockResolvedValue(undefined);
  });

  it('lista o vínculo com e-mail e desconecta', async () => {
    identitiesMock.mockResolvedValue([
      {
        provider: 'GITHUB',
        emailAtLink: 'joao@github.example.com',
        emailVerified: true,
        linkedAt: '2026-12-20T10:00:00',
        lastLoginAt: null,
      },
    ]);
    providersMock.mockResolvedValue([{ provider: 'GITHUB' }]);
    renderAccounts();

    expect(await screen.findByText('GitHub')).toBeInTheDocument();
    expect(screen.getByText(/joao@github\.example\.com/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Desconectar' }));

    expect(unlinkMock).toHaveBeenCalledWith('GITHUB');
    expect(
      await screen.findByText(/desconectado da sua conta/i),
    ).toBeInTheDocument();
  });

  it('oferece conectar provedor habilitado ainda não vinculado', async () => {
    identitiesMock.mockResolvedValue([]);
    providersMock.mockResolvedValue([{ provider: 'GOOGLE' }]);
    renderAccounts();

    const connect = await screen.findByRole('link', { name: 'Conectar' });
    expect(connect).toHaveAttribute(
      'href',
      'http://localhost:8080/auth/oauth/google/authorize?intent=link',
    );
    expect(screen.getByText('Não conectado')).toBeInTheDocument();
  });

  it('sem provedor habilitado, mostra estado vazio', async () => {
    identitiesMock.mockResolvedValue([]);
    providersMock.mockResolvedValue([]);
    renderAccounts();

    expect(
      await screen.findByText(/nenhum provedor externo está disponível/i),
    ).toBeInTheDocument();
  });

  it('mostra a recusa ao desconectar o último meio de entrada', async () => {
    identitiesMock.mockResolvedValue([
      {
        provider: 'GOOGLE',
        emailAtLink: 'joao@gmail.example.com',
        emailVerified: true,
        linkedAt: '2026-12-20T10:00:00',
        lastLoginAt: null,
      },
    ]);
    providersMock.mockResolvedValue([{ provider: 'GOOGLE' }]);
    unlinkMock.mockRejectedValue(
      new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, null, {
        status: 422,
        statusText: 'Unprocessable Entity',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {
          code: 'LAST_LOGIN_METHOD',
          message:
            'Este é seu único meio de entrada. Defina uma senha ou conecte outro provedor antes de desconectar.',
        },
      }),
    );
    renderAccounts();

    await userEvent.click(
      await screen.findByRole('button', { name: 'Desconectar' }),
    );

    expect(
      await screen.findByText(/seu único meio de entrada/i),
    ).toBeInTheDocument();
  });
});
