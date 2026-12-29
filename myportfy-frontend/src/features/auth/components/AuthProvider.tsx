import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';

import axios from 'axios';

import {
  refreshSession,
  setUnauthorizedHandler,
} from '../../../shared/api/client';
import { useToast } from '../../../shared/ui/toast';
import { authenticate, getUserByPublicId, logoutSession } from '../api/auth';
import { isEmailLinkPath } from '../email-link';
import { clearReactionQueue } from '../../engagement/reactions/queue';
import { clearFollowQueue } from '../../social/follows/queue';
import { getCurrentUser } from '../../profile/api/user';
import {
  clearSessionStorage,
  clearVoluntaryLogout,
  markVoluntaryLogout,
  useAuthStore,
} from '../store';
import { usePortfolioDraftStore } from '../../portfolio/store';

/**
 * Liga a store de sessão ao Router, ao toast e ao cliente HTTP:
 * restaura o usuário salvo, injeta login/logout e trata 401
 * (sessão expirada) encerrando a sessão local. 403 nunca desloga.
 */
export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const login = useCallback(
    async (
      username: string,
      password: string,
      redirectTo = '/feed',
      turnstileToken?: string,
    ) => {
      const response = await authenticate({
        username,
        password,
        ...(turnstileToken ? { turnstileToken } : {}),
      });
      const publicId =
        (response.headers['user_public_id'] as string | undefined) ??
        (response.data as { publicId?: string } | undefined)?.publicId;

      if (publicId === undefined || publicId === null || publicId === '') {
        throw new Error('Resposta de login sem o identificador do usuário.');
      }

      const currentUser = await getUserByPublicId(publicId);
      useAuthStore.getState().setUser(currentUser);
      navigate(redirectTo, { replace: true });
    },
    [navigate],
  );

  const logout = useCallback(async () => {
    try {
      await logoutSession();
    } catch {
      // Mesmo se a chamada falhar (ex.: sessão já expirada ou 403 sem
      // cookie), o estado local é limpo e o usuário sai da área logada.
    } finally {
      // A transição é marcada antes de a sessão cair: a guarda de
      // rota ainda renderiza nesta rota protegida e não pode gravar
      // o destino de retorno dela (#1067).
      markVoluntaryLogout();
      useAuthStore.getState().setUser(null);
      usePortfolioDraftStore.getState().clearDraft();
      // Reação pendente não vaza para outra conta (#788).
      clearReactionQueue();
      // Seguir pendente também não (#792).
      clearFollowQueue();
      clearSessionStorage();
      queryClient.clear();
      navigate('/signin', { replace: true });
      showToast('Sessão encerrada. Até logo!', true);
    }
  }, [navigate, queryClient, showToast]);

  // Restaura na montagem, antes das guardas de rota renderizarem,
  // para não redirecionar quem tem usuário salvo.
  useState(() => {
    useAuthStore.getState().restore();
    return true;
  });

  useEffect(() => {
    useAuthStore.setState({ login, logout });
  }, [login, logout]);

  // Chegar às telas de visitante encerra a transição do logout
  // voluntário (#1067): daqui em diante, tentar abrir página
  // protegida sem sessão volta a gravar o retorno pós-login.
  useEffect(() => {
    if (location.pathname === '/signin' || location.pathname === '/signup') {
      clearVoluntaryLogout();
    }
  }, [location.pathname]);

  // Sessão expirada de verdade (refresh falhou): limpa o estado,
  // avisa e volta ao login preservando a rota para retornar após
  // autenticar. Não chama logout: os cookies já foram limpos pelo back.
  // Exceção: destino de link de e-mail (#1082) só limpa, sem avisar
  // nem navegar — a página do link mostra o próprio desfecho.
  const expireSession = useCallback(() => {
    if (!useAuthStore.getState().user) return;
    const from = `${location.pathname}${location.search}`;
    useAuthStore.getState().setUser(null);
    usePortfolioDraftStore.getState().clearDraft();
    // Reação pendente não vaza para outra conta (#788).
    clearReactionQueue();
    // Seguir pendente também não (#792).
    clearFollowQueue();
    clearSessionStorage();
    queryClient.clear();
    // Destino de link de e-mail (#1082): o token é a credencial e a
    // página mostra o próprio desfecho, então a sessão local encerra
    // em silêncio — sem toast e sem ida ao login. Arrastar ao login
    // consumia o token (uso único) pela chamada pública em paralelo
    // e escondia o sucesso: no retorno pós-login, o link reaberto já
    // não valia mais.
    if (isEmailLinkPath(location.pathname)) {
      return;
    }
    showToast('Sua sessão expirou. Faça login novamente.', false);
    if (location.pathname !== '/signin') {
      navigate('/signin', {
        replace: true,
        state: { from, message: 'Sua sessão expirou. Faça login novamente.' },
      });
    }
  }, [location.pathname, location.search, navigate, queryClient, showToast]);

  useEffect(() => {
    setUnauthorizedHandler(() => expireSession());
    return () => setUnauthorizedHandler(null);
  }, [expireSession]);

  // Ao abrir o app com usuário salvo, renova a sessão de forma
  // transparente; se o refresh já expirou, expira com mensagem em vez
  // de deixar a tela "logada" falhando em silêncio.
  useEffect(() => {
    if (!useAuthStore.getState().user) return;
    refreshSession().catch((error: unknown) => {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        expireSession();
      }
    });
    // Só na montagem: renovações seguintes são do interceptor HTTP.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reconcilia o usuário salvo com a sessão do cookie: o login
  // social é full-page (o back emite os cookies e redireciona), então
  // quem diz quem está logado é o /users/me — nunca o storage, que
  // pode estar ausente (primeiro login social) ou ser de outra conta
  // (navegador compartilhado). Sem sessão, a chamada falha e o
  // estado local fica como está (navegação pública não muda).
  // A reconciliação também encerra o `loading` inicial da store: as
  // guardas de rota só decidem depois dela, para não redirecionar
  // ao login uma sessão válida ainda não reconhecida (#641).
  useEffect(() => {
    let cancelled = false;
    getCurrentUser()
      .then((me) => {
        if (cancelled) return;
        useAuthStore.getState().setUser(me);
        useAuthStore.setState({ loading: false });
      })
      .catch(() => {
        if (!cancelled) useAuthStore.setState({ loading: false });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return <>{children}</>;
};
