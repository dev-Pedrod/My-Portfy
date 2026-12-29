import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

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

const file = (name: string) =>
  new File([`conteudo-${name}`], name, { type: 'image/png' });

function fileInput() {
  const input =
    document.body.querySelector<HTMLInputElement>('input[type="file"]');
  expect(input).not.toBeNull();
  return input!;
}

/** Anexar abre o editor (fluxo do LinkedIn, #1041): confirma no "Avançar". */
async function confirmAttachEditor() {
  const advance = await screen.findByRole(
    'button',
    { name: 'Avançar' },
    { timeout: 3000 },
  );
  await userEvent.click(advance);
}

describe('PostModal - pacote do composer (#1042)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCategories).mockResolvedValue([
      { id: 1, name: 'Geral' },
    ] as never);
    vi.mocked(createPost).mockResolvedValue({
      status: 201,
      data: 'post-9',
    } as never);
    vi.mocked(addPostImage).mockImplementation(
      async (_postId: string, uploaded: File) =>
        ({
          status: 201,
          data: {
            publicId: `img-${uploaded.name}`,
            url: `https://cdn.test/${uploaded.name}`,
            position: 0,
          },
        }) as never,
    );
  });

  it('publicar totalmente vazio mostra o aviso amarelo e não envia', async () => {
    renderModal();

    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    const warning = await screen.findByText('A publicação está vazia.');
    expect(warning).toHaveAttribute('role', 'alert');
    expect(createPost).not.toHaveBeenCalled();

    // Qualquer alteração limpa o aviso.
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Título' }),
      'Um título',
    );
    expect(screen.queryByText('A publicação está vazia.')).toBeNull();
  });

  it('post só com título publica', async () => {
    renderModal();

    await userEvent.type(
      screen.getByRole('textbox', { name: 'Título' }),
      'Só o título',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    await waitFor(() =>
      expect(createPost).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Só o título', content: '' }),
      ),
    );
    expect(screen.queryByText('A publicação está vazia.')).toBeNull();
  });

  it('post só com foto publica: cria e sobe a imagem', async () => {
    renderModal();

    await userEvent.upload(fileInput(), [file('so-foto.png')]);
    await confirmAttachEditor();
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    await waitFor(() => expect(createPost).toHaveBeenCalled());
    await waitFor(() =>
      expect(addPostImage).toHaveBeenCalledWith(
        'post-9',
        expect.objectContaining({ name: 'so-foto.png' }),
      ),
    );
    expect(screen.queryByText('A publicação está vazia.')).toBeNull();
  });

  it('contadores de caracteres do título e do texto acompanham a digitação', async () => {
    renderModal();

    expect(await screen.findByText('0/50')).toBeInTheDocument();
    expect(await screen.findByText('0/1500')).toBeInTheDocument();

    await userEvent.type(screen.getByRole('textbox', { name: 'Título' }), 'Oi');
    expect(screen.getByText('2/50')).toBeInTheDocument();

    await userEvent.type(
      await screen.findByLabelText(/conteúdo da publicação/i),
      'Texto',
    );
    expect(await screen.findByText('5/1500')).toBeInTheDocument();
  });
});
