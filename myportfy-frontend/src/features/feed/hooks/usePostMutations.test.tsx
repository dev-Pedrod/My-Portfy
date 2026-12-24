import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { queryKeys } from '../../../shared/api/query-keys';
import { deletePostImage, uploadPostImage } from '../api/posts';
import { useDeletePostImage, useUploadPostImage } from './usePostMutations';

vi.mock('../api/posts', () => ({
  createPost: vi.fn(),
  deletePost: vi.fn(),
  deletePostImage: vi.fn(),
  updatePost: vi.fn(),
  uploadPostImage: vi.fn(),
}));

function makeWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { wrapper, invalidate };
}

describe('post image mutations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(uploadPostImage).mockResolvedValue({ status: 201 } as never);
    vi.mocked(deletePostImage).mockResolvedValue({ status: 200 } as never);
  });

  it('uploading an image invalidates the feed and the post detail', async () => {
    const { wrapper, invalidate } = makeWrapper();
    const { result } = renderHook(() => useUploadPostImage(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        id: 'post-7',
        image: new File(['x'], 'foto.png', { type: 'image/png' }),
      });
    });

    await waitFor(() => {
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['feed'] });
      expect(invalidate).toHaveBeenCalledWith({
        queryKey: queryKeys.post('post-7'),
      });
    });
  });

  it('deleting the image invalidates the feed and the post detail', async () => {
    const { wrapper, invalidate } = makeWrapper();
    const { result } = renderHook(() => useDeletePostImage(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync('post-9');
    });

    await waitFor(() => {
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['feed'] });
      expect(invalidate).toHaveBeenCalledWith({
        queryKey: queryKeys.post('post-9'),
      });
    });
  });
});
