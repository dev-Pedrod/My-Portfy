import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';

import {
  REQUEST_TIMEOUT_MESSAGE,
  SERVER_UNAVAILABLE_MESSAGE,
  getApiErrorCode,
  getApiErrorMessage,
  getApiFieldErrors,
} from './api-error';

function axiosError(status: number, data: unknown): AxiosError {
  return new AxiosError(
    'Request failed',
    'ERR_BAD_RESPONSE',
    undefined,
    undefined,
    {
      status,
      statusText: '',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data,
    },
  );
}

describe('api-error', () => {
  it('não exibe HTML cru de uma resposta 502 do proxy', () => {
    const error = axiosError(
      502,
      '<!DOCTYPE html><html lang="en"><head><title>502</title></head></html>',
    );

    expect(getApiErrorMessage(error, 'Fallback')).toBe(
      SERVER_UNAVAILABLE_MESSAGE,
    );
    expect(getApiFieldErrors(error)).toEqual([]);
  });

  it('usa a mensagem amigável para erro de rede sem resposta', () => {
    const error = new AxiosError('Network Error', 'ERR_NETWORK');

    expect(getApiErrorMessage(error, 'Fallback')).toBe(
      SERVER_UNAVAILABLE_MESSAGE,
    );
  });

  it('continua exibindo mensagem JSON válida da API', () => {
    const error = axiosError(401, {
      code: 'INVALID_CREDENTIALS',
      message: 'Usuário ou senha incorretos.',
    });

    expect(getApiErrorMessage(error, 'Fallback')).toBe(
      'Usuário ou senha incorretos.',
    );
    expect(getApiErrorCode(error)).toBe('INVALID_CREDENTIALS');
  });

  it('rejeita mensagem longa ou com HTML mesmo fora de 502', () => {
    expect(
      getApiErrorMessage(
        axiosError(500, { message: 'x'.repeat(241) }),
        'Fallback',
      ),
    ).toBe('Fallback');
    expect(
      getApiErrorMessage(
        axiosError(500, { message: '<strong>Erro interno</strong>' }),
        'Fallback',
      ),
    ).toBe('Fallback');
  });

  it('retorna apenas erros de campo no formato esperado', () => {
    const error = axiosError(422, {
      message: 'Validation error.',
      errors: [
        { fieldName: 'email', message: 'Este e-mail já está em uso.' },
        { fieldName: 'username', message: '<script>alert(1)</script>' },
        { fieldName: 123, message: 'Inválido' },
      ],
    });

    expect(getApiFieldErrors(error)).toEqual([
      { fieldName: 'email', message: 'Este e-mail já está em uso.' },
    ]);
  });
  it('timeout tem mensagem própria e compreensível', () => {
    const error = new AxiosError('timeout of 45000ms exceeded', 'ECONNABORTED');
    expect(getApiErrorMessage(error, 'Fallback')).toBe(REQUEST_TIMEOUT_MESSAGE);
  });
});
