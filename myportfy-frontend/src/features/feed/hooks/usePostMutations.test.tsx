import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { queryKeys } from '../../../shared/api/query-keys';
import {
  addPostImage,
  deletePostImage,
  removePostImage,
  reorderPostImages,
  updatePostImageCrop,
} from '../api/posts';
import {
  useAddPostImage,
  useDeletePostImage,
  useRemovePostImage,
  useReorderPostImages,
  useUpdatePostImageCrop,
} from './usePostMutations';

vi.mock('../api/posts', () => ({
  createPost: vi.fn(),
  deletePost: vi.fn(),
  deletePostImage: vi.fn(),
  updatePost: vi.fn(),
  addPostImage: vi.fn(),
  removePostImage: vi.fn(),
  reorderPostImages: vi.fn(),
  updatePostImageCrop: vi.fn(),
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
    vi.mocked(addPostImage).mockResolvedValue({ status: 201 } as never);
    vi.mocked(deletePostImage).mockResolvedValue({ status: 200 } as never);
    vi.mocked(removePostImage).mockResolvedValue({ status: 204 } as never);
    vi.mocked(reorderPostImages).mockResolvedValue({ status: 200 } as never);
    vi.mocked(updatePostImageCrop).mockResolvedValue({ status: 200 } as never);
  });

  it('adding an image invalidates the feed and the post detail', async () => {
    const { wrapper, invalidate } = makeWrapper();
    const { result } = renderHook(() => useAddPostImage(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        postId: 'post-7',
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

  it('removing a gallery image invalidates the feed and the post detail', async () => {
    const { wrapper, invalidate } = makeWrapper();
    const { result } = renderHook(() => useRemovePostImage(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ postId: 'post-7', imageId: 'img-1' });
    });

    await waitFor(() => {
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['feed'] });
      expect(invalidate).toHaveBeenCalledWith({
        queryKey: queryKeys.post('post-7'),
      });
    });
  });

  it('saving the crop invalidates the feed and the post detail', async () => {
    const { wrapper, invalidate } = makeWrapper();
    const { result } = renderHook(() => useUpdatePostImageCrop(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        postId: 'post-7',
        imageId: 'img-1',
        crop: { imageFocusX: 0.25, imageFocusY: 0.75, imageScale: 2 },
      });
    });

    await waitFor(() => {
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['feed'] });
      expect(invalidate).toHaveBeenCalledWith({
        queryKey: queryKeys.post('post-7'),
      });
    });
  });

  it('reordering the gallery invalidates the feed and the post detail', async () => {
    const { wrapper, invalidate } = makeWrapper();
    const { result } = renderHook(() => useReorderPostImages(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        postId: 'post-7',
        imageIds: ['img-2', 'img-1'],
      });
    });

    expect(reorderPostImages).toHaveBeenCalledWith('post-7', [
      'img-2',
      'img-1',
    ]);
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
