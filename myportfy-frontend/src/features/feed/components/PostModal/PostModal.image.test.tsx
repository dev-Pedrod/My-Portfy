import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resendConfirmationEmail } from '../../../auth/api/auth';
import { getCategories } from '../../api/categories';
import { addPostImage, createPost, updatePostImageCrop } from '../../api/posts';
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

describe('PostModal - imagem', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCategories).mockResolvedValue([
      { id: 2, name: 'Tecnologia' },
    ] as never);
    vi.mocked(addPostImage).mockResolvedValue({
      status: 201,
      data: {
        publicId: 'img-1',
        url: 'https://cdn.test/foto.png',
        position: 0,
      },
    } as never);
    vi.mocked(updatePostImageCrop).mockResolvedValue({ status: 200 } as never);
  });

  async function fillAndAttachImage() {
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
    return input!;
  }

  /** Zoom pelo scroll sobre a prévia: multiplica a escala por e (≈2,72). */
  async function zoomPreview() {
    const preview = await screen.findByRole('img', {
      name: /prévia da imagem anexada/i,
    });
    fireEvent.wheel(preview, { deltaY: -300 });
  }

  it('usa o id do Location quando o corpo vem vazio (nunca images sem post)', async () => {
    vi.mocked(createPost).mockResolvedValue({
      status: 201,
      data: '',
      headers: { location: 'https://api.example.com/posts/post-42' },
    } as never);

    renderModal();
    await fillAndAttachImage();
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    expect(addPostImage).toHaveBeenCalledWith('post-42', expect.any(File));
    // Sem ajuste na prévia, nenhum PATCH de recorte é enviado.
    expect(updatePostImageCrop).not.toHaveBeenCalled();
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
    vi.mocked(addPostImage).mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 400,
        data: {
          code: 'IMAGE_STORAGE_NOT_CONFIGURED',
          message: 'Upload de imagens não está configurado no servidor.',
        },
      },
    });

    renderModal(toggle);
    await fillAndAttachImage();
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    expect(addPostImage).toHaveBeenCalledWith('post-7', expect.any(File));
    expect(
      await screen.findByText(
        /publicação criada, mas não foi possível enviar a imagem/i,
      ),
    ).toBeInTheDocument();
    expect(toggle).toHaveBeenCalled();
  });

  it('prévia fica no topo, acima do título e do conteúdo, sem a caixinha tracejada', async () => {
    renderModal();
    await fillAndAttachImage();

    const preview = await screen.findByRole('img', {
      name: /prévia da imagem anexada/i,
    });
    const title = screen.getByLabelText('Título', { selector: 'input' });
    const content = screen.getByLabelText(/conteúdo da publicação/i);
    const following = Node.DOCUMENT_POSITION_FOLLOWING;
    expect(preview.compareDocumentPosition(title) & following).toBeTruthy();
    expect(preview.compareDocumentPosition(content) & following).toBeTruthy();
    // Sem nome do arquivo nem rótulo do título: só o placeholder.
    expect(screen.queryByText(/post\.png/)).not.toBeInTheDocument();
    expect(screen.queryByText(/título \(opcional\)/i)).not.toBeInTheDocument();
    expect(title).toHaveAttribute('placeholder', 'Título');
  });

  it('ajuste feito na prévia salva pelo PATCH com o publicId da imagem criada', async () => {
    vi.mocked(createPost).mockResolvedValue({
      status: 201,
      data: 'post-7',
    } as never);

    renderModal();
    await fillAndAttachImage();
    await zoomPreview();
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    expect(addPostImage).toHaveBeenCalledWith('post-7', expect.any(File));
    expect(updatePostImageCrop).toHaveBeenCalledWith('post-7', 'img-1', {
      imageFocusX: 0.5,
      imageFocusY: 0.5,
      imageScale: expect.closeTo(Math.E, 5),
    });
    expect(
      await screen.findByText(/publicação bem-sucedida/i),
    ).toBeInTheDocument();
  });

  it('anexar outra foto mantém o ajuste da primeira e a nova nasce no padrão (#560)', async () => {
    vi.mocked(createPost).mockResolvedValue({
      status: 201,
      data: 'post-7',
    } as never);

    renderModal();
    const input = await fillAndAttachImage();
    await zoomPreview();
    await userEvent.upload(
      input,
      new File(['png2'], 'outra.png', { type: 'image/png' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    // As duas fotos sobem em sequência, na ordem da faixa; só a
    // primeira, que teve o ajuste mexido, recebe o PATCH de recorte.
    expect(addPostImage).toHaveBeenCalledTimes(2);
    expect(updatePostImageCrop).toHaveBeenCalledTimes(1);
    expect(updatePostImageCrop).toHaveBeenCalledWith('post-7', 'img-1', {
      imageFocusX: 0.5,
      imageFocusY: 0.5,
      imageScale: expect.closeTo(Math.E, 5),
    });
  });

  it('remover a prévia publica sem imagem', async () => {
    vi.mocked(createPost).mockResolvedValue({
      status: 201,
      data: 'post-7',
    } as never);

    renderModal();
    await fillAndAttachImage();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Remover imagem anexada' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    expect(addPostImage).not.toHaveBeenCalled();
    expect(
      await screen.findByText(/publicação bem-sucedida/i),
    ).toBeInTheDocument();
  });
});
