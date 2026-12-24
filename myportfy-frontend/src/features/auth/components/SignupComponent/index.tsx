import { useState, type ChangeEvent, type FormEvent } from 'react';

import { useAuth } from '../../hooks/useAuth';
import { useUsernameAvailability } from '../../hooks/useUsernameAvailability';
import { useToast } from '../../../../shared/ui/toast';
import { useSignup } from '../../hooks/useAuthMutations';
import type { Password, User, UserError } from '../../../../shared/types/user';
import { getApiErrorMessage } from '../../../../shared/api/api-error';
import { AuthTabs } from '../AuthLayout';
import { SocialLoginButtons } from '../SocialLoginButtons';
import { AccountFields } from './AccountFields';
import { PasswordFields } from './PasswordFields';
import { PersonalFields } from './PersonalFields';
import {
  mapSignupFieldErrors,
  passwordChecks,
  validateSignup,
  type PasswordChecks,
  type SignupForm,
} from './signup-form';
import * as Styled from './styles';

export const Signup = () => {
  const { login } = useAuth();
  const signup = useSignup();
  const { showToast } = useToast();
  const [data, setData] = useState<SignupForm>({
    email: '',
    fullName: '',
    username: '',
    birthDate: '',
    gender: '',
  });
  const [errors, setErrors] = useState<UserError>({});
  const [password, setPassword] = useState<Password>({
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [pwdRequisite, setPWDRequisite] = useState(false);
  const [checks, setChecks] = useState<PasswordChecks>({
    capsLetterCheck: false,
    numberCheck: false,
    pwdLengthCheck: false,
    specialCharCheck: false,
    isValidPassword: false,
  });
  const usernameAvailability = useUsernameAvailability(data.username);

  function onChange(event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const { name, value } = event.target;
    if (name === 'password' || name === 'confirmPassword') {
      setPassword((current) => ({ ...current, [name]: value }));
      if (name === 'password') {
        setChecks(passwordChecks(value));
      }
    } else {
      setData((current) => ({ ...current, [name]: value }));
    }
    setErrors((current) => ({ ...current, [name]: null }));
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const validation = validateSignup(data, password);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      const firstInvalid = Object.keys(validation)[0];
      document.getElementById(firstInvalid)?.focus();
      return;
    }

    window.scrollTo(0, 0);
    setSubmitting(true);

    const newUser: User = {
      email: data.email.trim(),
      fullName: data.fullName.trim(),
      username: data.username.trim(),
      password,
      ...(data.birthDate ? { birthDate: data.birthDate } : {}),
      ...(data.gender ? { gender: data.gender } : {}),
    };

    try {
      const response = await signup.mutateAsync(newUser);
      if (response.status === 201) {
        // Só promete o e-mail se o back confirmar o envio. Se ele não
        // saiu (false ou campo ausente em API antiga), avisa sem
        // prometer e leva direto ao perfil, onde fica o botão
        // "Reenviar e-mail de confirmação".
        const emailConfirmationSent =
          response.data?.emailConfirmationSent === true;
        if (emailConfirmationSent) {
          showToast(
            `Olá ${data.username.trim()}! Enviamos um e-mail de confirmação para você`,
            true,
          );
        } else {
          showToast(
            `Olá ${data.username.trim()}! Sua conta foi criada, mas não foi possível enviar o e-mail de confirmação agora. Confirme depois em Perfil > Reenviar e-mail de confirmação.`,
            false,
          );
        }
        await login(
          data.username.trim(),
          password.password,
          emailConfirmationSent ? '/feed' : '/profile',
        );
      }
    } catch (signupError) {
      const errorValues = mapSignupFieldErrors(signupError);
      setErrors(errorValues);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Styled.SignupContainer>
      <AuthTabs active="signup" />
      <Styled.Form onSubmit={handleSubmit} noValidate>
        <Styled.FormTitle>Crie sua conta grátis</Styled.FormTitle>
        <Styled.FormSubtitle>
          Em poucos minutos seu portfólio está no ar.
        </Styled.FormSubtitle>
        <AccountFields
          data={data}
          errors={errors}
          onChange={onChange}
          usernameAvailability={usernameAvailability}
        />
        <PasswordFields
          password={password}
          errors={errors}
          checks={checks}
          showPassword={showPassword}
          showConfirmPassword={showConfirmPassword}
          pwdRequisite={pwdRequisite}
          onToggleShowPassword={() => setShowPassword((value) => !value)}
          onToggleShowConfirmPassword={() =>
            setShowConfirmPassword((value) => !value)
          }
          onPwdRequisiteChange={setPWDRequisite}
          onChange={onChange}
        />
        <PersonalFields data={data} errors={errors} onChange={onChange} />

        <Styled.FormButton
          type="submit"
          disabled={submitting}
          aria-busy={submitting || undefined}
        >
          {submitting ? 'Cadastrando...' : 'Cadastrar'}
        </Styled.FormButton>
        <Styled.SwitchText>
          Já tem conta? <Styled.Link to="/signin">Entrar</Styled.Link>
        </Styled.SwitchText>
        <SocialLoginButtons />
      </Styled.Form>
    </Styled.SignupContainer>
  );
};
