export type ApiFieldError = {
  fieldName: string;
  message: string;
};

/** Corpo de erro padrão devolvido pela API. */
export type ApiErrorBody = {
  code?: string;
  message?: string;
  errors?: ApiFieldError[];
};
