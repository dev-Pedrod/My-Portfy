import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { type AuthState } from '../../../auth/store';
import { ToastProvider } from '../../../../shared/ui/toast';
import {
  createComment,
  getComments,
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
  reactToComment: vi.fn(),
  unreactToComment: vi.fn(),
  uploadCommentImage: vi.fn(),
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
    postPublicId: 'post-3',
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
    reactedByMe: false,
    myReactionType: null,
    reactionTypes: [],
    replies: [],
    ...partial,
  };
}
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

  it('renderiza respostas aninhadas na thread com avatar', async () => {
    const reply = comment({
      publicId: 'comment-11',
      parentPublicId: 'comment-10',
      depth: 1,
      content: 'resposta',
    });
    vi.mocked(getComments).mockResolvedValue({
      items: [comment({ replyCount: 1, replies: [reply] })],
      nextCursor: null,
    });
    const { container } = renderComments();
    expect(await screen.findByText('pai')).toBeInTheDocument();
    expect(screen.getByText('resposta')).toBeInTheDocument();
    const parent = container.querySelector('[data-comment-id="comment-10"]');
    const child = container.querySelector('[data-comment-id="comment-11"]');
    expect(parent?.contains(child)).toBe(true);
    expect(parent?.querySelectorAll('img').length).toBeGreaterThanOrEqual(2);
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

  it('remove o otimista e avisa se a API falhar', async () => {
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
    expect(screen.getByLabelText('Novo comentário')).toHaveValue('vai falhar');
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
    const input = screen.getByLabelText('Anexar imagem ou GIF à resposta');
    await user.upload(
      input,
      new File([new Uint8Array(10)], 'resposta.jpg', { type: 'image/jpeg' }),
    );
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

  it('exibe tempo do comentário e ícones dos tipos de reação presentes', async () => {
    vi.mocked(getComments).mockResolvedValue({
      items: [
        comment({
          createdAt: new Date(Date.now() - 4.5 * 60_000).toISOString(),
          reactionCount: 3,
          reactionTypes: ['LIKE', 'IDEA', 'LIGHTNING'],
        }),
      ],
      nextCursor: null,
    });
    renderComments();
    expect(await screen.findByText(/Há 5 minutos/)).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Reações: Curtir, Impulsionar, Ideia' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/3/)).toBeInTheDocument();
  });
});
