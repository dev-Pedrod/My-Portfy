import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resendConfirmationEmail } from '../../../auth/api/auth';
import { getCategories } from '../../api/categories';
import {
  addPostImage,
  createPost,
  removePostImage,
  updatePost,
} from '../../api/posts';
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
  getPostById: vi.fn(),
  createPost: vi.fn(),
  updatePost: vi.fn(),
  deletePostImage: vi.fn(),
  addPostImage: vi.fn(),
  removePostImage: vi.fn(),
  reorderPostImages: vi.fn(),
}));

const postComCapa = {
  publicId: 'post-7',
  title: 'Título antigo',
  content: 'Conteúdo antigo',
  imageURL: 'https://cdn.test/capa.png',
  images: [
    {
      publicId: 'img-9',
      url: 'https://cdn.test/capa.png',
      position: 0,
    },
  ],
  categories: [{ id: 2, name: 'Tecnologia' }],
};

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

function renderEditModal(postProps: unknown, toggle = vi.fn()) {
  return renderWithProviders(
    <>
      {seedAuth(authValue)}
      <ToastProvider>
        <PostModal toggle={toggle} isUpdate postProps={postProps as never} />
      </ToastProvider>
    </>,
    '/feed',
  );
}

describe('PostModal - edição (portal)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCategories).mockResolvedValue([
      { id: 1, name: 'Geral' },
      { id: 2, name: 'Tecnologia' },
    ] as never);
    vi.mocked(updatePost).mockResolvedValue({ status: 200 } as never);
    vi.mocked(addPostImage).mockResolvedValue({
      status: 201,
      data: {
        publicId: 'img-10',
        url: 'https://cdn.test/nova.png',
        position: 0,
      },
    } as never);
    vi.mocked(removePostImage).mockResolvedValue({ status: 204 } as never);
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

  it('prévia da edição mostra a foto inteira, sem o recorte salvo (#709)', async () => {
    renderEditModal(postComCapa);

    await screen.findByRole('button', { name: 'Salvar' });
    const image = document.querySelector<HTMLImageElement>(
      'img[src="https://cdn.test/capa.png"]',
    );
    expect(image).not.toBeNull();
    expect(image?.style.objectPosition).toBe('');
    expect(image?.style.transform).toBe('');
  });

  it('sem mexer nas fotos, salvar não chama mutação de imagem', async () => {
    renderEditModal(postComCapa);

    await screen.findByRole('button', { name: 'Salvar' });
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(addPostImage).not.toHaveBeenCalled();
    expect(removePostImage).not.toHaveBeenCalled();
  });

  it('remover a foto na edição tira a capa da galeria pelo publicId', async () => {
    renderEditModal(postComCapa);

    await userEvent.click(
      await screen.findByRole('button', { name: 'Remover imagem anexada' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(removePostImage).toHaveBeenCalledWith('post-7', 'img-9');
    expect(addPostImage).not.toHaveBeenCalled();
  });

  it('adicionar foto na edição mantém a capa e sobe a nova ao fim da galeria (#560)', async () => {
    renderEditModal(postComCapa);

    const input =
      document.body.querySelector<HTMLInputElement>('input[type="file"]');
    expect(input).not.toBeNull();
    await userEvent.upload(
      input!,
      new File(['png'], 'nova.png', { type: 'image/png' }),
    );
    await confirmAttachEditor();
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(addPostImage).toHaveBeenCalledWith('post-7', expect.any(File));
    expect(removePostImage).not.toHaveBeenCalled();
  });

  it('falha no upload na edição mantém o modal aberto com erro inline e a retomada não repete a remoção (#790)', async () => {
    const toggle = vi.fn();
    vi.mocked(addPostImage).mockRejectedValueOnce(new Error('falha'));
    renderEditModal(postComCapa, toggle);

    // Remove a capa e anexa uma foto nova no mesmo salvamento.
    await userEvent.click(
      await screen.findByRole('button', { name: 'Remover imagem anexada' }),
    );
    const input =
      document.body.querySelector<HTMLInputElement>('input[type="file"]');
    await userEvent.upload(
      input!,
      new File(['png'], 'nova.png', { type: 'image/png' }),
    );
    await confirmAttachEditor();
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(
      await screen.findByText(
        /as alterações foram salvas, mas não foi possível enviar a imagem/i,
      ),
    ).toBeInTheDocument();
    expect(toggle).not.toHaveBeenCalled();
    expect(removePostImage).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(toggle).toHaveBeenCalled());
    // A retomada só envia a foto pendente: a remoção confirmada
    // não se repete.
    expect(removePostImage).toHaveBeenCalledTimes(1);
    expect(addPostImage).toHaveBeenCalledTimes(2);
  });
});
