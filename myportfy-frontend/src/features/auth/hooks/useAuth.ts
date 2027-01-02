import { useShallow } from 'zustand/react/shallow';

import { useAuthStore, type AuthState } from '../store';

/** Sessão atual com seletores: só re-renderiza quem usa o que mudou. */
export function useAuth(): AuthState {
  return useAuthStore(
    useShallow((state) => ({
      user: state.user,
      authenticated: state.authenticated,
      loading: state.loading,
      login: state.login,
      logout: state.logout,
      setUser: state.setUser,
      restore: state.restore,
    })),
  );
}
