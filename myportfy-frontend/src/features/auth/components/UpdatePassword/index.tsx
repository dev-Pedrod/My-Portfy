import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTheme } from 'styled-components';

import { useToast } from '../../../../shared/ui/toast';
import { useResetPassword } from '../../hooks/useAuthMutations';
import type { Password } from '../../../../shared/types/user';
import {
  getApiErrorMessage,
  getApiFieldErrors,
  getApiStatus,
} from '../../../../shared/api/api-error';
import { PWDRequisite } from '../PWDRequisite';
import { ErrorMessage, PWDRequisiteDiv } from '../SignupComponent/styles';
import * as Styled from './styles';

export const UpdatePassword = () => {
  // Tema vigente (#909): a borda de "senha válida" usa o `mintDark`
  // do tema ativo, não o verde fixo do tema claro.
  const theme = useTheme();
  const resetPasswordMutation = useResetPassword();
  const navigate = useNavigate();
  const { token } = useParams();
  const { showToast } = useToast();
  const [errors, setErrors] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [data, setData] = useState<Password>({
    password: '',
    confirmPassword: '',
  });
  const [pwdRequisite, setPWDRequisite] = useState(false);
  const [checks, setChecks] = useState({
    capsLetterCheck: false,
    numberCheck: false,
    pwdLengthCheck: false,
    specialCharCheck: false,
    isValidPassword: false,
  });

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;
    setData({ ...data, [name]: value });
    setErrors(null);
  }

  const handleOnKeyUp = (event: { currentTarget: HTMLInputElement }) => {
    const { value } = event.currentTarget;
    const capsLetterCheck = /[A-Z]/.test(value);
    const numberCheck = /[0-9]/.test(value);
    const pwdLengthCheck = value.length >= 8;
    const specialCharCheck = /[^\p{L}\p{N}\s]/u.test(value);
    setChecks({
      capsLetterCheck,
      numberCheck,
      pwdLengthCheck,
      specialCharCheck,
      isValidPassword:
        capsLetterCheck && numberCheck && pwdLengthCheck && specialCharCheck,
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) {
      setErrors('Link de recuperação inválido ou expirado.');
      return;
    }
    setSubmitting(true);
    try {
      await resetPasswordMutation.mutateAsync({ token, data });
      showToast('Senha alterada com sucesso!', true);
      navigate('/signin');
    } catch (resetError) {
      const fieldErrors = getApiFieldErrors(resetError);
      setErrors(
        getApiStatus(resetError) === 422 && fieldErrors.length > 0
          ? fieldErrors[0].message
          : getApiErrorMessage(
              resetError,
              'Ops! Houve um problema ao alterar a senha.',
            ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Styled.ResetContainer>
      <Styled.FormWrap>
        <Styled.FormContent>
          <Styled.Form onSubmit={handleSubmit}>
            <Styled.FormH1>Crie uma nova senha</Styled.FormH1>
            <Styled.FormLabel htmlFor="password">Senha</Styled.FormLabel>
            <Styled.DivInput
              $hasError={errors != null}
              $borderColor={
                checks.isValidPassword
                  ? theme.colors.mintDark
                  : data.password !== ''
                    ? theme.colors.crimson
                    : undefined
              }
            >
              <Styled.PasswordIcon aria-hidden="true" />
              <Styled.FormInput
                id="password"
                type="password"
                required
                minLength={8}
                maxLength={32}
                name="password"
                autoComplete="new-password"
                placeholder="Senha"
                value={data.password}
                onChange={onChange}
                onKeyUp={handleOnKeyUp}
                onBlur={() => setPWDRequisite(false)}
                onFocus={() => setPWDRequisite(true)}
              />
            </Styled.DivInput>

            <PWDRequisiteDiv>
              {pwdRequisite && (
                <PWDRequisite
                  capsLetterFlag={checks.capsLetterCheck}
                  numberFlag={checks.numberCheck}
                  lengthFlag={checks.pwdLengthCheck}
                  specialCharFlag={checks.specialCharCheck}
                />
              )}
            </PWDRequisiteDiv>

            <Styled.FormLabel htmlFor="confirmPassword">
              Confirme a senha
            </Styled.FormLabel>
            <Styled.DivInput
              $hasError={errors != null}
              $borderColor={
                checks.isValidPassword && data.password === data.confirmPassword
                  ? theme.colors.mintDark
                  : data.confirmPassword !== ''
                    ? theme.colors.crimson
                    : undefined
              }
            >
              <Styled.PasswordIcon aria-hidden="true" />
              <Styled.FormInput
                id="confirmPassword"
                type="password"
                placeholder="Senha"
                name="confirmPassword"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={32}
                value={data.confirmPassword}
                onChange={onChange}
              />
            </Styled.DivInput>

            <ErrorMessage role={errors ? 'alert' : undefined}>
              {errors}
            </ErrorMessage>

            <Styled.FormButton
              type="submit"
              disabled={submitting}
              aria-busy={submitting || undefined}
            >
              {submitting ? 'Enviando...' : 'Enviar'}
            </Styled.FormButton>
          </Styled.Form>
        </Styled.FormContent>
      </Styled.FormWrap>
    </Styled.ResetContainer>
  );
};
