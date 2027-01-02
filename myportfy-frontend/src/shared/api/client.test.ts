import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  api,
  API_TIMEOUT_MS,
  UPLOAD_TIMEOUT_MS,
  setUnauthorizedHandler,
} from './client';

import type { InternalAxiosRequestConfig } from 'axios';

type AdapterConfig = InternalAxiosRequestConfig;

function httpError(config: AdapterConfig, status: number) {
  const error = new Error('falhou') as Error & {
    config: AdapterConfig;
    response: {
      status: number;
      data: unknown;
      headers: object;
      config: AdapterConfig;
    };
    isAxiosError: boolean;
  };
  error.config = config;
  error.response = { status, data: {}, headers: {}, config };
  error.isAxiosError = true;
  return error;
}

function ok(config: AdapterConfig, data: unknown = {}) {
  return { data, status: 200, statusText: 'OK', headers: {}, config };
}

function networkError(config: AdapterConfig) {
  const error = new Error('sem rede') as Error & {
    config: AdapterConfig;
    isAxiosError: boolean;
  };
  error.config = config;
  error.isAxiosError = true;
  return error;
}

describe('cliente HTTP', () => {
  afterEach(() => {
    setUnauthorizedHandler(null);
    api.defaults.adapter = undefined;
  });

  it('403 não renova nem avisa o handler', async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    const urls: string[] = [];
    api.defaults.adapter = async (config) => {
      urls.push(config.url ?? '');
      throw httpError(config, 403);
    };

    await expect(api.get('/forbidden')).rejects.toThrow();
    expect(handler).not.toHaveBeenCalled();
    expect(urls).toEqual(['/forbidden']);
  });

  it('422 não renova nem avisa o handler (#1072)', async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    const urls: string[] = [];
    api.defaults.adapter = async (config) => {
      urls.push(config.url ?? '');
      throw httpError(config, 422);
    };

    await expect(api.post('/users/me/email-change', {})).rejects.toThrow();
    expect(handler).not.toHaveBeenCalled();
    expect(urls).toEqual(['/users/me/email-change']);
  });

  it('401 renova a sessão e repete a requisição original uma vez', async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    let attempts = 0;
    api.defaults.adapter = async (config) => {
      if (config.url?.includes('/auth/refresh-token')) {
        expect(config.headers['X-Requested-With']).toBe('XMLHttpRequest');
        return ok(config);
      }
      attempts += 1;
      if (attempts === 1) throw httpError(config, 401);
      return ok(config, { ok: true });
    };

    const response = await api.get('/users/me');
    expect(response.data).toEqual({ ok: true });
    expect(attempts).toBe(2);
    expect(handler).not.toHaveBeenCalled();
  });

  it('401 simultâneos compartilham uma única renovação', async () => {
    let refreshes = 0;
    const seen = new Set<string>();
    api.defaults.adapter = async (config) => {
      if (config.url?.includes('/auth/refresh-token')) {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return ok(config);
      }
      const url = config.url ?? '';
      if (!seen.has(url)) {
        seen.add(url);
        throw httpError(config, 401);
      }
      return ok(config);
    };

    await Promise.all([api.get('/a'), api.get('/b'), api.get('/c')]);
    expect(refreshes).toBe(1);
  });

  // Regressão da #172 — coberto por este teste (auditoria #734).
  // Desde a #859 a recusa ganha uma segunda tentativa antes de cair:
  // recusado nas duas, avisa o handler uma vez só e não entra em loop.
  it('refresh falhando avisa o handler e não entra em loop', async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    let refreshes = 0;
    api.defaults.adapter = async (config) => {
      if (config.url?.includes('/auth/refresh-token')) refreshes += 1;
      throw httpError(config, 401);
    };

    await expect(api.get('/users/me')).rejects.toThrow();
    expect(refreshes).toBe(2);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith('/users/me');
  });

  // #859: a segunda tentativa relê o cookie que outra superfície pode
  // ter acabado de rotacionar — a sessão não cai na primeira recusa.
  it('refresh aceito na segunda tentativa mantém a sessão', async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    let refreshes = 0;
    let attempts = 0;
    api.defaults.adapter = async (config) => {
      if (config.url?.includes('/auth/refresh-token')) {
        refreshes += 1;
        if (refreshes === 1) throw httpError(config, 401);
        return ok(config);
      }
      attempts += 1;
      if (attempts === 1) throw httpError(config, 401);
      return ok(config, { ok: true });
    };

    const response = await api.get('/users/me');
    expect(response.data).toEqual({ ok: true });
    expect(refreshes).toBe(2);
    expect(handler).not.toHaveBeenCalled();
  });

  // #859: erro de rede/5xx no refresh não é recusa — não repete a
  // tentativa e não encerra a sessão (ex.: cold start do servidor).
  it('erro de rede no refresh não repete nem encerra a sessão', async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    let refreshes = 0;
    api.defaults.adapter = async (config) => {
      if (config.url?.includes('/auth/refresh-token')) {
        refreshes += 1;
        throw networkError(config);
      }
      throw httpError(config, 401);
    };

    await expect(api.get('/users/me')).rejects.toThrow();
    expect(refreshes).toBe(1);
    expect(handler).not.toHaveBeenCalled();
  });

  it('401 no login não tenta renovar nem avisa o handler', async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    const urls: string[] = [];
    api.defaults.adapter = async (config) => {
      urls.push(config.url ?? '');
      throw httpError(config, 401);
    };

    await expect(api.post('/login', {})).rejects.toThrow();
    expect(urls).toEqual(['/login']);
    expect(handler).not.toHaveBeenCalled();
  });
  // Regressão da #308 — coberto por este teste (auditoria #734).
  it('timeout padrão finito e upload com teto maior', () => {
    expect(api.defaults.timeout).toBe(API_TIMEOUT_MS);
    expect(API_TIMEOUT_MS).toBeGreaterThan(0);
    expect(UPLOAD_TIMEOUT_MS).toBeGreaterThan(API_TIMEOUT_MS);
  });
});
