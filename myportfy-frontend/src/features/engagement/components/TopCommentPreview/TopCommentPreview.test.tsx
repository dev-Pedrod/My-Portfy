import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders, seedAuth } from '../../../../test/render';
import { ToastProvider } from '../../../../shared/ui/toast';
import type { AuthState } from '../../../auth/store';
import type { PostComment } from '../../types';
import { TopCommentPreview } from '.';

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
  myReactionType: null,
  reactionTypes: ['LIKE'],
  replies: [],
} as unknown as PostComment;

describe('TopCommentPreview', () => {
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
});
