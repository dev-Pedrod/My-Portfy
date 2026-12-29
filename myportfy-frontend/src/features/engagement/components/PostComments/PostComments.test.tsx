import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type AuthState } from '../../../auth/store';
import { getCurrentUser } from '../../../profile/api/user';
import type { User } from '../../../../shared/types/user';
import { ToastProvider } from '../../../../shared/ui/toast';
import {
  createComment,
  deleteComment,
  getComments,
  getReplies,
  uploadCommentImage,
} from '../../api/interactions';
import type { PostComment } from '../../types';
import { renderWithProviders, seedAuth } from '../../../../test/render';
import { PostComments } from '.';

vi.mock('../../api/interactions', () => ({
  getComments: vi.fn(async () => ({ items: [], nextCursor: null })),
  getReplies: vi.fn(),
  createComment: vi.fn(),
  updateComment: vi.fn(),
  deleteComment: vi.fn(),
  uploadCommentImage: vi.fn(),
}));

// O "me" da guarda de escrita (#1068): confirmado por padrão;
// o teste da guarda sobrescreve para não confirmado.
vi.mock('../../../profile/api/user', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('../../../profile/api/user')>();
  return {
    ...original,
    getCurrentUser: vi.fn(async () => ({
      publicId: 'user-1',
      username: 'joao',
      fullName: 'João',
      email: 'joao@example.com',
      emailConfirmed: true,
    })),
  };
});

const mobileMock = vi.hoisted(() => ({ value: false }));
vi.mock('../../../../shared/ui/useMobileViewport', () => ({
  useMobileViewport: () => mobileMock.value,
}));

function auth(): AuthState {
  return {
    user: {
      publicId: 'user-1',
      username: 'joao',
      fullName: 'João',
    } as AuthState['user'],
    authenticated: true,
    loading: false,
    login: vi.fn(async () => undefined),
    logout: vi.fn(async () => undefined),
    setUser: vi.fn(),
    restore: vi.fn(),
  };
}

function comment(partial: Partial<PostComment>): PostComment {
  return {
    publicId: 'comment-10',
    parentPublicId: null,
    depth: 0,
    content: 'pai',
    imageUrl: null,
    author: {
      publicId: 'user-1',
      username: 'joao',
      fullName: 'João',
      email: '',
    },
    createdAt: '2026-12-18T20:00:00Z',
    editedAt: null,
    deleted: false,
    replyCount: 0,
    reactionCount: 0,
    myReaction: null,
    reactionSummary: [],
    replyTo: null,
    ...partial,
  };
}

const bia = {
  publicId: 'user-2',
  username: 'bia',
  fullName: 'Bia',
  email: '',
};
function renderComments() {
  return renderWithProviders(
    <>
      {seedAuth(auth())}
      <ToastProvider>
        <PostComments postId="post-3" />
      </ToastProvider>
    </>,
  );
}

/** Post aberto: o composer é o ancorado (stickyComposer). */
function renderStickyComments() {
  return renderWithProviders(
    <>
      {seedAuth(auth())}
      <ToastProvider>
        <PostComments postId="post-3" stickyComposer />
      </ToastProvider>
    </>,
  );
}

/** Anexar abre o editor (fluxo do LinkedIn, #1041): confirma no
 * "Avançar" para a foto entrar no comentário. */
async function confirmAttachEditor() {
  const advance = await screen.findByRole('button', { name: 'Avançar' });
  await userEvent.click(advance);
  await waitFor(() =>
    expect(screen.queryByRole('dialog', { name: 'Editar fotos' })).toBeNull(),
  );
}

describe('PostComments attachment', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getComments).mockResolvedValue({ items: [], nextCursor: null });
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    URL.revokeObjectURL = vi.fn();
  });

  it('mostra preview do anexo e permite remover antes de comentar', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <>
        {seedAuth(auth())}
        <ToastProvider>
          <PostComments postId="post-3" />
        </ToastProvider>
      </>,
    );
    await waitFor(() =>
      expect(screen.getByText(/Nenhum comentário ainda/)).toBeInTheDocument(),
    );

    const input = screen.getByLabelText('Anexar imagem ou GIF ao comentário');
    const file = new File([new Uint8Array(10)], 'foto-grande.jpg', {
      type: 'image/jpeg',
    });
    await user.upload(input, file);

    await confirmAttachEditor();
    expect(
      screen.getByAltText('Pré-visualização do anexo'),
    ).toBeInTheDocument();
    expect(screen.getByText('foto-grande.jpg')).toBeInTheDocument();
    // Só imagem já habilita comentar.
    expect(screen.getByRole('button', { name: 'Comentar' })).toBeEnabled();

    await user.click(
      screen.getByRole('button', { name: 'Remover imagem anexada' }),
    );

    expect(
      screen.queryByAltText('Pré-visualização do anexo'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('foto-grande.jpg')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Comentar' })).toBeDisabled();
  });

  it('colar ou soltar imagem no composer anexa pelo mesmo caminho (#638)', async () => {
    renderComments();
    await waitFor(() =>
      expect(screen.getByText(/Nenhum comentário ainda/)).toBeInTheDocument(),
    );
    URL.createObjectURL = vi.fn(() => 'blob:preview');

    const campo = screen.getByLabelText('Novo comentário');
    const form = campo.closest('form');
    expect(form).not.toBeNull();

    // Colar (Ctrl+V) com imagem na área de transferência.
    const colada = new File([new Uint8Array(8)], 'colada.png', {
      type: 'image/png',
    });
    fireEvent.paste(campo, { clipboardData: { files: [colada] } });

    await confirmAttachEditor();
    expect(
      await screen.findByAltText('Pré-visualização do anexo'),
    ).toBeInTheDocument();
    expect(screen.getByText('colada.png')).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', { name: 'Remover imagem anexada' }),
    );
    expect(
      screen.queryByAltText('Pré-visualização do anexo'),
    ).not.toBeInTheDocument();

    // Soltar um arquivo sobre o composer.
    const solta = new File([new Uint8Array(8)], 'solta.jpg', {
      type: 'image/jpeg',
    });
    fireEvent.drop(form as HTMLElement, {
      dataTransfer: { types: ['Files'], files: [solta], dropEffect: 'copy' },
    });

    await confirmAttachEditor();
    expect(
      await screen.findByAltText('Pré-visualização do anexo'),
    ).toBeInTheDocument();
    expect(screen.getByText('solta.jpg')).toBeInTheDocument();
  });

  it('colar GIF no campo entra pelo mesmo fluxo do botão e sobe no envio (#968)', async () => {
    const user = userEvent.setup();
    Element.prototype.scrollIntoView = vi.fn();
    vi.mocked(uploadCommentImage).mockResolvedValue(
      'https://cdn.example.com/animado.gif',
    );
    vi.mocked(createComment).mockResolvedValue(
      comment({
        publicId: 'comment-20',
        content: '',
        imageUrl: 'https://cdn.example.com/animado.gif',
      }),
    );
    renderComments();
    await waitFor(() =>
      expect(screen.getByText(/Nenhum comentário ainda/)).toBeInTheDocument(),
    );

    // A entrega do teclado chega como um paste com o arquivo no
    // próprio campo: anexa igual ao botão de anexar.
    const campo = screen.getByLabelText('Novo comentário');
    const gif = new File(['GIF89a'], 'animado.gif', { type: 'image/gif' });
    fireEvent.paste(campo, { clipboardData: { files: [gif] } });

    await confirmAttachEditor();
    expect(
      await screen.findByAltText('Pré-visualização do anexo'),
    ).toBeInTheDocument();
    expect(screen.getByText('animado.gif')).toBeInTheDocument();

    // No envio, o arquivo passa pelo upload do comentário — onde
    // moram os limites do GIF, os mesmos do caminho do botão.
    await user.click(screen.getByRole('button', { name: 'Comentar' }));
    await waitFor(() =>
      expect(uploadCommentImage).toHaveBeenCalledWith('post-3', gif),
    );
    await waitFor(() =>
      expect(createComment).toHaveBeenCalledWith(
        'post-3',
        '',
        null,
        'https://cdn.example.com/animado.gif',
      ),
    );
  });
});

