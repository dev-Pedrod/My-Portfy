import { Gender, type User } from '../../../../shared/types/user';

export type ProfileForm = {
  fullName: string;
  birthDate: string;
  gender: Gender | '';
  username: string;
  email: string;
  biography: string;
};

export type ProfileErrors = Partial<Record<keyof ProfileForm, string>>;

/** Tetos da biografia (#1045): 255 caracteres, até 3 quebras de
 *  linha no total e no máximo 1 linha em branco seguida. */
export const BIOGRAPHY_MAX_LENGTH = 255;
export const BIOGRAPHY_MAX_LINE_BREAKS = 3;

export function isBiographyWithinRules(value: string): boolean {
  if (value.length > BIOGRAPHY_MAX_LENGTH) {
    return false;
  }
  const breaks = value.split('\n').length - 1;
  if (breaks > BIOGRAPHY_MAX_LINE_BREAKS) {
    return false;
  }
  // Duas linhas em branco seguidas são três '\n' consecutivos.
  return !/\n{3,}/.test(value);
}

/**
 * Ao passar de qualquer teto, o campo segura o último valor
 * válido (#1045), mesmo comportamento do editor ao bater o limite:
 * a digitação que violar a régua simplesmente não entra.
 */
export function nextBiographyValue(current: string, candidate: string): string {
  return isBiographyWithinRules(candidate) ? candidate : current;
}

export function normalizeGender(gender?: string): Gender | '' {
  const value = gender?.toUpperCase();
  return value === 'MALE' || value === 'FEMALE' || value === 'OTHER'
    ? (value as Gender)
    : '';
}

export function emailConfirmationStatus(user: User | null): boolean | null {
  if (!user) {
    return null;
  }
  if (typeof user.emailConfirmed === 'boolean') {
    return user.emailConfirmed;
  }
  if (typeof user.isEmailEnabled === 'boolean') {
    return user.isEmailEnabled;
  }
  if (typeof user.emailVerified === 'boolean') {
    return user.emailVerified;
  }
  return null;
}
