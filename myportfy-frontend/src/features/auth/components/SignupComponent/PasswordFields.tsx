import type { ChangeEvent } from 'react';
import { FaEye, FaEyeSlash } from 'react-icons/fa';

import type { Password, UserError } from '../../../../shared/types/user';
import { PWDRequisite } from '../PWDRequisite';
import type { PasswordChecks } from './signup-form';
import * as Styled from './styles';

type PasswordFieldsProps = {
  password: Password;
  errors: UserError;
  checks: PasswordChecks;
  showPassword: boolean;
  showConfirmPassword: boolean;
  pwdRequisite: boolean;
  onToggleShowPassword: () => void;
  onToggleShowConfirmPassword: () => void;
  onPwdRequisiteChange: (visible: boolean) => void;
  onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
};

/** Senha e confirmação, com requisitos e mostrar/ocultar. */
export const PasswordFields = ({
  password,
  errors,
  checks,
  showPassword,
  showConfirmPassword,
  pwdRequisite,
  onToggleShowPassword,
  onToggleShowConfirmPassword,
  onPwdRequisiteChange,
  onChange,
}: PasswordFieldsProps) => (
  <>
    <Styled.FormLabel htmlFor="password">Senha*</Styled.FormLabel>
    <Styled.DivInput
      $hasError={errors.password != null}
      $borderColor={
        checks.isValidPassword
          ? '#0E7A4F'
          : password.password !== ''
            ? '#DC143C'
            : undefined
      }
    >
      <Styled.PasswordIcon aria-hidden="true" />
      <Styled.FormInput
        id="password"
        type={showPassword ? 'text' : 'password'}
        required
        minLength={8}
        maxLength={32}
        name="password"
        autoComplete="new-password"
        placeholder="Senha"
        value={password.password}
        aria-invalid={errors.password != null || undefined}
        aria-describedby={errors.password ? 'password-error' : undefined}
        onChange={onChange}
        onBlur={() => onPwdRequisiteChange(false)}
        onFocus={() => onPwdRequisiteChange(true)}
      />
      <Styled.TogglePassword
        type="button"
        onClick={onToggleShowPassword}
        aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
        aria-pressed={showPassword}
      >
        {showPassword ? (
          <FaEyeSlash aria-hidden="true" />
        ) : (
          <FaEye aria-hidden="true" />
        )}
      </Styled.TogglePassword>
    </Styled.DivInput>
    <Styled.ErrorMessage
      id="password-error"
      role={errors.password ? 'alert' : undefined}
    >
      {errors.password}
    </Styled.ErrorMessage>

    <Styled.PWDRequisiteDiv>
      {pwdRequisite && (
        <PWDRequisite
          capsLetterFlag={checks.capsLetterCheck}
          numberFlag={checks.numberCheck}
          lengthFlag={checks.pwdLengthCheck}
          specialCharFlag={checks.specialCharCheck}
        />
      )}
    </Styled.PWDRequisiteDiv>

    <Styled.FormLabel htmlFor="confirmPassword">
      Confirme a senha*
    </Styled.FormLabel>
    <Styled.DivInput
      $hasError={errors.confirmPassword != null}
      $borderColor={
        password.confirmPassword !== '' &&
        password.password === password.confirmPassword
          ? '#0E7A4F'
          : password.confirmPassword !== ''
            ? '#DC143C'
            : undefined
      }
    >
      <Styled.PasswordIcon aria-hidden="true" />
      <Styled.FormInput
        id="confirmPassword"
        type={showConfirmPassword ? 'text' : 'password'}
        required
        minLength={8}
        maxLength={32}
        name="confirmPassword"
        autoComplete="new-password"
        placeholder="Confirme a senha"
        value={password.confirmPassword}
        aria-invalid={errors.confirmPassword != null || undefined}
        aria-describedby={
          errors.confirmPassword ? 'confirmPassword-error' : undefined
        }
        onChange={onChange}
      />
      <Styled.TogglePassword
        type="button"
        onClick={onToggleShowConfirmPassword}
        aria-label={
          showConfirmPassword
            ? 'Ocultar confirmação de senha'
            : 'Mostrar confirmação de senha'
        }
        aria-pressed={showConfirmPassword}
      >
        {showConfirmPassword ? (
          <FaEyeSlash aria-hidden="true" />
        ) : (
          <FaEye aria-hidden="true" />
        )}
      </Styled.TogglePassword>
    </Styled.DivInput>
    <Styled.ErrorMessage
      id="confirmPassword-error"
      role={errors.confirmPassword ? 'alert' : undefined}
    >
      {errors.confirmPassword}
    </Styled.ErrorMessage>
  </>
);
