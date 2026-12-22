import { useMutation } from '@tanstack/react-query';

import type { Password, User } from '../../../shared/types/user';
import {
  createUser,
  forgotPassword,
  resendConfirmationEmail,
  resetPassword,
} from '../api/auth';

export function useSignup() {
  return useMutation({
    mutationFn: (user: User) => createUser(user),
  });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: (email: string) => forgotPassword(email),
  });
}

export function useResetPassword() {
  return useMutation({
    mutationFn: ({ token, data }: { token: string; data: Password }) =>
      resetPassword(token, data),
  });
}

export function useResendConfirmationEmail() {
  return useMutation({
    mutationFn: () => resendConfirmationEmail(),
  });
}
