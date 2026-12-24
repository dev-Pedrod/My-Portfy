import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resendConfirmationEmail } from '../../../auth/api/auth';
import { getCategories } from '../../api/categories';
import { createPost, updatePost, uploadPostImage } from '../../api/posts';
import { ToastProvider } from '../../../../shared/ui/toast';
import { renderWithProviders, seedAuth } from '../../../../test/render';
import { PostModal } from '.';
import { authValue } from './PostModal.test-utils';

vi.mock('../../api/categories', () => ({
  getCategories: vi.fn(),
}));

vi.mock('../../../auth/api/auth', () => ({
  resendConfirmationEmail: vi.fn(),
}));

vi.mock('../../api/posts', () => ({
  createPost: vi.fn(),
  updatePost: vi.fn(),
  deletePostImage: vi.fn(),
  uploadPostImage: vi.fn(),
}));

describe('PostModal - edição (portal)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCategories).mockResolvedValue([
      { id: 1, name: 'Geral' },
      { id: 2, name: 'Tecnologia' },
    ] as never);
    vi.mocked(updatePost).mockResolvedValue({ status: 200 } as never);
  });

  it('edita de verdade e renderiza em portal no body, fora do card', async () => {
    const toggle = vi.fn();
    const { container } = renderWithProviders(
      <>
        {seedAuth(authValue)}
        <ToastProvider>
          <div style={{ overflow: 'hidden', transform: 'translateY(-3px)' }}>
            <PostModal
              toggle={toggle}
              isUpdate
              postProps={
                {
                  publicId: 'post-7',
                  title: 'Título antigo',
                  content: 'Conteúdo antigo',
                  categories: [{ id: 2, name: 'Tecnologia' }],
                } as never
              }
            />
          </div>
        </ToastProvider>
      </>,
      '/feed',
    );

    const dialog = await screen.findByRole('dialog');
    // Portal: o modal não fica dentro do container clipado do card.
    expect(container.contains(dialog)).toBe(false);
    expect(document.body.contains(dialog)).toBe(true);
    expect(screen.getByText('Editar publicação')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Tecnologia' }),
    ).not.toBeInTheDocument();

    const content = await screen.findByLabelText(/conteúdo da publicação/i);
    await userEvent.clear(content);
    await userEvent.type(content, 'Conteúdo editado');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(updatePost).toHaveBeenCalledWith(
      'post-7',
      expect.objectContaining({
        content: expect.stringContaining('Conteúdo editado'),
        categoriesId: [],
      }),
    );
    expect(toggle).toHaveBeenCalled();
  });
});
