import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resendConfirmationEmail } from '../../../auth/api/auth';
import { getCategories } from '../../api/categories';
import { createPost, updatePost } from '../../api/posts';
import { renderModal } from './PostModal.test-utils';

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

describe('PostModal - categoria', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createPost).mockResolvedValue({ status: 201, data: 1 } as never);
  });

  it('sugere categoria ao digitar # e publica com a hashtag', async () => {
    vi.mocked(getCategories).mockResolvedValue([
      { id: 1, name: 'Geral' },
      { id: 2, name: 'Tecnologia' },
    ] as never);

    renderModal();

    await userEvent.type(
      await screen.findByLabelText(/conteúdo da publicação/i),
      'Post de teste #Tec',
    );
    await userEvent.click(
      await screen.findByRole('option', { name: /#Tecnologia/ }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    expect(createPost).toHaveBeenCalledWith(
      expect.objectContaining({
        content: expect.stringContaining('#Tecnologia'),
        categoriesId: [],
      }),
    );
  });

  it('publica mesmo sem categorias disponiveis', async () => {
    vi.mocked(getCategories).mockRejectedValue(new Error('offline'));

    renderModal();

    await userEvent.type(
      await screen.findByLabelText(/conteúdo da publicação/i),
      'Sem categoria',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    expect(createPost).toHaveBeenCalledWith(
      expect.objectContaining({
        content: 'rich:v1:Sem categoria',
        categoriesId: [],
      }),
    );
  });
});
