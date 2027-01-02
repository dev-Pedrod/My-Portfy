import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders, seedAuth } from '../../../../test/render';
import { ToastProvider } from '../../../../shared/ui/toast';
import type { AuthState } from '../../../auth/store';
import { getPendingReaction, resetReactionQueue } from '../../reactions/queue';
import type { PostComment } from '../../types';
import { TopCommentPreview } from '.';
import topCommentStyles from './index.tsx?raw';

const authValue = {
  user: { id: 1, username: 'maria' },
  authenticated: true,
  loading: false,
  login: vi.fn(async () => undefined),
  logout: vi.fn(async () => undefined),
  setUser: vi.fn(),
  restore: vi.fn(),
} as unknown as AuthState;

const comment = {
  id: 9,
  publicId: 'comment-9',
  postPublicId: 'post-3',
  postId: 3,
  parentId: null,
  depth: 0,
  content: 'Comentário em destaque',
  imageUrl: null,
  author: { id: 2, username: 'joao', fullName: 'João' },
  createdAt: new Date().toISOString(),
  editedAt: null,
  deleted: false,
  replyCount: 2,
  reactionCount: 4,
  reactedByMe: false,
  myReaction: null,
  reactionSummary: [{ emoji: '❤️', count: 4 }],
  replyTo: null,
} as unknown as PostComment;

describe('TopCommentPreview', () => {
  beforeEach(() => {
    localStorage.clear();
    resetReactionQueue();
  });

  it('mostra o comentário aberto e Ver mais abre a conversa', async () => {
    const onOpenThread = vi.fn();
    renderWithProviders(
      <>
        {seedAuth(authValue)}
        <ToastProvider>
          <TopCommentPreview comment={comment} onOpenThread={onOpenThread} />
        </ToastProvider>
      </>,
      '/feed',
    );
    expect(screen.getByText('Comentário em destaque')).toBeInTheDocument();
    expect(screen.getByText('@joao')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Ver mais comentários' }),
    );
    expect(onOpenThread).toHaveBeenCalledTimes(1);
  });

  it('reagir é otimista pela fila (#788): pinta na hora, sem esperar rede', async () => {
    renderWithProviders(
      <>
        {seedAuth(authValue)}
        <TopCommentPreview comment={comment} onOpenThread={vi.fn()} />
      </>,
      '/feed',
    );
    await userEvent.click(
      screen.getByRole('button', { name: /Reagir ao comentário/ }),
    );
    // O contador anda na hora e o gesto fica pendente na fila.
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(
      getPendingReaction({ kind: 'COMMENT', id: comment.publicId })?.desired,
    ).toBe('❤️');
  });
});

describe('TopCommentPreview layout (#361)', () => {
  it('is indented with light gray rounded background, smaller avatar and link line', () => {
    expect(topCommentStyles).toContain('margin: 0.4rem 2rem 1.6rem 6.4rem');
    expect(topCommentStyles).toContain('border-radius: 1.2rem');
    expect(topCommentStyles).toContain('width: 2.8rem');
    expect(topCommentStyles).toContain('&::before');
  });
});
