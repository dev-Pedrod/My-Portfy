import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resendConfirmationEmail } from '../../../auth/api/auth';
import { getCategories } from '../../api/categories';
import { addPostImage, createPost } from '../../api/posts';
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
  });

  /** Anexar abre o editor (fluxo do LinkedIn, #1041): confirma no
   * "Avançar" para a foto entrar na galeria. Quando nada é aceito
   * (ex.: teto de fotos), o editor nem abre e não há o que confirmar. */
  async function confirmAttachEditor() {
    const advance = await screen
      .findByRole('button', { name: 'Avançar' }, { timeout: 3000 })
      .catch(() => null);
    if (!advance) return;
    await userEvent.click(advance);
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Editar fotos' })).toBeNull(),
    );
  }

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
    await confirmAttachEditor();
    return input!;
  }

  it('usa o id do Location quando o corpo vem vazio (nunca images sem post)', async () => {
    const toggle = vi.fn();
    vi.mocked(createPost).mockResolvedValue({
      status: 201,
      data: '',
      headers: { location: 'https://api.example.com/posts/post-42' },
    } as never);

    renderModal(toggle);
    await fillAndAttachImage();
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    expect(addPostImage).toHaveBeenCalledWith('post-42', expect.any(File));
    // Sem toast de sucesso (#790): o modal simplesmente fecha.
    await waitFor(() => expect(toggle).toHaveBeenCalled());
  });

  it('falha no upload mantém o modal aberto com erro inline e salvar de novo só envia a imagem (#790)', async () => {
    const toggle = vi.fn();
    vi.mocked(createPost).mockResolvedValue({
      status: 201,
      data: 'post-7',
    } as never);
    vi.mocked(addPostImage).mockRejectedValueOnce({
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
        /a publicação foi criada, mas não foi possível enviar a imagem/i,
      ),
    ).toBeInTheDocument();
    expect(toggle).not.toHaveBeenCalled();

    // Salvar de novo retoma: o post NÃO é criado outra vez e só a
    // imagem pendente é enviada; confirmando, o modal fecha.
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));
    await waitFor(() => expect(toggle).toHaveBeenCalled());
    expect(createPost).toHaveBeenCalledTimes(1);
    expect(addPostImage).toHaveBeenCalledTimes(2);
  });

  it('galeria fica abaixo do conteúdo e acima do rodapé, na ordem do post publicado (#851)', async () => {
    renderModal();
    await fillAndAttachImage();

    // A prévia grande é a imagem da moldura com o botão de remover
    // (o avatar do autor também é uma <img> fora de botão).
    const preview = (
      await screen.findByRole('button', { name: 'Remover imagem anexada' })
    ).parentElement?.querySelector('img');
    expect(preview).not.toBeNull();
    const title = screen.getByLabelText('Título', { selector: 'input' });
    const content = screen.getByLabelText(/conteúdo da publicação/i);
    const publish = screen.getByRole('button', { name: 'Publicar' });
    const thumb = screen.getByRole('button', { name: /foto 1 de 1/i });
    const following = Node.DOCUMENT_POSITION_FOLLOWING;
    const preceding = Node.DOCUMENT_POSITION_PRECEDING;
    // Ordem de leitura do post publicado: título, texto, fotos e
    // rodapé — o conteúdo vem antes da prévia e da faixa, e a
    // galeria inteira vem antes do botão de publicar.
    expect(content.compareDocumentPosition(title) & preceding).toBeTruthy();
    expect(preview!.compareDocumentPosition(content) & preceding).toBeTruthy();
    expect(thumb.compareDocumentPosition(content) & preceding).toBeTruthy();
    expect(preview!.compareDocumentPosition(publish) & following).toBeTruthy();
    // Sem nome do arquivo nem rótulo do título: só o placeholder.
    expect(screen.queryByText(/post\.png/)).not.toBeInTheDocument();
    expect(screen.queryByText(/título \(opcional\)/i)).not.toBeInTheDocument();
    expect(title).toHaveAttribute('placeholder', 'Título');
  });

  it('anexar outra foto sobe as duas em sequência, na ordem da faixa (#560)', async () => {
    const toggle = vi.fn();
    vi.mocked(createPost).mockResolvedValue({
      status: 201,
      data: 'post-7',
    } as never);

    renderModal(toggle);
    const input = await fillAndAttachImage();
    await userEvent.upload(
      input,
      new File(['png2'], 'outra.png', { type: 'image/png' }),
    );
    await confirmAttachEditor();
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    expect(addPostImage).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(toggle).toHaveBeenCalled());
  });

  it('remover a prévia publica sem imagem', async () => {
    const toggle = vi.fn();
    vi.mocked(createPost).mockResolvedValue({
      status: 201,
      data: 'post-7',
    } as never);

    renderModal(toggle);
    await fillAndAttachImage();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Remover imagem anexada' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    expect(addPostImage).not.toHaveBeenCalled();
    await waitFor(() => expect(toggle).toHaveBeenCalled());
  });
});
