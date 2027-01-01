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
}));

const file = (name: string) =>
  new File([`conteudo-${name}`], name, { type: 'image/png' });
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
    await confirmAttachEditor();
    expect(await screen.findByText('1 foto')).toBeInTheDocument();

    fireEvent.paste(dialog, {
      clipboardData: { files: [file('colada.png')] },
    });
    await confirmAttachEditor();
    expect(await screen.findByText('2 fotos')).toBeInTheDocument();
    expect(thumbButtons()).toHaveLength(2);
  });

  it('colar GIF no campo de texto anexa pelo campo, sem despejar o HTML junto (#968)', async () => {
    renderModal();
    await fillContent();
    // jsdom não tem execCommand: o espião registra se o editor
    // tentou inserir o HTML que acompanhava a imagem copiada.
    const execCommand = vi.fn(() => true);
    document.execCommand = execCommand as typeof document.execCommand;

    const editor = screen.getByLabelText(/conteúdo da publicação/i);
    const gif = new File(['GIF89a'], 'animado.gif', { type: 'image/gif' });
    fireEvent.paste(editor, {
      clipboardData: {
        files: [gif],
        getData: (type: string) =>
          type === 'text/html' ? '<p>legenda copiada</p>' : '',
      },
    });
    await confirmAttachEditor();

    expect(await screen.findByText('1 foto')).toBeInTheDocument();
    expect(thumbButtons()).toHaveLength(1);
    expect(execCommand).not.toHaveBeenCalledWith(
      'insertHTML',
      expect.anything(),
      expect.anything(),
    );
    expect(editor.textContent).not.toContain('legenda copiada');
  });

  it('colar GIF acima do limite no campo mostra o erro do botão de anexar (#968)', async () => {
    renderModal();
    await fillContent();
    const editor = screen.getByLabelText(/conteúdo da publicação/i);
    const pesado = new File([new Uint8Array(6 * 1024 * 1024)], 'pesado.gif', {
      type: 'image/gif',
    });
    fireEvent.paste(editor, {
      clipboardData: { files: [pesado], getData: () => '' },
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'O GIF deve ter no máximo 5MB.',
    );
    expect(
      screen.queryAllByRole('button', { name: /foto \d+ de \d+/i }),
    ).toHaveLength(0);
  });

  it('anexar várias fotos de uma vez mostra a faixa com contador e selo de capa', async () => {
    renderModal();
    await fillContent();
    await userEvent.upload(fileInput(), [
      file('a.png'),
      file('b.png'),
      file('c.png'),
    ]);
    await confirmAttachEditor();

    expect(await screen.findByText('3 fotos')).toBeInTheDocument();
    expect(screen.getByText('Capa')).toBeInTheDocument();
    expect(thumbButtons()).toHaveLength(3);
    // A primeira foto anexada é a selecionada na prévia grande.
    expect(thumbButtons()[0]).toHaveAttribute('aria-pressed', 'true');
  });

  it('clicar na miniatura troca a prévia grande', async () => {
    renderModal();
    await fillContent();
    await userEvent.upload(fileInput(), [file('a.png'), file('b.png')]);
    await confirmAttachEditor();
    await screen.findByText('2 fotos');

    // A prévia grande é a imagem da moldura com o botão de remover
    // (o avatar do autor também é uma <img> fora de botão e vem
    // antes dela no DOM desde que a galeria desceu, #851).
    const previewImg = () =>
      screen
        .getByRole('button', { name: 'Remover imagem anexada' })
        .parentElement?.querySelector('img');
    const firstSrc = previewImg()?.getAttribute('src');
    expect(firstSrc).toBe(thumbSrcs()[0]);

    await userEvent.click(screen.getByRole('button', { name: /foto 2 de 2/i }));
    expect(previewImg()?.getAttribute('src')).toBe(thumbSrcs()[1]);

    await userEvent.click(screen.getByRole('button', { name: /foto 1 de 2/i }));
    expect(previewImg()?.getAttribute('src')).toBe(firstSrc);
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
    await confirmAttachEditor();
    await screen.findByText('4 fotos');
    await userEvent.upload(fileInput(), [
      file('e.png'),
      file('f.png'),
      file('g.png'),
    ]);
    await confirmAttachEditor();

    expect(await screen.findByText('5 fotos')).toBeInTheDocument();
    expect(thumbButtons()).toHaveLength(5);
    // Sem espaço, o tile de adicionar some da faixa.
    expect(
      screen.queryByLabelText(/adicionar mais fotos/i),
    ).not.toBeInTheDocument();
  });

  it('arrastar a miniatura reordena ao vivo e a ordem sobe na publicação', async () => {
    const toggle = vi.fn();
    renderModal(toggle);
    await fillContent();
    await userEvent.upload(fileInput(), [
      file('a.png'),
      file('b.png'),
      file('c.png'),
    ]);
    await confirmAttachEditor();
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
    // Sem toast de sucesso (#790): o modal simplesmente fecha.
    await waitFor(() => expect(toggle).toHaveBeenCalled());
  });

  it('remover uma miniatura tira a foto da galeria antes de publicar', async () => {
    renderModal();
    await fillContent();
    await userEvent.upload(fileInput(), [file('a.png'), file('b.png')]);
    await confirmAttachEditor();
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

  it('falha no upload do meio não perde as outras fotos e a retomada só envia a que faltou (#790)', async () => {
    let failMiddle = true;
    vi.mocked(addPostImage).mockImplementation(
      async (_postId: string, uploaded: File) => {
        if (failMiddle && uploaded.name === 'b.png') {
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
    const toggle = vi.fn();

    renderModal(toggle);
    await fillContent();
    await userEvent.upload(fileInput(), [
      file('a.png'),
      file('b.png'),
      file('c.png'),
    ]);
    await confirmAttachEditor();
    await screen.findByText('3 fotos');
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    expect(addPostImage).toHaveBeenCalledTimes(3);
    // Erro inline no modal aberto (#790): nada de toast e nada de
    // fechar — as fotos que subiram ficam e a que falhou continua
    // pendente na faixa.
    expect(
      await screen.findByText(/não foi possível enviar a imagem/i),
    ).toBeInTheDocument();
    expect(toggle).not.toHaveBeenCalled();

    failMiddle = false;
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    await waitFor(() => expect(toggle).toHaveBeenCalled());
    // A retomada não recria o post nem reenvia as fotos boas: só a
    // b.png é enviada de novo.
    expect(createPost).toHaveBeenCalledTimes(1);
    expect(addPostImage).toHaveBeenCalledTimes(4);
    expect((vi.mocked(addPostImage).mock.calls[3][1] as File).name).toBe(
      'b.png',
    );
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
    },
    {
      publicId: 'img-2',
      url: 'https://cdn.test/dois.png',
      position: 1,
    },
    {
      publicId: 'img-3',
      url: 'https://cdn.test/tres.png',
      position: 2,
    },
  ],
  categories: [{ id: 2, name: 'Tecnologia' }],
};

function renderEditGallery(toggle = vi.fn()) {
  return renderWithProviders(
    <>
      {seedAuth(authValue)}
      <ToastProvider>
        <PostModal
          toggle={toggle}
          isUpdate
          postProps={postComTresFotos as never}
        />
      </ToastProvider>
    </>,
    '/feed',
  );
}

describe('PostModal - galeria na edição: fotos intocáveis (#1020)', () => {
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
  });

  // Decisão de 2027-01-01 (#1020): na edição nenhuma foto muda.
  // A faixa vira só leitura: sem remover, sem adicionar e sem
  // reordenar; salvar não chama nenhuma mutação de imagem.
  it('a faixa é só leitura: sem remover, sem adicionar e arrastar não reordena (#1020)', async () => {
    const toggle = vi.fn();
    renderEditGallery(toggle);
    await screen.findByText('3 fotos');

    expect(
      screen.queryByRole('button', { name: /remover foto/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText('Adicionar mais fotos'),
    ).not.toBeInTheDocument();

    const before = thumbSrcs();
    dragThumb(0, 80);
    expect(thumbSrcs()).toEqual(before);

    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(removePostImage).not.toHaveBeenCalled();
    expect(addPostImage).not.toHaveBeenCalled();
    expect(reorderPostImages).not.toHaveBeenCalled();
    await waitFor(() => expect(toggle).toHaveBeenCalled());
  });

  it('na edição, a galeria também fica abaixo do texto (#851)', async () => {
    renderEditGallery();
    await screen.findByText('3 fotos');

    const content = screen.getByLabelText(/conteúdo da publicação/i);
    // A prévia grande é a primeira ocorrência da foto selecionada
    // no documento (as miniaturas da faixa vêm depois dela).
    const preview = document.querySelector<HTMLImageElement>(
      'img[src="https://cdn.test/um.png"]',
    );
    expect(preview).not.toBeNull();
    expect(
      preview!.compareDocumentPosition(content) &
        Node.DOCUMENT_POSITION_PRECEDING,
    ).toBeTruthy();
    const save = screen.getByRole('button', { name: 'Salvar' });
    expect(
      preview!.compareDocumentPosition(save) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('sem mexer na ordem, salvar não chama a reordem', async () => {
    renderEditGallery();
    await screen.findByText('3 fotos');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(reorderPostImages).not.toHaveBeenCalled();
    expect(removePostImage).not.toHaveBeenCalled();
    expect(addPostImage).not.toHaveBeenCalled();
  });

  it('na edição não há entrada de arquivo: nenhum input de foto no modal (#1020)', async () => {
    renderEditGallery();
    await screen.findByText('3 fotos');

    expect(document.body.querySelector('input[type="file"]')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(addPostImage).not.toHaveBeenCalled();
    expect(reorderPostImages).not.toHaveBeenCalled();
    expect(removePostImage).not.toHaveBeenCalled();
  });
});