describe('PostComments thread e envio imediato', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    URL.revokeObjectURL = vi.fn();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('usa ícone react-icons no anexo, sem emoji de UI', async () => {
    vi.mocked(getComments).mockResolvedValue({ items: [], nextCursor: null });
    const { container } = renderComments();
    await screen.findByText(/Nenhum comentário ainda/);
    const input = screen.getByLabelText('Anexar imagem ou GIF ao comentário');
    expect(input.closest('label')?.querySelector('svg')).not.toBeNull();
    expect(container.textContent).not.toContain('🖼️');
  });

  // Regressão da #628 — coberto por este teste (auditoria #734).
  it('carrega o fio plano: respostas irmãs no mesmo nível, com menção inicial', async () => {
    const user = userEvent.setup();
    const rootComment = comment({ replyCount: 2 });
    const firstReply = comment({
      publicId: 'comment-11',
      parentPublicId: 'comment-10',
      depth: 1,
      content: '@joao resposta um',
      replyTo: { username: 'joao' },
      author: bia,
    });
    const secondReply = comment({
      publicId: 'comment-12',
      parentPublicId: 'comment-11',
      depth: 1,
      content: '@bia resposta dois',
      replyTo: { username: 'bia' },
    });
    vi.mocked(getComments).mockResolvedValue({
      items: [rootComment],
      nextCursor: null,
    });
    // O endpoint do fio devolve o fio inteiro, raiz inclusive.
    vi.mocked(getReplies).mockResolvedValue({
      items: [rootComment, firstReply, secondReply],
      nextCursor: null,
    });
    const { container } = renderComments();
    expect(await screen.findByText('pai')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Responder (2)' }));

    const parent = container.querySelector('[data-comment-id="comment-10"]');
    const first = container.querySelector('[data-comment-id="comment-11"]');
    const second = container.querySelector('[data-comment-id="comment-12"]');
    expect(await screen.findByText('resposta um')).toBeInTheDocument();
    expect(screen.getByText('resposta dois')).toBeInTheDocument();
    // As duas respostas estão no bloco da raiz, como irmãs: nenhuma
    // contém a outra (nada de aninhamento novo ao responder resposta).
    expect(parent?.contains(first)).toBe(true);
    expect(parent?.contains(second)).toBe(true);
    expect(first?.contains(second)).toBe(false);
    expect(second?.contains(first)).toBe(false);
    // A raiz não se repete dentro do bloco de respostas.
    expect(parent?.querySelectorAll('[data-comment-id]')).toHaveLength(2);
    // A menção inicial vira a linha de contexto "Respondendo a
    // @usuario" (#651), sem duplicar o prefixo que o back grava no
    // conteúdo e sem link de perfil (o clique vai ao comentário).
    const firstBlock = within(first as HTMLElement);
    expect(
      firstBlock.getByRole('button', { name: 'Ir para o comentário de @joao' }),
    ).toHaveTextContent('Respondendo a @joao');
    expect(first?.textContent).not.toContain('@joao @joao');
    const secondBlock = within(second as HTMLElement);
    expect(
      secondBlock.getByRole('button', { name: 'Ir para o comentário de @bia' }),
    ).toHaveTextContent('Respondendo a @bia');
  });

  it('clicar em "Respondendo a @…" rola e destaca o comentário respondido (#651)', async () => {
    const user = userEvent.setup();
    const scrolled: Element[] = [];
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this);
    };
    const rootComment = comment({ replyCount: 2 });
    const firstReply = comment({
      publicId: 'comment-11',
      parentPublicId: 'comment-10',
      depth: 1,
      content: '@joao primeira',
      replyTo: { username: 'joao' },
      author: bia,
    });
    const secondReply = comment({
      publicId: 'comment-12',
      parentPublicId: 'comment-11',
      depth: 1,
      content: '@bia segunda',
      replyTo: { username: 'bia' },
    });
    vi.mocked(getComments).mockResolvedValue({
      items: [rootComment],
      nextCursor: null,
    });
    vi.mocked(getReplies).mockResolvedValue({
      items: [rootComment, firstReply, secondReply],
      nextCursor: null,
    });
    const { container } = renderComments();
    await screen.findByText('pai');
    await user.click(
      await screen.findByRole(
        'button',
        { name: 'Responder (2)' },
        { timeout: 10_000 },
      ),
    );
    // Espera o fio renderizar antes de consultar o DOM: a busca das
    // respostas é assíncrona e, sob carga, passa do tempo padrão.
    // O corpo da segunda resposta é "segunda" — a menção inicial
    // vira a linha "Respondendo a" e sai do texto (#651).
    await screen.findByText('segunda', undefined, {
      timeout: 10_000,
    });
    const second = container.querySelector(
      '[data-comment-id="comment-12"]',
    ) as HTMLElement;
    await user.click(
      within(second).getByRole('button', {
        name: 'Ir para o comentário de @bia',
      }),
    );
    const first = container.querySelector(
      '[data-comment-id="comment-11"]',
    ) as HTMLElement;
    // Rolou até a resposta respondida (o destaque visual vem do
    // mesmo effectiveHighlightId do deep link).
    expect(scrolled).toContain(first);
    expect(second.textContent).toContain('Respondendo a @bia');
    expect(second.textContent).not.toContain('@bia @bia');
  });

  it('controle único "Responder (N)": abre a resposta e o fio juntos (#730)', async () => {
    const user = userEvent.setup();
    const rootComment = comment({ replyCount: 1 });
    const reply = comment({
      publicId: 'comment-11',
      parentPublicId: 'comment-10',
      depth: 1,
      content: 'resposta única',
      replyTo: { username: 'joao' },
      author: bia,
    });
    vi.mocked(getComments).mockResolvedValue({
      items: [rootComment],
      nextCursor: null,
    });
    vi.mocked(getReplies).mockResolvedValue({
      items: [rootComment, reply],
      nextCursor: null,
    });
    renderComments();
    expect(await screen.findByText('pai')).toBeInTheDocument();

    // Um botão só, com o contador no rótulo.
    const toggle = screen.getByRole('button', { name: 'Responder (1)' });
    await user.click(toggle);
    // Um clique abre o fio e o campo de resposta, com uma busca só.
    expect(await screen.findByText('resposta única')).toBeInTheDocument();
    expect(screen.getByLabelText('Responder comentário')).toBeInTheDocument();
    expect(vi.mocked(getReplies).mock.calls).toHaveLength(1);

    // Clicar de novo cancela a resposta; o fio continua aberto e
    // nada é buscado de novo (comentário ativo não tem recolher
    // separado — o "(N)" isolado era o controle antigo, #639).
    await user.click(toggle);
    expect(
      screen.queryByLabelText('Responder comentário'),
    ).not.toBeInTheDocument();
    expect(screen.getByText('resposta única')).toBeInTheDocument();
    expect(vi.mocked(getReplies).mock.calls).toHaveLength(1);
  });

  it('fio longo pagina pelo link "Ver mais respostas" no fim do fio (#639)', async () => {
    const user = userEvent.setup();
    const rootComment = comment({ replyCount: 2 });
    const first = comment({
      publicId: 'comment-11',
      parentPublicId: 'comment-10',
      depth: 1,
      content: 'primeira página',
      replyTo: { username: 'joao' },
      author: bia,
    });
    const second = comment({
      publicId: 'comment-12',
      parentPublicId: 'comment-10',
      depth: 1,
      content: 'segunda página',
      replyTo: { username: 'joao' },
      author: bia,
    });
    vi.mocked(getComments).mockResolvedValue({
      items: [rootComment],
      nextCursor: null,
    });
    vi.mocked(getReplies)
      .mockResolvedValueOnce({
        items: [rootComment, first],
        nextCursor: 'cursor-2',
      })
      .mockResolvedValueOnce({
        items: [rootComment, first, second],
        nextCursor: null,
      });
    renderComments();
    await screen.findByText('pai');
    await user.click(screen.getByRole('button', { name: 'Responder (2)' }));
    expect(await screen.findByText('primeira página')).toBeInTheDocument();

    const more = screen.getByRole('button', { name: 'Ver mais respostas' });
    await user.click(more);
    expect(await screen.findByText('segunda página')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Ver mais respostas' }),
    ).not.toBeInTheDocument();
  });

  it('ações híbridas: Responder em texto, Editar/Apagar/Denunciar em ícones', async () => {
    vi.mocked(getComments).mockResolvedValue({
      items: [
        comment({ publicId: 'comment-10' }),
        comment({ publicId: 'comment-20', content: 'da bia', author: bia }),
      ],
      nextCursor: null,
    });
    const { container } = renderComments();
    await screen.findByText('pai');
    const mine = within(
      container.querySelector('[data-comment-id="comment-10"]') as HTMLElement,
    );
    const theirs = within(
      container.querySelector('[data-comment-id="comment-20"]') as HTMLElement,
    );

    // Responder é texto nos dois; o restante é ícone com nome acessível.
    expect(mine.getByRole('button', { name: 'Responder' })).toBeInTheDocument();
    expect(
      mine.getByRole('button', { name: 'Editar comentário' }),
    ).toBeInTheDocument();
    expect(
      mine.getByRole('button', { name: 'Apagar comentário' }),
    ).toBeInTheDocument();
    expect(
      mine.queryByRole('button', { name: 'Denunciar comentário' }),
    ).not.toBeInTheDocument();
    expect(
      theirs.getByRole('button', { name: 'Responder' }),
    ).toBeInTheDocument();
    expect(
      theirs.getByRole('button', { name: 'Denunciar comentário' }),
    ).toBeInTheDocument();
    expect(
      theirs.queryByRole('button', { name: 'Editar comentário' }),
    ).not.toBeInTheDocument();
    expect(
      theirs.queryByRole('button', { name: 'Apagar comentário' }),
    ).not.toBeInTheDocument();
  });

  it('resposta própria reagida: reação, Responder, Editar e Apagar na mesma linha de ações', async () => {
    const user = userEvent.setup();
    const rootComment = comment({
      replyCount: 1,
      content: 'da bia',
      author: bia,
    });
    const ownReply = comment({
      publicId: 'comment-11',
      parentPublicId: 'comment-10',
      depth: 1,
      content: '@bia minha resposta',
      replyTo: { username: 'bia' },
      reactionCount: 3,
      reactionSummary: [{ emoji: '❤️', count: 3 }],
    });
    vi.mocked(getComments).mockResolvedValue({
      items: [rootComment],
      nextCursor: null,
    });
    vi.mocked(getReplies).mockResolvedValue({
      items: [rootComment, ownReply],
      nextCursor: null,
    });
    const { container } = renderComments();
    expect(await screen.findByText('da bia')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Responder (1)' }));
    const reply = container.querySelector(
      '[data-comment-id="comment-11"]',
    ) as HTMLElement;
    expect(reply).not.toBeNull();
    const block = within(reply);
    const remove = block.getByRole('button', { name: 'Apagar comentário' });
    const row = remove.parentElement as HTMLElement;
    // A linha completa divide o mesmo contêiner de ações: é esse
    // contêiner, em linha única, que impede a lixeira de cair para a
    // linha de baixo no celular (#643).
    expect(
      row.contains(block.getByRole('button', { name: 'Editar comentário' })),
    ).toBe(true);
    expect(row.contains(block.getByRole('button', { name: 'Responder' }))).toBe(
      true,
    );
    expect(
      row.contains(
        block.getByRole('button', { name: /reagir ao comentário/i }),
      ),
    ).toBe(true);
    expect(within(row).getByText('3')).toBeInTheDocument();
  });

  it('responder a uma resposta abre o composer no mesmo nível, com contexto', async () => {
    const user = userEvent.setup();
    const rootComment = comment({ replyCount: 1 });
    const replyFromBia = comment({
      publicId: 'comment-11',
      parentPublicId: 'comment-10',
      depth: 1,
      content: '@joao resposta da bia',
      replyTo: { username: 'joao' },
      author: bia,
    });
    vi.mocked(getComments).mockResolvedValue({
      items: [rootComment],
      nextCursor: null,
    });
    vi.mocked(getReplies).mockResolvedValue({
      items: [rootComment, replyFromBia],
      nextCursor: null,
    });
    vi.mocked(createComment).mockResolvedValue(
      comment({
        publicId: 'comment-12',
        parentPublicId: 'comment-11',
        depth: 1,
        content: '@bia resposta da resposta',
        replyTo: { username: 'bia' },
      }),
    );
    const { container } = renderComments();
    await screen.findByText('pai');
    await user.click(screen.getByRole('button', { name: 'Responder (1)' }));
    const replyBlock = container.querySelector(
      '[data-comment-id="comment-11"]',
    ) as HTMLElement;
    await user.click(
      within(replyBlock).getByRole('button', { name: 'Responder' }),
    );

    // O composer abre dentro do bloco da resposta respondida (mesmo
    // nível), anunciando a quem se responde. (A faixa é o <p> do
    // composer; a resposta em si também tem a linha de contexto da
    // #651, que é botão.)
    const composer = within(replyBlock).getByLabelText('Responder comentário');
    const context = composer.closest('form')?.querySelector('p');
    expect(context?.textContent).toContain('@bia');
    await user.type(composer, 'resposta da resposta');
    await user.click(
      screen.getAllByRole('button', { name: 'Responder' }).at(-1)!,
    );

    // A resposta nova entra como irmã no mesmo fio (parent é a
    // resposta da Bia) e aparece no bloco da raiz.
    await waitFor(() =>
      expect(createComment).toHaveBeenCalledWith(
        'post-3',
        'resposta da resposta',
        'comment-11',
        null,
      ),
    );
    const rootBlock = container.querySelector('[data-comment-id="comment-10"]');
    expect(
      await within(rootBlock as HTMLElement).findByText('resposta da resposta'),
    ).toBeInTheDocument();
  });

  it('mostra o comentário na hora, antes da API responder', async () => {
    const user = userEvent.setup();
    vi.mocked(getComments).mockResolvedValue({ items: [], nextCursor: null });
    let resolveCreate!: (value: PostComment) => void;
    vi.mocked(createComment).mockImplementation(
      () =>
        new Promise<PostComment>((resolve) => {
          resolveCreate = resolve;
        }),
    );
    renderComments();
    await screen.findByText(/Nenhum comentário ainda/);
    await user.type(screen.getByLabelText('Novo comentário'), 'top demais');
    await user.click(screen.getByRole('button', { name: 'Comentar' }));
    // Ainda sem resposta da API, já aparece.
    expect(await screen.findByText('top demais')).toBeInTheDocument();
    resolveCreate(comment({ publicId: 'comment-99', content: 'top demais' }));
    await waitFor(() =>
      expect(screen.getAllByText('top demais')).toHaveLength(1),
    );
  });

  it('remove o otimista e restaura o rascunho sem toast se a API falhar (#790)', async () => {
    const user = userEvent.setup();
    vi.mocked(getComments).mockResolvedValue({ items: [], nextCursor: null });
    vi.mocked(createComment).mockRejectedValue(new Error('falhou'));
    renderComments();
    await screen.findByText(/Nenhum comentário ainda/);
    await user.type(screen.getByLabelText('Novo comentário'), 'vai falhar');
    await user.click(screen.getByRole('button', { name: 'Comentar' }));
    await waitFor(() =>
      expect(document.querySelector('[data-comment-id]')).toBeNull(),
    );
    // O campo é um editável de texto puro (#968): o "valor" dele é
    // o texto contido, não a propriedade value de um textarea.
    expect(screen.getByLabelText('Novo comentário').textContent).toBe(
      'vai falhar',
    );
    // Sem toast (#790): nenhuma mensagem de erro aparece.
    expect(
      screen.queryByText(/não foi possível comentar/i),
    ).not.toBeInTheDocument();
  });

  it('falha no envio restaura o rascunho com o anexo junto (#790)', async () => {
    const user = userEvent.setup();
    vi.mocked(getComments).mockResolvedValue({ items: [], nextCursor: null });
    vi.mocked(createComment).mockRejectedValue(new Error('falhou'));
    renderComments();
    await screen.findByText(/Nenhum comentário ainda/);
    await user.type(screen.getByLabelText('Novo comentário'), 'com anexo');
    await user.upload(
      screen.getByLabelText('Anexar imagem ou GIF ao comentário'),
      new File(['png'], 'foto.png', { type: 'image/png' }),
    );

    await confirmAttachEditor();
    expect(
      screen.getByAltText('Pré-visualização do anexo'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Comentar' }));
    await waitFor(() =>
      expect(screen.getByLabelText('Novo comentário').textContent).toBe(
        'com anexo',
      ),
    );
    // O anexo não se perde na falha: a prévia continua no composer
    // para reenviar como está.
    expect(
      screen.getByAltText('Pré-visualização do anexo'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Remover imagem anexada' }),
    ).toBeInTheDocument();
  });

  it('falha na resposta restaura o rascunho com o anexo junto (#790)', async () => {
    const user = userEvent.setup();
    vi.mocked(getComments).mockResolvedValue({
      items: [comment({})],
      nextCursor: null,
    });
    vi.mocked(createComment).mockRejectedValue(new Error('falhou'));
    renderComments();
    await screen.findByText('pai');
    await user.click(screen.getByRole('button', { name: 'Responder' }));
    await user.type(
      screen.getByLabelText('Responder comentário'),
      'resposta com anexo',
    );
    await user.upload(
      screen.getByLabelText('Anexar imagem ou GIF à resposta'),
      new File(['png'], 'resp.png', { type: 'image/png' }),
    );

    await confirmAttachEditor();
    expect(
      screen.getByAltText('Pré-visualização do anexo'),
    ).toBeInTheDocument();
    await user.click(
      screen.getAllByRole('button', { name: 'Responder' }).at(-1)!,
    );
    await waitFor(() =>
      expect(screen.getByLabelText('Responder comentário').textContent).toBe(
        'resposta com anexo',
      ),
    );
    expect(
      screen.getByAltText('Pré-visualização do anexo'),
    ).toBeInTheDocument();
  });

  it('responde com imagem na thread pelo mesmo anexo', async () => {
    const user = userEvent.setup();
    vi.mocked(getComments).mockResolvedValue({
      items: [comment({})],
      nextCursor: null,
    });
    vi.mocked(uploadCommentImage).mockResolvedValue(
      'https://cdn.example.com/resposta.jpg',
    );
    vi.mocked(createComment).mockResolvedValue(
      comment({
        publicId: 'comment-11',
        parentPublicId: 'comment-10',
        depth: 1,
        content: 'com imagem',
        imageUrl: 'https://cdn.example.com/resposta.jpg',
      }),
    );
    renderComments();
    await screen.findByText('pai');
    await user.click(screen.getByRole('button', { name: 'Responder' }));
    // O composer de resposta anuncia a quem se responde (#607).
    expect(screen.getByText(/Respondendo a/)).toBeInTheDocument();
    const input = screen.getByLabelText('Anexar imagem ou GIF à resposta');
    await user.upload(
      input,
      new File([new Uint8Array(10)], 'resposta.jpg', { type: 'image/jpeg' }),
    );

    await confirmAttachEditor();
    expect(
      screen.getByAltText('Pré-visualização do anexo'),
    ).toBeInTheDocument();
    await user.type(
      screen.getByLabelText('Responder comentário'),
      'com imagem',
    );
    await user.click(
      screen.getAllByRole('button', { name: 'Responder' }).at(-1)!,
    );
    await waitFor(() =>
      expect(createComment).toHaveBeenCalledWith(
        'post-3',
        'com imagem',
        'comment-10',
        'https://cdn.example.com/resposta.jpg',
      ),
    );
    expect(
      await screen.findByAltText('Imagem do comentário'),
    ).toBeInTheDocument();
  });

  it('colar GIF no campo da resposta inline anexa pelo campo (#968)', async () => {
    const user = userEvent.setup();
    vi.mocked(getComments).mockResolvedValue({
      items: [comment({})],
      nextCursor: null,
    });
    vi.mocked(uploadCommentImage).mockResolvedValue(
      'https://cdn.example.com/resposta.gif',
    );
    vi.mocked(createComment).mockResolvedValue(
      comment({
        publicId: 'comment-12',
        parentPublicId: 'comment-10',
        depth: 1,
        content: '',
        imageUrl: 'https://cdn.example.com/resposta.gif',
      }),
    );
    renderComments();
    await screen.findByText('pai');
    await user.click(screen.getByRole('button', { name: 'Responder' }));

    const campo = screen.getByLabelText('Responder comentário');
    const gif = new File(['GIF89a'], 'resposta.gif', { type: 'image/gif' });
    fireEvent.paste(campo, { clipboardData: { files: [gif] } });

    await confirmAttachEditor();
    expect(
      await screen.findByAltText('Pré-visualização do anexo'),
    ).toBeInTheDocument();
    expect(screen.getByText('resposta.gif')).toBeInTheDocument();

    await user.click(
      screen.getAllByRole('button', { name: 'Responder' }).at(-1)!,
    );
    await waitFor(() =>
      expect(uploadCommentImage).toHaveBeenCalledWith('post-3', gif),
    );
    await waitFor(() =>
      expect(createComment).toHaveBeenCalledWith(
        'post-3',
        '',
        'comment-10',
        'https://cdn.example.com/resposta.gif',
      ),
    );
  });

  it('composer ancorado (publicação aberta) comenta pelo botão de enviar', async () => {
    const user = userEvent.setup();
    vi.mocked(createComment).mockResolvedValue(
      comment({ publicId: 'comment-11' }),
    );
    renderWithProviders(
      <>
        {seedAuth(auth())}
        <ToastProvider>
          <PostComments postId="post-3" stickyComposer />
        </ToastProvider>
      </>,
    );
    const send = screen.getByRole('button', { name: 'Comentar' });
    expect(send).toBeDisabled();
    await user.type(screen.getByLabelText('Novo comentário'), 'pelo rodapé');
    expect(send).toBeEnabled();
    await user.click(send);
    await waitFor(() =>
      expect(vi.mocked(createComment)).toHaveBeenCalledWith(
        'post-3',
        'pelo rodapé',
        null,
        null,
      ),
    );
  });

  // Regressão da #698 — coberto por este teste (auditoria #734).
  it('durante o envio, o botão mostra o envio e um novo clique não duplica', async () => {
    const user = userEvent.setup();
    let resolveCreate: (value: PostComment) => void = () => {};
    vi.mocked(createComment).mockImplementation(
      () =>
        new Promise<PostComment>((resolve) => {
          resolveCreate = resolve;
        }),
    );
    renderWithProviders(
      <>
        {seedAuth(auth())}
        <ToastProvider>
          <PostComments postId="post-3" stickyComposer />
        </ToastProvider>
      </>,
    );
    await user.type(screen.getByLabelText('Novo comentário'), 'sem duplicar');
    const send = screen.getByRole('button', { name: 'Comentar' });
    await user.click(send);
    expect(vi.mocked(createComment)).toHaveBeenCalledTimes(1);
    // O envio fica visível e o botão trava: é a falta desse sinal que
    // fazia a pessoa clicar de novo e duplicar o comentário.
    expect(send).toBeDisabled();
    expect(send).toHaveAttribute('aria-busy', 'true');
    await user.click(send);
    expect(vi.mocked(createComment)).toHaveBeenCalledTimes(1);
    resolveCreate(comment({ publicId: 'comment-12', content: 'sem duplicar' }));
    await waitFor(() => expect(send).toHaveAttribute('aria-busy', 'false'));
    expect(vi.mocked(createComment)).toHaveBeenCalledTimes(1);
  });

  it('comentário removido é placeholder neutro: sem foto nem link do autor (#634)', async () => {
    vi.mocked(getComments).mockResolvedValue({
      items: [
        comment({
          publicId: 'comment-30',
          content: null,
          deleted: true,
          author: {
            ...bia,
            profilePictureURL: 'https://cdn.example.com/foto-da-bia.jpg',
          },
        }),
      ],
      nextCursor: null,
    });
    const { container } = renderComments();
    const block = await waitFor(() => {
      const el = container.querySelector('[data-comment-id="comment-30"]');
      expect(el?.textContent).toContain('Comentário removido');
      return el as HTMLElement;
    });
    // O avatar do placeholder é o neutro: a foto de quem escreveu
    // não aparece, e nada no bloco linka para o perfil dela.
    const avatar = block.querySelector('img');
    expect(avatar?.getAttribute('src')).not.toContain('foto-da-bia');
    expect(avatar?.getAttribute('src')).not.toContain('cdn.example.com');
    expect(
      within(block).queryByRole('link', { name: /Ver perfil/ }),
    ).not.toBeInTheDocument();
    expect(block.textContent).not.toContain('Bia');
  });

  it('comentário removido sem autor (author: null) renderiza o placeholder (#634)', async () => {
    vi.mocked(getComments).mockResolvedValue({
      items: [
        comment({
          publicId: 'comment-31',
          content: null,
          deleted: true,
          author: null,
        }),
      ],
      nextCursor: null,
    });
    const { container } = renderComments();
    await waitFor(() => {
      const el = container.querySelector('[data-comment-id="comment-31"]');
      expect(el?.textContent).toContain('Comentário removido');
    });
  });

  it('comentário removido com respostas: o toggle é rotulado e abre o fio (#1011)', async () => {
    const user = userEvent.setup();
    const removedRoot = comment({
      publicId: 'comment-40',
      content: null,
      deleted: true,
      author: null,
      replyCount: 1,
    });
    const replyFromBia = comment({
      publicId: 'comment-41',
      parentPublicId: 'comment-40',
      depth: 1,
      // Resposta a removido sai da API sem replyTo e sem o prefixo
      // de menção no conteúdo exibido (#634).
      content: 'resposta que fica',
      replyTo: null,
      author: bia,
    });
    vi.mocked(getComments).mockResolvedValue({
      items: [removedRoot],
      nextCursor: null,
    });
    vi.mocked(getReplies).mockResolvedValue({
      items: [removedRoot, replyFromBia],
      nextCursor: null,
    });
    const { container } = renderComments();

    const toggle = await screen.findByRole('button', {
      name: 'Ver respostas',
    });
    // O rótulo visível diz o que o botão faz e quantas respostas
    // sustenta — não é mais um "(1)" órfão ao lado do placeholder.
    expect(toggle).toHaveTextContent('Respostas (1)');

    await user.click(toggle);
    const replyBlock = await waitFor(() => {
      const el = container.querySelector('[data-comment-id="comment-41"]');
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    expect(replyBlock.textContent).toContain('resposta que fica');
    expect(
      screen.getByRole('button', { name: 'Ocultar respostas' }),
    ).toHaveTextContent('Ocultar respostas');
  });

  it('apagar a raiz some com o "Respondendo a" das respostas já carregadas (#1018)', async () => {
    const user = userEvent.setup();
    const rootComment = comment({ replyCount: 1 });
    const replyFromBia = comment({
      publicId: 'comment-11',
      parentPublicId: 'comment-10',
      depth: 1,
      content: '@joao resposta da bia',
      replyTo: { username: 'joao' },
      author: bia,
    });
    vi.mocked(getComments).mockResolvedValue({
      items: [rootComment],
      nextCursor: null,
    });
    vi.mocked(getReplies).mockResolvedValue({
      items: [rootComment, replyFromBia],
      nextCursor: null,
    });
    vi.mocked(deleteComment).mockResolvedValue(undefined);
    const { container } = renderComments();
    await screen.findByText('pai');

    // Com o fio aberto, a resposta nomeia o autor da raiz na linha
    // de contexto — é essa exposição que a exclusão tem de encerrar.
    await user.click(screen.getByRole('button', { name: 'Responder (1)' }));
    const replyBlock = await waitFor(() => {
      const el = container.querySelector('[data-comment-id="comment-11"]');
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    expect(
      within(replyBlock).getByRole('button', {
        name: 'Ir para o comentário de @joao',
      }),
    ).toBeInTheDocument();
    expect(replyBlock.textContent).toContain('resposta da bia');

    const rootBlock = container.querySelector(
      '[data-comment-id="comment-10"]',
    ) as HTMLElement;
    await user.click(
      within(rootBlock).getByRole('button', { name: 'Apagar comentário' }),
    );
    await screen.findByText('Você está prestes a deletar esse comentário');
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));

    // A raiz vira o placeholder neutro e o fio segue aberto, mas a
    // resposta não nomeia mais o autor removido: sem a linha
    // "Respondendo a @…" e sem o prefixo de menção no texto — a
    // mesma tela que um recarregamento mostraria (#634).
    await waitFor(() => {
      const el = container.querySelector('[data-comment-id="comment-10"]');
      expect(el?.textContent).toContain('Comentário removido');
    });
    const updatedReply = container.querySelector(
      '[data-comment-id="comment-11"]',
    ) as HTMLElement;
    expect(updatedReply).not.toBeNull();
    expect(updatedReply.textContent).toContain('resposta da bia');
    expect(updatedReply.textContent).not.toContain('Respondendo a');
    expect(updatedReply.textContent).not.toContain('@joao');
  });

  it('apagar comentário abre o diálogo do produto sem chamar o DELETE', async () => {
    const user = userEvent.setup();
    vi.mocked(getComments).mockResolvedValue({
      items: [comment({})],
      nextCursor: null,
    });
    renderComments();
    await screen.findByText('pai');
    await user.click(screen.getByRole('button', { name: 'Apagar comentário' }));

    expect(
      await screen.findByText('Você está prestes a deletar esse comentário'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('alertdialog', { name: 'Confirmar ação' }),
    ).toBeInTheDocument();
    expect(deleteComment).not.toHaveBeenCalled();
    expect(screen.getByText('pai')).toBeInTheDocument();
  });

  it('cancelar a exclusão do comentário não chama a API e mantém o comentário', async () => {
    const user = userEvent.setup();
    vi.mocked(getComments).mockResolvedValue({
      items: [comment({})],
      nextCursor: null,
    });
    renderComments();
    await screen.findByText('pai');
    await user.click(screen.getByRole('button', { name: 'Apagar comentário' }));
    await screen.findByText('Você está prestes a deletar esse comentário');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(deleteComment).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(
        screen.queryByText('Você está prestes a deletar esse comentário'),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByText('pai')).toBeInTheDocument();
  });

  it('confirmar a exclusão chama o DELETE uma única vez e some com o comentário', async () => {
    const user = userEvent.setup();
    vi.mocked(getComments).mockResolvedValue({
      items: [comment({})],
      nextCursor: null,
    });
    vi.mocked(deleteComment).mockResolvedValue(undefined);
    renderComments();
    await screen.findByText('pai');
    await user.click(screen.getByRole('button', { name: 'Apagar comentário' }));
    await screen.findByText('Você está prestes a deletar esse comentário');
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));

    await waitFor(() => expect(deleteComment).toHaveBeenCalledTimes(1));
    expect(deleteComment).toHaveBeenCalledWith('post-3', 'comment-10');
    await waitFor(() =>
      expect(screen.queryByText('pai')).not.toBeInTheDocument(),
    );
  });

  it('apagar uma resposta também pede confirmação no diálogo', async () => {
    const user = userEvent.setup();
    const rootComment = comment({ replyCount: 1 });
    const myReply = comment({
      publicId: 'comment-11',
      parentPublicId: 'comment-10',
      depth: 1,
      content: '@joao minha resposta',
      replyTo: { username: 'joao' },
    });
    vi.mocked(getComments).mockResolvedValue({
      items: [rootComment],
      nextCursor: null,
    });
    vi.mocked(getReplies).mockResolvedValue({
      items: [rootComment, myReply],
      nextCursor: null,
    });
    vi.mocked(deleteComment).mockResolvedValue(undefined);
    const { container } = renderComments();
    await screen.findByText('pai');
    await user.click(screen.getByRole('button', { name: 'Responder (1)' }));
    const replyBlock = container.querySelector(
      '[data-comment-id="comment-11"]',
    ) as HTMLElement;
    await user.click(
      await within(replyBlock).findByRole('button', {
        name: 'Apagar comentário',
      }),
    );

    expect(
      await screen.findByText('Você está prestes a deletar esse comentário'),
    ).toBeInTheDocument();
    expect(deleteComment).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() => expect(deleteComment).toHaveBeenCalledTimes(1));
    expect(deleteComment).toHaveBeenCalledWith('post-3', 'comment-11');
  });

  it('exibe tempo do comentário e ícones dos tipos de reação presentes', async () => {
    vi.mocked(getComments).mockResolvedValue({
      items: [
        comment({
          createdAt: new Date(Date.now() - 4.5 * 60_000).toISOString(),
          reactionCount: 3,
          reactionSummary: [
            { emoji: '⚡', count: 1 },
            { emoji: '❤️', count: 1 },
            { emoji: '💡', count: 1 },
          ],
        }),
      ],
      nextCursor: null,
    });
    renderComments();
    expect(await screen.findByText(/Há 5 minutos/)).toBeInTheDocument();
    expect(
      screen.getByRole('img', {
        name: 'Reações: Impulsionar 1, Curtir 1, Ideia 1',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/3/)).toBeInTheDocument();
  });
});

describe('PostComments deep link de comentário (#650)', () => {
  let scrolledTo: Element[] = [];

  beforeEach(() => {
    vi.clearAllMocks();
    scrolledTo = [];
    // jsdom não implementa scrollIntoView: registra quem rolou.
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolledTo.push(this);
    };
  });

  function renderWithHighlight(highlightCommentId: string) {
    return renderWithProviders(
      <>
        {seedAuth(auth())}
        <ToastProvider>
          <PostComments
            postId="post-3"
            highlightCommentId={highlightCommentId}
          />
        </ToastProvider>
      </>,
    );
  }

  const rootWithReply = () => comment({ replyCount: 1 });
  const replyFromBia = () =>
    comment({
      publicId: 'comment-11',
      parentPublicId: 'comment-10',
      depth: 1,
      content: '@joao resposta no fio',
      replyTo: { username: 'joao' },
      author: bia,
    });

  it('resposta alvo: resolve o fio pelo id dela, expande sozinho e rola até ela', async () => {
    const rootComment = rootWithReply();
    vi.mocked(getComments).mockResolvedValue({
      items: [rootComment],
      nextCursor: null,
    });
    vi.mocked(getReplies).mockResolvedValue({
      items: [rootComment, replyFromBia()],
      nextCursor: null,
    });
    const { container } = renderWithHighlight('comment-11');

    // A resposta aparece sem clique no "(N)".
    expect(await screen.findByText('resposta no fio')).toBeInTheDocument();
    expect(getReplies).toHaveBeenCalledWith('post-3', 'comment-11', null);
    expect(
      screen.queryByRole('button', { name: /ver mais respostas/i }),
    ).not.toBeInTheDocument();
    const replyElement = container.querySelector(
      '[data-comment-id="comment-11"]',
    );
    expect(replyElement).not.toBeNull();
    // E a tela rola até a resposta destacada.
    await waitFor(() =>
      expect(
        scrolledTo.some(
          (element) => element.getAttribute('data-comment-id') === 'comment-11',
        ),
      ).toBe(true),
    );
  });

  it('alvo inexistente: abre normalmente, sem expandir, sem erro e sem rolar', async () => {
    vi.mocked(getComments).mockResolvedValue({
      items: [rootWithReply()],
      nextCursor: null,
    });
    vi.mocked(getReplies).mockRejectedValue(new Error('404'));
    renderWithHighlight('comment-404');

    expect(await screen.findByText('pai')).toBeInTheDocument();
    await waitFor(() =>
      expect(getReplies).toHaveBeenCalledWith('post-3', 'comment-404', null),
    );
    // O fio continua recolhido, como numa abertura comum.
    expect(
      screen.getByRole('button', { name: 'Responder (1)' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(scrolledTo).toHaveLength(0);
  });
});

describe('PostComments no celular (#693)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mobileMock.value = true;
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    URL.revokeObjectURL = vi.fn();
    vi.mocked(getComments).mockResolvedValue({
      items: [
        comment({
          publicId: 'comment-20',
          content: 'comentário da bia',
          author: bia,
        }),
      ],
      nextCursor: null,
    });
    vi.mocked(createComment).mockResolvedValue(
      comment({
        publicId: 'comment-21',
        parentPublicId: 'comment-20',
        depth: 1,
        content: 'resposta pelo composer principal',
      }),
    );
  });

  afterEach(() => {
    mobileMock.value = false;
  });

  it('responder usa só o composer principal, com a faixa do respondido', async () => {
    const user = userEvent.setup();
    renderStickyComments();
    await screen.findByText('comentário da bia');

    await user.click(screen.getByRole('button', { name: 'Responder' }));

    // Nenhum segundo campo abre dentro do comentário.
    expect(
      screen.queryByLabelText('Responder comentário'),
    ).not.toBeInTheDocument();
    // O composer principal vira o campo da resposta, anunciando a quem.
    const field = screen.getByLabelText('Nova resposta');
    expect(screen.getByText(/Respondendo a/).textContent).toContain('@bia');
    await user.type(field, 'resposta pelo composer principal');
    const form = field.closest('form') as HTMLElement;
    await user.click(within(form).getByRole('button', { name: 'Responder' }));

    await waitFor(() =>
      expect(createComment).toHaveBeenCalledWith(
        'post-3',
        'resposta pelo composer principal',
        'comment-20',
        null,
      ),
    );
    // Enviou: a faixa sai e o campo volta a ser comentário novo.
    await waitFor(() =>
      expect(screen.queryByText(/Respondendo a/)).not.toBeInTheDocument(),
    );
    expect(screen.getByLabelText('Novo comentário')).toBeInTheDocument();
  });

  it('cancelar a resposta limpa a faixa e volta ao comentário novo', async () => {
    const user = userEvent.setup();
    renderStickyComments();
    await screen.findByText('comentário da bia');

    await user.click(screen.getByRole('button', { name: 'Responder' }));
    expect(screen.getByText(/Respondendo a/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancelar resposta' }));
    expect(screen.queryByText(/Respondendo a/)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Novo comentário')).toBeInTheDocument();
    expect(createComment).not.toHaveBeenCalled();
  });

  it('no feed (sem o post aberto), responder abre o campo inline no comentário (#730)', async () => {
    const user = userEvent.setup();
    renderComments();
    await screen.findByText('comentário da bia');

    await user.click(screen.getByRole('button', { name: 'Responder' }));

    // O campo de resposta abre dentro do comentário, como no desktop.
    expect(screen.getByLabelText('Responder comentário')).toBeInTheDocument();
    // O composer principal continua sendo o de comentário novo: nada
    // de virar campo de resposta fora do post aberto.
    expect(screen.getByLabelText('Novo comentário')).toBeInTheDocument();
    expect(screen.queryByLabelText('Nova resposta')).not.toBeInTheDocument();
  });

  it('sem e-mail confirmado, comentar mostra o aviso de comentar e não envia (#1068)', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      publicId: 'user-1',
      username: 'joao',
      fullName: 'João',
      email: 'joao@example.com',
      emailConfirmed: false,
    } as User);
    const user = userEvent.setup();
    renderComments();

    const campo = await screen.findByLabelText('Novo comentário');
    await user.type(campo, 'comentário barrado');
    await user.click(screen.getByRole('button', { name: 'Comentar' }));

    // O aviso aparece na hora, com o texto da ação, e nada sai
    // para a API; o rascunho fica no campo (editável de texto
    // puro: o valor é o textContent, como no teste da #790).
    expect(await screen.findByText(/para comentar/i)).toBeInTheDocument();
    expect(createComment).not.toHaveBeenCalled();
    expect(campo.textContent).toBe('comentário barrado');

    await user.click(
      screen.getByRole('button', {
        name: 'Fechar aviso de confirmação de e-mail',
      }),
    );
    expect(screen.queryByText(/para comentar/i)).not.toBeInTheDocument();
  });
});
