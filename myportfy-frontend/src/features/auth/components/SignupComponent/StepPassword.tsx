import type { ChangeEvent } from 'react';
import { FaEye, FaEyeSlash } from 'react-icons/fa';

import type { Password, UserError } from '../../../../shared/types/user';
import { PWDRequisite } from '../PWDRequisite';
import {
  strengthSegments,
  type PasswordChecks,
  type SignupForm,
} from './signup-form';
import * as Styled from './styles';
import * as Wizard from './wizard-styles';

type StepPasswordProps = {
  data: SignupForm;
  password: Password;
  errors: UserError;
  checks: PasswordChecks;
  showPassword: boolean;
  showConfirmPassword: boolean;
  onToggleShowPassword: () => void;
  onToggleShowConfirmPassword: () => void;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
};

const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

function longBirthDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return '';
  return `${Number(match[3])} de ${MONTHS[Number(match[2]) - 1]} de ${match[1]}`;
}

const GENDER_LABELS: Record<string, string> = {
  MALE: 'Masculino',
  FEMALE: 'Feminino',
  OTHER: 'Outro',
};

/**
 * Etapa 3 — Sua senha (#586): resumo dos dados, barra de força
 * animada em 4 segmentos (um por requisito), cadeado que fecha ao
 * ficar forte e o checklist de requisitos da #587.
 */
export const StepPassword = ({
  data,
  password,
  errors,
  checks,
  showPassword,
  showConfirmPassword,
  onToggleShowPassword,
  onToggleShowConfirmPassword,
  onChange,
}: StepPasswordProps) => {
  const lit = strengthSegments(checks);
  return (
    <Wizard.StepSlide>
      <Wizard.SummaryList aria-label="Resumo dos seus dados">
        <div>
          <dt>Nome</dt>
          <dd>{data.fullName.trim()}</dd>
        </div>
        <div>
          <dt>Usuário</dt>
          <dd>@{data.username.trim().toLowerCase()}</dd>
        </div>
        <div>
          <dt>E-mail</dt>
          <dd>{data.email.trim()}</dd>
        </div>
        {data.gender && (
          <div>
            <dt>Gênero</dt>
            <dd>
              {data.gender === 'OTHER' && data.genderDescription.trim()
                ? data.genderDescription.trim()
                : GENDER_LABELS[data.gender]}
            </dd>
          </div>
        )}
        {data.birthDate && (
          <div>
            <dt>Nascimento</dt>
            <dd>{longBirthDate(data.birthDate)}</dd>
          </div>
        )}
      </Wizard.SummaryList>

      <Styled.FormLabel htmlFor="password">Senha*</Styled.FormLabel>
      <Styled.DivInput $hasError={errors.password != null}>
        {checks.isValidPassword ? (
          <Styled.LockClosedIcon aria-hidden="true" />
        ) : (
          <Styled.LockOpenIcon aria-hidden="true" />
        )}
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
      <Wizard.StrengthBar aria-hidden="true">
        {[0, 1, 2, 3].map((index) => (
          <Wizard.StrengthSegment
            key={`${index}-${index < lit}`}
            $index={index}
            $lit={index < lit}
          />
        ))}
      </Wizard.StrengthBar>
      <Wizard.StrongText aria-live="polite">
        {checks.isValidPassword ? 'Senha forte!' : ''}
      </Wizard.StrongText>
      <Styled.ErrorMessage
        id="password-error"
        role={errors.password ? 'alert' : undefined}
      >
        {errors.password}
      </Styled.ErrorMessage>

      <Styled.PWDRequisiteDiv>
        <PWDRequisite
          capsLetterFlag={checks.capsLetterCheck}
          numberFlag={checks.numberCheck}
          lengthFlag={checks.pwdLengthCheck}
          specialCharFlag={checks.specialCharCheck}
        />
      </Styled.PWDRequisiteDiv>

      <Styled.FormLabel htmlFor="confirmPassword">
        Confirme a senha*
      </Styled.FormLabel>
      <Styled.DivInput $hasError={errors.confirmPassword != null}>
        {password.confirmPassword !== '' &&
        password.password === password.confirmPassword ? (
          <Styled.LockClosedIcon aria-hidden="true" />
        ) : (
          <Styled.LockOpenIcon aria-hidden="true" />
        )}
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
    </Wizard.StepSlide>
  );
};
