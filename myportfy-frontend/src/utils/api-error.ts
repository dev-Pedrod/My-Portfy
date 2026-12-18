import axios from "axios";

import type { ApiErrorBody, ApiFieldError } from "../types/api";

export function getApiStatus(error: unknown): number | undefined {
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return fallback;
}

export function getApiFieldErrors(error: unknown): ApiFieldError[] {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    return error.response?.data?.errors ?? [];
  }
  return [];
}
