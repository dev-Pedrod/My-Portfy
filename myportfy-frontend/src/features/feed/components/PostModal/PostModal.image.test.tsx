import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resendConfirmationEmail } from '../../../auth/api/auth';
import { getCategories } from '../../api/categories';
import { createPost, updatePost, uploadPostImage } from '../../api/posts';
import { apiError, authValue, renderModal } from './PostModal.test-utils';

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

describe('PostModal - imagem', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCategories).mockResolvedValue([
      { id: 2, name: 'Tecnologia' },
    ] as never);
  });

  async function fillAndAttachImage(container: HTMLElement) {
    await userEvent.type(
      await screen.findByLabelText(/conteúdo da publicação/i),
      'Post com imagem',
    );
    const input =
      document.body.querySelector<HTMLInputElement>('input[type="file"]'); // modal em portal
    expect(input).not.toBeNull();
    await userEvent.upload(
      input!,
      new File(['png'], 'post.png', { type: 'image/png' }),
    );
  }

  it('usa o id do Location quando o corpo vem vazio (nunca upload-image/0)', async () => {
    vi.mocked(createPost).mockResolvedValue({
      status: 201,
      data: '',
      headers: { location: 'https://api.example.com/posts/post-42' },
    } as never);
    vi.mocked(uploadPostImage).mockResolvedValue({ status: 201 } as never);

    const { container } = renderModal();
    await fillAndAttachImage(container);
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    expect(uploadPostImage).toHaveBeenCalledWith('post-42', expect.any(File));
    expect(
      await screen.findByText(/publicação bem-sucedida/i),
    ).toBeInTheDocument();
  });

  it('falha no upload avisa que o post foi criado sem imagem e fecha', async () => {
    const toggle = vi.fn();
    vi.mocked(createPost).mockResolvedValue({
      status: 201,
      data: 'post-7',
    } as never);
    vi.mocked(uploadPostImage).mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 400,
        data: {
          code: 'IMAGE_STORAGE_NOT_CONFIGURED',
          message: 'Upload de imagens não está configurado no servidor.',
        },
      },
    });

    const { container } = renderModal(toggle);
    await fillAndAttachImage(container);
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    expect(uploadPostImage).toHaveBeenCalledWith('post-7', expect.any(File));
    expect(
      await screen.findByText(
        /publicação criada, mas não foi possível enviar a imagem/i,
      ),
    ).toBeInTheDocument();
    expect(toggle).toHaveBeenCalled();
  });
});
