import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resendConfirmationEmail } from '../../../auth/api/auth';
import { getCategories } from '../../api/categories';
import {
  addPostImage,
  createPost,
  removePostImage,
  reorderPostImages,
  updatePost,
  updatePostImageCrop,
} from '../../api/posts';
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
  updatePostImageCrop: vi.fn(),
}));

const file = (name: string) =>
  new File([`conteudo-${name}`], name, { type: 'image/png' });

function fileInput() {
  const input =
    document.body.querySelector<HTMLInputElement>('input[type="file"]');
  expect(input).not.toBeNull();
  return input!;
}

async function fillContent() {
  await userEvent.type(
    await screen.findByLabelText(/conteúdo da publicação/i),
    'Post com galeria',
  );
}

function thumbButtons() {
  return screen.getAllByRole('button', { name: /foto \d+ de \d+/i });
}

function thumbSrcs() {
  return thumbButtons().map(
    (button) => button.querySelector('img')?.getAttribute('src') ?? '',
  );
}

/** Arrasta a miniatura `index` por `deltaX` px (passo de 72px por foto). */
function dragThumb(index: number, deltaX: number) {
  const thumb = thumbButtons()[index];
  fireEvent.pointerDown(thumb, { pointerId: 7, clientX: 100 });
  fireEvent.pointerMove(thumb, { pointerId: 7, clientX: 100 + deltaX });
  fireEvent.pointerUp(thumb, { pointerId: 7, clientX: 100 + deltaX });
}

