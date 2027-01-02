import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { queryKeys } from '../../../../shared/api/query-keys';
import type { User } from '../../../../shared/types/user';
import { useProfilePhoto } from './useProfilePhoto';

const uploadMock = vi.fn(async () => 'https://cdn.example.com/nova.jpg');
const deleteMock = vi.fn(async () => undefined);
const avatarMock = vi.fn(async (input: unknown) => input as User);

vi.mock('../../hooks/useProfile', () => ({
  useUploadProfilePicture: () => ({
    mutateAsync: uploadMock,
    isPending: false,
  }),
  useDeleteProfilePicture: () => ({
    mutateAsync: deleteMock,
    isPending: false,
  }),
  useUpdateAvatarChoice: () => ({ mutateAsync: avatarMock, isPending: false }),
}));

const me: User = {
  publicId: 'user-1',
  username: 'joao',
  fullName: 'João Pedro',
  email: 'joao@example.com',
  birthDate: '1998-05-10',
  emailConfirmed: true,
  profilePictureURL: 'https://cdn.example.com/foto.jpg',
};

function setup() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(
    () =>
      useProfilePhoto({
        account: me,
        contextUser: me,
        setAccount: vi.fn(),
        setUser: vi.fn(),
        showToast: vi.fn(),
      }),
    { wrapper },
  );
  return { result, invalidate };
}

describe('useProfilePhoto (#1166)', () => {
  it('escolher avatar invalida a página pública do perfil (sem reload, a troca não aparecia)', async () => {
    const { result, invalidate } = setup();
    await act(async () => {
      await result.current.handleSelectAvatar('f1');
    });
    expect(avatarMock).toHaveBeenCalled();
    // A foto atual é removida na mesma ação e a página pública é
    // invalidada: é ela que o cabeçalho de /u/joao lê.
    expect(deleteMock).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: queryKeys.publicProfile('joao'),
    });
  });
});
