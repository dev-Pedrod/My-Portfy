/**
 * Validações client-side espelhando as regras do back-end
 * (UserCreateDto, NameValidator e PasswordValidator).
 */

/** Letras/números com . _ - entre os blocos, sem espaços (2 a 16). */
export const USERNAME_PATTERN = /^[a-zA-Z0-9]+(?:[._-][a-zA-Z0-9]+)*$/;

/** Somente letras (com acentos), espaços e apóstrofo. */
export const FULL_NAME_PATTERN = /^[a-zA-ZÀ-ú]+(?:[ '][a-zA-ZÀ-ú]+)*$/;

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * 8 a 32 caracteres, maiúscula, minúscula, número e caractere especial
 * (qualquer caractere que não seja letra, número ou espaço), sem
 * espaços (#587).
 */
export const PASSWORD_PATTERN =
  /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[^\p{L}\p{N}\s])(?=\S+$).{8,32}$/u;

export function validateUsername(username: string): string | null {
  const value = username.trim();
  if (!value) {
    return 'Informe um nome de usuário.';
  }
  if (value.length < 2 || value.length > 16) {
    return 'O nome de usuário deve ter entre 2 e 16 caracteres.';
  }
  if (!USERNAME_PATTERN.test(value)) {
    return 'Use somente letras, números e ._- entre as letras, sem espaços.';
  }
  return null;
}

export function validateFullName(fullName: string): string | null {
  const value = fullName.trim();
  if (!value) {
    return 'Informe seu nome completo.';
  }
  if (value.length < 2 || value.length > 55) {
    return 'O nome deve ter entre 2 e 55 caracteres.';
  }
  if (!FULL_NAME_PATTERN.test(value)) {
    return 'Use somente letras no nome.';
  }
  return null;
}

export function validateEmail(email: string): string | null {
  const value = email.trim();
  if (!value) {
    return 'Informe seu e-mail.';
  }
  if (!EMAIL_PATTERN.test(value)) {
    return 'Informe um endereço de e-mail válido.';
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) {
    return 'Informe uma senha.';
  }
  if (password.length < 8 || password.length > 32) {
    return 'A senha deve ter entre 8 e 32 caracteres.';
  }
  if (!PASSWORD_PATTERN.test(password)) {
    return 'A senha deve conter letras maiúsculas, minúsculas, números e caracteres especiais, sem espaços.';
  }
  return null;
}

export function validatePasswordConfirmation(
  password: string,
  confirmPassword: string,
): string | null {
  if (!confirmPassword) {
    return 'Confirme a senha.';
  }
  if (confirmPassword !== password) {
    return 'As senhas devem ser iguais.';
  }
  return null;
}

/** Hoje no fuso local, em ISO (yyyy-mm-dd), para `max` de inputs date. */
export function todayISODate(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function validateBirthDate(birthDate: string): string | null {
  if (!birthDate) {
    return null;
  }
  if (Number.isNaN(Date.parse(birthDate))) {
    return 'Informe uma data de nascimento válida.';
  }
  if (birthDate > todayISODate()) {
    return 'A data de nascimento não pode ser no futuro.';
  }
  return null;
}

export function validateOptionalHttpUrl(url: string): string | null {
  const value = url.trim();
  if (!value) {
    return null;
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return 'Informe uma URL válida começando com http:// ou https://.';
    }
  } catch {
    return 'Informe uma URL válida começando com http:// ou https://.';
  }
  return null;
}
