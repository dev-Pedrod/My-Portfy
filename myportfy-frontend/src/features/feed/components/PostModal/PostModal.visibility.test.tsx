import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resendConfirmationEmail } from '../../../auth/api/auth';
import { getCategories } from '../../api/categories';
import { createPost, updatePost } from '../../api/posts';
import { ToastProvider } from '../../../../shared/ui/toast';
import { renderWithProviders, seedAuth } from '../../../../test/render';
import { PostModal } from '.';
import { authValue, renderModal } from './PostModal.test-utils';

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
  reorderPostImages: vi.fn(),
}));

const visibilityRow = () =>
  screen.getByRole('button', { name: /Contador de visualizações/ });

describe('PostModal - visibilidade do contador (#853, chip da #1042)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCategories).mockResolvedValue([
      { id: 1, name: 'Geral' },
    ] as never);
    vi.mocked(createPost).mockResolvedValue({
      status: 201,
      data: 'post-9',
    } as never);
    vi.mocked(updatePost).mockResolvedValue({ status: 200 } as never);
  });

  it('criação: nasce no padrão da conta e a escolha do painel salva junto do post', async () => {
    renderModal();
    // Chip compacto na linha do autor (#1042): o nome acessível
    // carrega o rótulo completo; visível, só o estado.
    expect(visibilityRow()).toHaveAccessibleName(
      'Contador de visualizações: Padrão da conta',
    );
    expect(visibilityRow()).toHaveTextContent('Padrão da conta');

    await userEvent.click(visibilityRow());
    await userEvent.click(
      await screen.findByRole('radio', { name: /Mostrar neste post/ }),
    );
    expect(visibilityRow()).toHaveTextContent('Mostrar neste post');

    await userEvent.type(
      await screen.findByLabelText(/conteúdo da publicação/i),
      'Post com contador liberado',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    await waitFor(() =>
      expect(createPost).toHaveBeenCalledWith(
        expect.objectContaining({ viewCountVisibilityOverride: 'PUBLIC' }),
      ),
    );
  });

  it('criação sem tocar no controle não manda o campo (nasce seguindo a conta)', async () => {
    renderModal();
    await userEvent.type(
      await screen.findByLabelText(/conteúdo da publicação/i),
      'Post comum',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    await waitFor(() => expect(createPost).toHaveBeenCalled());
    const payload = vi.mocked(createPost).mock.calls[0][0] as Record<
      string,
      unknown
    >;
    expect(payload.viewCountVisibilityOverride).toBeUndefined();
  });

  it('edição: a linha reflete o override atual e voltar ao padrão manda null explícito', async () => {
    const postProps = {
      publicId: 'post-7',
      title: 'Título antigo',
      content: 'Conteúdo antigo',
      categories: [],
      viewCountVisibilityOverride: 'ONLY_AUTHOR',
    };
    renderWithProviders(
      <>
        {seedAuth(authValue)}
        <ToastProvider>
          <PostModal toggle={vi.fn()} isUpdate postProps={postProps as never} />
        </ToastProvider>
      </>,
      '/feed',
    );

    expect(await screen.findByText(/Ocultar neste post/)).toBeInTheDocument();
    expect(visibilityRow()).toHaveTextContent('Ocultar neste post');

    await userEvent.click(visibilityRow());
    await userEvent.click(
      await screen.findByRole('radio', { name: /Seguir o padrão da conta/ }),
    );
    expect(visibilityRow()).toHaveTextContent('Padrão da conta');

    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() =>
      expect(updatePost).toHaveBeenCalledWith(
        'post-7',
        expect.objectContaining({ viewCountVisibilityOverride: null }),
      ),
    );
  });
});
