import axios from 'axios';

import type { ApiErrorBody, ApiFieldError } from '../types/api';

export const SERVER_UNAVAILABLE_MESSAGE =
  'O servidor está acordando ou indisponível no momento. Tente novamente em instantes.';

export const REQUEST_TIMEOUT_MESSAGE =
  'A requisição demorou demais e foi cancelada. Verifique sua conexão e tente novamente.';

const UNAVAILABLE_STATUSES = new Set([502, 503, 504]);
const MAX_SAFE_MESSAGE_LENGTH = 240;
const MAX_SAFE_FIELD_NAME_LENGTH = 80;
const SAFE_CODE_PATTERN = /^[A-Z][A-Z0-9_]*$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getSafeMessage(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }

  const message = value.trim();
  if (
    !message ||
    message.length > MAX_SAFE_MESSAGE_LENGTH ||
    /[<>\u0000-\u001F\u007F]/.test(message)
  ) {
    return undefined;
  }

  return message;
}

function getSafeFieldErrors(value: unknown): ApiFieldError[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item) => {
    if (!isRecord(item)) {
      return [];
    }

    const fieldName =
      typeof item.fieldName === 'string' ? item.fieldName.trim() : '';
    const message = getSafeMessage(item.message);
    if (
      !fieldName ||
      fieldName.length > MAX_SAFE_FIELD_NAME_LENGTH ||
      /[<>\u0000-\u001F\u007F]/.test(fieldName) ||
      !message
    ) {
      return [];
    }

    return [{ fieldName, message }];
  });
}

function parseApiErrorBody(data: unknown): ApiErrorBody | undefined {
  let body = data;

  // Axios normally parses JSON for us. If a proxy returns the JSON body as
  // text, accept it only after parsing and validating the expected shape.
  if (typeof body === 'string') {
    const text = body.trim();
    if (!text.startsWith('{') || text.length > 10_000) {
      return undefined;
    }
    try {
      body = JSON.parse(text) as unknown;
    } catch {
      return undefined;
    }
  }

  if (!isRecord(body)) {
    return undefined;
  }

  const message = getSafeMessage(body.message);
  const code =
    typeof body.code === 'string' && SAFE_CODE_PATTERN.test(body.code)
      ? body.code
      : undefined;
  const errors = getSafeFieldErrors(body.errors);

  if (!message && !code && errors.length === 0) {
    return undefined;
  }

  return {
    ...(message ? { message } : {}),
    ...(code ? { code } : {}),
    ...(errors.length > 0 ? { errors } : {}),
  };
}

export function getApiStatus(error: unknown): number | undefined {
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}

export function getApiErrorCode(error: unknown): string | undefined {
  if (!axios.isAxiosError(error)) {
    return undefined;
  }
  return parseApiErrorBody(error.response?.data)?.code;
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (!axios.isAxiosError(error)) {
    return fallback;
  }

  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return REQUEST_TIMEOUT_MESSAGE;
  }
  const status = error.response?.status;
  if (
    !error.response ||
    (status !== undefined && UNAVAILABLE_STATUSES.has(status))
  ) {
    return SERVER_UNAVAILABLE_MESSAGE;
  }

  return parseApiErrorBody(error.response.data)?.message ?? fallback;
}

export function getApiFieldErrors(error: unknown): ApiFieldError[] {
  if (!axios.isAxiosError(error)) {
    return [];
  }

  const status = error.response?.status;
  if (
    !error.response ||
    (status !== undefined && UNAVAILABLE_STATUSES.has(status))
  ) {
    return [];
  }

  return parseApiErrorBody(error.response.data)?.errors ?? [];
}