describe('PostModal - galeria de fotos (#560)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCategories).mockResolvedValue([
      { id: 2, name: 'Tecnologia' },
    ] as never);
    vi.mocked(createPost).mockResolvedValue({
      status: 201,
      data: 'post-7',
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
    vi.mocked(updatePostImageCrop).mockResolvedValue({ status: 200 } as never);
    vi.mocked(reorderPostImages).mockResolvedValue({ status: 200 } as never);
    vi.mocked(removePostImage).mockResolvedValue({ status: 204 } as never);
    vi.mocked(updatePost).mockResolvedValue({ status: 200 } as never);
  });

  it('soltar ou colar fotos no modal anexa pelo mesmo caminho (#638)', async () => {
    renderModal();
    await fillContent();
    const dialog = screen.getByRole('dialog');

    fireEvent.drop(dialog, {
      dataTransfer: {
        types: ['Files'],
        files: [file('solta.png')],
        dropEffect: 'copy',
      },
    });
    expect(await screen.findByText('1 foto')).toBeInTheDocument();

    fireEvent.paste(dialog, {
      clipboardData: { files: [file('colada.png')] },
    });
    expect(await screen.findByText('2 fotos')).toBeInTheDocument();
    expect(thumbButtons()).toHaveLength(2);
  });

  it('anexar várias fotos de uma vez mostra a faixa com contador e selo de capa', async () => {
    renderModal();
    await fillContent();
    await userEvent.upload(fileInput(), [
      file('a.png'),
      file('b.png'),
      file('c.png'),
    ]);

    expect(await screen.findByText('3 fotos')).toBeInTheDocument();
    expect(screen.getByText('Capa')).toBeInTheDocument();
    expect(thumbButtons()).toHaveLength(3);
    // A primeira foto anexada é a selecionada na prévia grande.
    expect(thumbButtons()[0]).toHaveAttribute('aria-pressed', 'true');
  });

  it('clicar na miniatura troca a prévia e o ajuste é individual por foto', async () => {
    renderModal();
    await fillContent();
    await userEvent.upload(fileInput(), [file('a.png'), file('b.png')]);
    await screen.findByText('2 fotos');

    const preview = await screen.findByRole('img', {
      name: /prévia da imagem anexada/i,
    });
    fireEvent.wheel(preview, { deltaY: -300 });
    const zoomed = preview.querySelector('img');
    expect(zoomed?.style.transform).toContain('scale(2.71');

    await userEvent.click(screen.getByRole('button', { name: /foto 2 de 2/i }));
    const other = (
      await screen.findByRole('img', {
        name: /prévia da imagem anexada/i,
      })
    ).querySelector('img');
    expect(other?.style.transform).toBe('');

    await userEvent.click(screen.getByRole('button', { name: /foto 1 de 2/i }));
    const back = (
      await screen.findByRole('img', {
        name: /prévia da imagem anexada/i,
      })
    ).querySelector('img');
    expect(back?.style.transform).toContain('scale(2.71');
  });

  it('a sexta foto nem entra na lista: o teto é 5', async () => {
    renderModal();
    await fillContent();
    await userEvent.upload(fileInput(), [
      file('a.png'),
      file('b.png'),
      file('c.png'),
      file('d.png'),
    ]);
    await screen.findByText('4 fotos');
    await userEvent.upload(fileInput(), [
      file('e.png'),
      file('f.png'),
      file('g.png'),
    ]);

    expect(await screen.findByText('5 fotos')).toBeInTheDocument();
    expect(thumbButtons()).toHaveLength(5);
    // Sem espaço, o tile de adicionar some da faixa.
    expect(
      screen.queryByLabelText(/adicionar mais fotos/i),
    ).not.toBeInTheDocument();
  });

  it('arrastar a miniatura reordena ao vivo e a ordem sobe na publicação', async () => {
    renderModal();
    await fillContent();
    await userEvent.upload(fileInput(), [
      file('a.png'),
      file('b.png'),
      file('c.png'),
    ]);
    await screen.findByText('3 fotos');
    const before = thumbSrcs();

    dragThumb(0, 150);

    expect(thumbSrcs()).toEqual([before[1], before[2], before[0]]);
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    // Upload em sequência na ordem final da faixa: b, c, a.
    const uploadedNames = vi
      .mocked(addPostImage)
      .mock.calls.map((call) => (call[1] as File).name);
    expect(uploadedNames).toEqual(['b.png', 'c.png', 'a.png']);
    expect(
      await screen.findByText(/publicação bem-sucedida/i),
    ).toBeInTheDocument();
  });

  it('remover uma miniatura tira a foto da galeria antes de publicar', async () => {
    renderModal();
    await fillContent();
    await userEvent.upload(fileInput(), [file('a.png'), file('b.png')]);
    await screen.findByText('2 fotos');

    await userEvent.click(
      screen.getByRole('button', { name: /remover foto 1/i }),
    );
    expect(await screen.findByText('1 foto')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));
    expect(addPostImage).toHaveBeenCalledTimes(1);
    expect(addPostImage).toHaveBeenCalledWith('post-7', expect.any(File));
    expect((vi.mocked(addPostImage).mock.calls[0][1] as File).name).toBe(
      'b.png',
    );
  });

  it('falha no upload do meio não perde as outras fotos', async () => {
    vi.mocked(addPostImage).mockImplementation(
      async (_postId: string, uploaded: File) => {
        if (uploaded.name === 'b.png') {
          throw new Error('falha simulada');
        }
        return {
          status: 201,
          data: {
            publicId: `img-${uploaded.name}`,
            url: `https://cdn.test/${uploaded.name}`,
            position: 0,
          },
        } as never;
      },
    );

    renderModal();
    await fillContent();
    await userEvent.upload(fileInput(), [
      file('a.png'),
      file('b.png'),
      file('c.png'),
    ]);
    await screen.findByText('3 fotos');
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    expect(addPostImage).toHaveBeenCalledTimes(3);
    expect(
      await screen.findByText(
        /publicação criada, mas não foi possível enviar a imagem/i,
      ),
    ).toBeInTheDocument();
  });
});

