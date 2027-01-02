import { useMutation } from '@tanstack/react-query';

import type { Password, User } from '../../../shared/types/user';
import {
  createUser,
  forgotPassword,
  requestReactivation,
  resendConfirmationEmail,
  resetPassword,
} from '../api/auth';

export function useSignup() {
  return useMutation({
    mutationFn: ({
      user,
      turnstileToken,
    }: {
      user: User;
      turnstileToken?: string;
    }) => createUser(user, turnstileToken),
  });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: ({
      email,
      turnstileToken,
    }: {
      email: string;
      turnstileToken?: string;
    }) => forgotPassword(email, turnstileToken),
  });
}

export function useRequestReactivation() {
  return useMutation({
    mutationFn: (email: string) => requestReactivation(email),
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
