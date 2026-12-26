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
