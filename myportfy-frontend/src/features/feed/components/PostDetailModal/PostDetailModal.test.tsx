import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders, seedAuth } from '../../../../test/render';
import { getPostById } from '../../api/posts';
import { PostDetailModal } from '.';

vi.mock('../../api/posts', () => ({
  getPostById: vi.fn(),
  deletePost: vi.fn(),
}));

vi.mock('../../../engagement/api/interactions', () => ({
  reactToPost: vi.fn(),
  unreactToPost: vi.fn(),
  getPostReactions: vi.fn(async () => ({ items: [], nextCursor: null })),
  getComments: vi.fn(async () => ({
    items: [
      {
        publicId: 'comment-1',
        postPublicId: 'post-7',
        parentPublicId: null,
        content: 'Comentário no modal',
        author: { publicId: 'user-3', username: 'bia', fullName: 'Bia' },
        depth: 0,
        replyTo: null,
        reactionCount: 0,
        reactedByMe: false,
        createdAt: new Date().toISOString(),
      },
    ],
    nextCursor: null,
  })),
  getReplies: vi.fn(async () => ({ items: [], nextCursor: null })),
  createComment: vi.fn(),
  updateComment: vi.fn(),
  deleteComment: vi.fn(),
}));

const post = {
  publicId: 'post-7',
  title: 'Meu projeto',
  content: 'Conteúdo completo da publicação',
  author: { publicId: 'user-2', username: 'joao', fullName: 'João' },
  categories: [],
  reactionCount: 1,
  reactedByMe: false,
  commentCount: 1,
};

describe('PostDetailModal', () => {
  beforeEach(() => {
    vi.mocked(getPostById).mockResolvedValue(post as never);
    seedAuth({
      user: {
        publicId: 'user-9',
        username: 'leitor',
        fullName: 'Leitor',
      } as never,
      authenticated: true,
      loading: false,
      login: vi.fn(async () => undefined),
      logout: vi.fn(async () => undefined),
      setUser: vi.fn(),
      restore: vi.fn(),
    });
  });

  it('abre com texto completo, reações e comentários, e fecha no botão', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <Routes>
        <Route path="/feed" element={<p>Feed de fundo</p>} />
        <Route path="/post/:id" element={<PostDetailModal />} />
      </Routes>,
      '/post/3fa85f64-5717-4562-b3fc-2c963f66afa6',
    );

    expect(await screen.findByText('Meu projeto')).toBeInTheDocument();
    expect(getPostById).toHaveBeenCalledWith(
      '3fa85f64-5717-4562-b3fc-2c963f66afa6',
    );
    expect(
      screen.getByText('Conteúdo completo da publicação'),
    ).toBeInTheDocument();
    expect(await screen.findByText('Comentário no modal')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Reagir à publicação/ }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Fechar publicação' }));
    expect(await screen.findByText('Feed de fundo')).toBeInTheDocument();
  });
});
