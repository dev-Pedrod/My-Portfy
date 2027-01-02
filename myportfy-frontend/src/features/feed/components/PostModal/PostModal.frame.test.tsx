import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getCategories } from '../../api/categories';
import {
  addPostImage,
  createPost,
  removePostImage,
  reorderPostImages,
  updatePost,
  updatePostImageFrame,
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
  updatePostImageFrame: vi.fn(),
}));

const file = (name: string) =>
  new File([`conteudo-${name}`], name, { type: 'image/png' });

async function attach(name: string) {
  const input =
    document.body.querySelector<HTMLInputElement>('input[type="file"]');
  expect(input).not.toBeNull();
  fireEvent.change(input!, { target: { files: [file(name)] } });
  await confirmAttachEditor();
}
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

async function fillContent() {
  await userEvent.type(
    await screen.findByLabelText(/conteúdo da publicação/i),
    'Post com ajuste',
  );
}

async function openFrameEditor() {
  await userEvent.click(await screen.findByRole('button', { name: 'Ajustar' }));
  return screen.findByRole('dialog', { name: 'Ajustar foto' });
}

const postComFoto = {
  publicId: 'post-7',
  title: 'Título antigo',
  content: 'Conteúdo antigo',
  imageURL: 'https://cdn.test/capa.png',
  images: [
    {
      publicId: 'img-9',
      url: 'https://cdn.test/capa.png',
      position: 0,
      focusX: 0.5,
      focusY: 0.5,
      scale: 1,
    },
  ],
  categories: [{ id: 2, name: 'Tecnologia' }],
};

function renderEditModal() {
  return renderWithProviders(
    <>
      {seedAuth(authValue)}
      <ToastProvider>
        <PostModal toggle={vi.fn()} isUpdate postProps={postComFoto as never} />
      </ToastProvider>
    </>,
    '/feed',
  );
}

function renderCreateModal(toggle = vi.fn()) {
  return renderWithProviders(
    <>
      {seedAuth(authValue)}
      <ToastProvider>
        <PostModal toggle={toggle} />
      </ToastProvider>
    </>,
    '/feed',
  );
}

describe('PostModal - ajuste da foto (#1014)', () => {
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
    vi.mocked(reorderPostImages).mockResolvedValue({ status: 200 } as never);
    vi.mocked(removePostImage).mockResolvedValue({ status: 204 } as never);
    vi.mocked(updatePost).mockResolvedValue({ status: 200 } as never);
    vi.mocked(updatePostImageFrame).mockResolvedValue({
      status: 200,
    } as never);
  });

  it('publicar com ajuste chama o PATCH do frame DEPOIS do upload da foto', async () => {
    const toggle = vi.fn();
    renderCreateModal(toggle);
    await fillContent();
    await attach('foto.png');
    await openFrameEditor();
    fireEvent.change(screen.getByLabelText('Zoom'), {
      target: { value: '2' },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Pronto' }));

    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    await waitFor(() => expect(toggle).toHaveBeenCalled());
    expect(updatePostImageFrame).toHaveBeenCalledTimes(1);
    expect(updatePostImageFrame).toHaveBeenCalledWith(
      'post-7',
      'img-foto.png',
      {
        focusX: 0.5,
        focusY: 0.5,
        scale: 2,
        detailCrop: null,
      },
    );
    expect(vi.mocked(addPostImage).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(updatePostImageFrame).mock.invocationCallOrder[0],
    );
  });

  it('a prévia do composer reflete o ajuste ao voltar do editor (#1020)', async () => {
    // O autor ajustava, voltava ao composer e via a foto crua —
    // nenhuma confirmação de que o ajuste tinha pego. A prévia é
    // a foto do feed no composer: com o zoom aplicado no editor,
    // ela carrega o enquadramento da exibição (escala sobre o foco).
    renderCreateModal();
    await fillContent();
    await attach('foto.png');
    await openFrameEditor();
    fireEvent.change(screen.getByLabelText('Zoom'), {
      target: { value: '2' },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Pronto' }));

    const adjustButton = await screen.findByRole('button', {
      name: 'Ajustar',
    });
    // A foto mora no quadro da prévia; os botões (Ajustar/Editar,
    // #1041) ficam na faixa de ações dentro do mesmo quadro.
    const previewImg =
      adjustButton.parentElement!.parentElement!.querySelector<HTMLImageElement>(
        'img',
      );
    expect(previewImg).not.toBeNull();
    expect(previewImg!.style.transform).toBe('scale(2)');
    expect(previewImg!.style.objectPosition).toBe('50% 50%');
  });

  it('abrir o editor e fechar sem mexer NÃO chama o PATCH ao publicar', async () => {
    const toggle = vi.fn();
    renderCreateModal(toggle);
    await fillContent();
    await attach('foto.png');
    await openFrameEditor();
    await userEvent.click(
      screen.getByRole('button', { name: 'Fechar ajuste' }),
    );

    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    await waitFor(() => expect(toggle).toHaveBeenCalled());
    expect(addPostImage).toHaveBeenCalledTimes(1);
    expect(updatePostImageFrame).not.toHaveBeenCalled();
  });

  // Decisão de 2027-01-01 (#1020): o ajuste de foto só existe na
  // criação. Na edição o botão Ajustar some e salvar nunca chama
  // o PATCH de frame; a foto fica com o ajuste com que nasceu.
  it('editar: sem botão Ajustar e salvar não chama o PATCH de frame (#1020)', async () => {
    renderEditModal();
    await screen.findByText('Conteúdo antigo');

    expect(
      screen.queryByRole('button', { name: 'Ajustar' }),
    ).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(updatePost).toHaveBeenCalled());
    expect(updatePostImageFrame).not.toHaveBeenCalled();
  });
});
