import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getCategories } from '../../api/categories';
import {
  addPostImage,
  removePostImage,
  reorderPostImages,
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

  // Decisão de 2027-01-01 (#1020): na edição, as fotos são
  // intocáveis. Ajuste e edição de foto só existem na criação;
  // trocar ou tirar foto é apagar o post e criar outro.
  it('na edição as fotos são intocáveis: sem ajustar, editar, remover ou adicionar (#1020)', async () => {
    renderEditModal(postComCapa);

    await screen.findByRole('button', { name: 'Salvar' });
    // A foto continua visível na prévia...
    expect(
      document.querySelector('img[src="https://cdn.test/capa.png"]'),
    ).not.toBeNull();
    // ...mas nenhum controle de foto existe na edição.
    expect(
      screen.queryByRole('button', { name: 'Ajustar' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Editar' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Remover imagem anexada' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /remover foto/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /adicionar imagem/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText('Adicionar mais fotos'),
    ).not.toBeInTheDocument();
    expect(document.body.querySelector('input[type="file"]')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(addPostImage).not.toHaveBeenCalled();
    expect(removePostImage).not.toHaveBeenCalled();
    expect(reorderPostImages).not.toHaveBeenCalled();
  });
});
