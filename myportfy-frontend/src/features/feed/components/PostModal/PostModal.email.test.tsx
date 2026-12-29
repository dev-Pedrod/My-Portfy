import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resendConfirmationEmail } from '../../../auth/api/auth';
import { getCategories } from '../../api/categories';
import { createPost, updatePost } from '../../api/posts';
import { apiError, authValue, renderModal } from './PostModal.test-utils';

vi.mock('../../api/categories', () => ({
  getCategories: vi.fn(),
}));

vi.mock('../../../auth/api/auth', () => ({
  resendConfirmationEmail: vi.fn(),
}));

vi.mock('../../api/posts', () => ({
  getPostById: vi.fn(),
  createPost: vi.fn(),
  updatePost: vi.fn(),
  deletePostImage: vi.fn(),
  addPostImage: vi.fn(),
  removePostImage: vi.fn(),
  updatePostImageCrop: vi.fn(),
  reorderPostImages: vi.fn(),
}));

describe('PostModal - e-mail nao confirmado (#50)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCategories).mockResolvedValue([] as never);
    vi.mocked(resendConfirmationEmail).mockResolvedValue({
      status: 200,
    } as never);
  });

  it('403 de confirmacao pendente nao desloga e oferece reenvio', async () => {
    vi.mocked(createPost).mockRejectedValue(
      apiError(403, 'Você precisa confirmar seu e-mail para fazer postagens.'),
    );

    renderModal();

    await userEvent.type(
      await screen.findByLabelText(/conteúdo da publicação/i),
      'Meu primeiro post',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    expect(
      await screen.findByText(/precisa confirmar seu e-mail/i),
    ).toBeInTheDocument();
    // O texto é o da ação de publicar (#1068), não a frase de
    // postagem que o servidor devolve nem a genérica antiga.
    expect(await screen.findByText(/para publicar/i)).toBeInTheDocument();
    expect(authValue.logout).not.toHaveBeenCalled();

    await userEvent.click(
      screen.getByRole('button', {
        name: 'Reenviar e-mail de confirmação',
      }),
    );

    expect(resendConfirmationEmail).toHaveBeenCalledTimes(1);
    // Sem toast (#790): quem anuncia o reenvio é o próprio botão,
    // como no aviso inline da #788.
    expect(
      await screen.findByRole('button', {
        name: 'E-mail de confirmação reenviado',
      }),
    ).toBeInTheDocument();
    expect(authValue.logout).not.toHaveBeenCalled();
  });

  it('falha no reenvio devolve o botao ao estado inicial e mantem a sessao (#790)', async () => {
    vi.mocked(createPost).mockRejectedValue(
      apiError(403, 'Confirme seu e-mail para publicar.'),
    );
    vi.mocked(resendConfirmationEmail).mockRejectedValue(
      apiError(429, 'Aguarde antes de pedir outro e-mail.'),
    );

    renderModal();

    await userEvent.type(
      await screen.findByLabelText(/conteúdo da publicação/i),
      'Post',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));
    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Reenviar e-mail de confirmação',
      }),
    );

    // Sem toast (#790): a mensagem de erro da API não aparece em
    // lugar nenhum; a sessão continua e o botão volta ao estado
    // inicial, pronto para tentar de novo.
    await waitFor(() =>
      expect(
        screen.getByRole('button', {
          name: 'Reenviar e-mail de confirmação',
        }),
      ).toBeEnabled(),
    );
    expect(
      screen.queryByText(/aguarde antes de pedir outro e-mail/i),
    ).not.toBeInTheDocument();
    expect(authValue.logout).not.toHaveBeenCalled();
  });

  it('403 generico nao desloga; 401 fica com o cliente HTTP', async () => {
    vi.mocked(createPost).mockRejectedValueOnce(
      apiError(403, 'Sem permissão para esta ação.'),
    );

    renderModal();

    await userEvent.type(
      await screen.findByLabelText(/conteúdo da publicação/i),
      'Post',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    expect(
      await screen.findByText(/sem permissão para esta ação/i),
    ).toBeInTheDocument();
    expect(authValue.logout).not.toHaveBeenCalled();
    expect(
      screen.queryByRole('button', {
        name: 'Reenviar e-mail de confirmação',
      }),
    ).not.toBeInTheDocument();

    vi.mocked(createPost).mockRejectedValueOnce(
      apiError(401, 'Sessão expirada.'),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    // 401 é tratado pelo cliente HTTP (encerra a sessão e volta ao
    // login); o modal não desloga por conta própria nem mostra o
    // erro de permissão de novo.
    expect(authValue.logout).not.toHaveBeenCalled();
  });
});