const postComTresFotos = {
  publicId: 'post-7',
  title: 'Título antigo',
  content: 'Conteúdo antigo',
  imageURL: 'https://cdn.test/um.png',
  images: [
    {
      publicId: 'img-1',
      url: 'https://cdn.test/um.png',
      position: 0,
      imageFocusX: 0.5,
      imageFocusY: 0.5,
      imageScale: 1,
    },
    {
      publicId: 'img-2',
      url: 'https://cdn.test/dois.png',
      position: 1,
      imageFocusX: 0.5,
      imageFocusY: 0.5,
      imageScale: 1,
    },
    {
      publicId: 'img-3',
      url: 'https://cdn.test/tres.png',
      position: 2,
      imageFocusX: 0.5,
      imageFocusY: 0.5,
      imageScale: 1,
    },
  ],
  categories: [{ id: 2, name: 'Tecnologia' }],
};

function renderEditGallery() {
  return renderWithProviders(
    <>
      {seedAuth(authValue)}
      <ToastProvider>
        <PostModal
          toggle={vi.fn()}
          isUpdate
          postProps={postComTresFotos as never}
        />
      </ToastProvider>
    </>,
    '/feed',
  );
}

describe('PostModal - sincronização da galeria na edição (#560)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCategories).mockResolvedValue([
      { id: 2, name: 'Tecnologia' },
    ] as never);
    vi.mocked(updatePost).mockResolvedValue({ status: 200 } as never);
    vi.mocked(addPostImage).mockResolvedValue({
      status: 201,
      data: {
        publicId: 'img-nova',
        url: 'https://cdn.test/nova.png',
        position: 3,
      },
    } as never);
    vi.mocked(removePostImage).mockResolvedValue({ status: 204 } as never);
    vi.mocked(reorderPostImages).mockResolvedValue({ status: 200 } as never);
    vi.mocked(updatePostImageCrop).mockResolvedValue({ status: 200 } as never);
  });

  it('remover e reordenar sincroniza as remoções e a ordem exata final', async () => {
    renderEditGallery();
    await screen.findByText('3 fotos');

    await userEvent.click(
      screen.getByRole('button', { name: /remover foto 2/i }),
    );
    expect(await screen.findByText('2 fotos')).toBeInTheDocument();

    // Arrasta a primeira (img-1) para o fim: a ordem final é img-3, img-1.
    dragThumb(0, 80);
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(removePostImage).toHaveBeenCalledWith('post-7', 'img-2');
    expect(addPostImage).not.toHaveBeenCalled();
    expect(reorderPostImages).toHaveBeenCalledWith('post-7', [
      'img-3',
      'img-1',
    ]);
    expect(
      await screen.findByText(/publicação editada com sucesso/i),
    ).toBeInTheDocument();
  });

  it('sem mexer na ordem, salvar não chama a reordem', async () => {
    renderEditGallery();
    await screen.findByText('3 fotos');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(reorderPostImages).not.toHaveBeenCalled();
    expect(removePostImage).not.toHaveBeenCalled();
    expect(addPostImage).not.toHaveBeenCalled();
  });

  it('ajuste de uma foto salva só o PATCH dela', async () => {
    renderEditGallery();
    await screen.findByText('3 fotos');

    await userEvent.click(screen.getByRole('button', { name: /foto 3 de 3/i }));
    const preview = await screen.findByRole('img', {
      name: /prévia da imagem anexada/i,
    });
    fireEvent.wheel(preview, { deltaY: -300 });
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(updatePostImageCrop).toHaveBeenCalledTimes(1);
    expect(updatePostImageCrop).toHaveBeenCalledWith('post-7', 'img-3', {
      imageFocusX: 0.5,
      imageFocusY: 0.5,
      imageScale: expect.closeTo(Math.E, 5),
    });
    expect(reorderPostImages).not.toHaveBeenCalled();
  });

  it('foto nova entra no fim e a ordem dela é a da faixa, sem reordem', async () => {
    renderEditGallery();
    await screen.findByText('3 fotos');

    await userEvent.upload(fileInput(), file('nova.png'));
    expect(await screen.findByText('4 fotos')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(addPostImage).toHaveBeenCalledWith('post-7', expect.any(File));
    expect(reorderPostImages).not.toHaveBeenCalled();
    expect(removePostImage).not.toHaveBeenCalled();
  });
});
