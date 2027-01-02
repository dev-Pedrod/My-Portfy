import type { Password, UserError } from '../../../../shared/types/user';
import { getApiFieldErrors } from '../../../../shared/api/api-error';
import {
  validateBirthDate,
  validateEmail,
  validateFullName,
  validatePassword,
  validatePasswordConfirmation,
  validateUsername,
} from '../../../../shared/lib/validation';

/** Valores de gênero como a API espera (o nome do enum do back). */
export type GenderOption = 'MALE' | 'FEMALE' | 'OTHER';

export type SignupForm = {
  email: string;
  fullName: string;
  username: string;
  birthDate: string;
  gender: GenderOption | '';
  genderDescription: string;
};

export type SignupStep = 1 | 2 | 3 | 4;

/** Segmentos acesos da barra de força: um por requisito cumprido. */
export function strengthSegments(checks: PasswordChecks): number {
  return [
    checks.pwdLengthCheck,
    checks.capsLetterCheck,
    checks.numberCheck,
    checks.specialCharCheck,
  ].filter(Boolean).length;
}

/**
 * Validação de uma etapa do wizard (#586): avançar só com a etapa
 * válida, erro ao lado do campo. As regras são as mesmas do envio
 * (shared/lib/validation) — aqui é só o recorte por etapa.
 */
export function validateSignupStep(
  step: SignupStep,
  data: SignupForm,
  password: Password,
  usernameTaken: boolean,
): UserError {
  const validation: UserError = {};
  if (step === 1) {
    const fullNameError = validateFullName(data.fullName);
    if (fullNameError) validation.fullName = fullNameError;
    const birthDateError = validateBirthDate(data.birthDate);
    if (birthDateError) validation.birthDate = birthDateError;
    if (data.gender === 'OTHER' && data.genderDescription.trim().length > 60) {
      validation.genderDescription =
        'A descrição deve ter no máximo 60 caracteres.';
    }
  }
  // Etapa 2 (avatar) não tem campo obrigatório: a bolinha padrão
  // vale para quem não escolhe avatar nenhum.
  if (step === 3) {
    const emailError = validateEmail(data.email);
    if (emailError) validation.email = emailError;
    const usernameError = validateUsername(data.username);
    if (usernameError) {
      validation.username = usernameError;
    } else if (usernameTaken) {
      validation.username = 'Este nome de usuário já está em uso.';
    }
  }
  if (step === 4) {
    const passwordError = validatePassword(password.password);
    if (passwordError) validation.password = passwordError;
    const confirmError = validatePasswordConfirmation(
      password.password,
      password.confirmPassword,
    );
    if (confirmError) validation.confirmPassword = confirmError;
  }
  return validation;
}

export type PasswordChecks = {
  capsLetterCheck: boolean;
  numberCheck: boolean;
  pwdLengthCheck: boolean;
  specialCharCheck: boolean;
  isValidPassword: boolean;
};

/**
 * Requisitos da senha avaliados a cada tecla (maiúscula, número,
 * tamanho e caractere especial — qualquer caractere que não seja
 * letra, número ou espaço, #587).
 */
export function passwordChecks(value: string): PasswordChecks {
  const capsLetterCheck = /[A-Z]/.test(value);
  const numberCheck = /[0-9]/.test(value);
  const pwdLengthCheck = value.length >= 8;
  const specialCharCheck = /[^\p{L}\p{N}\s]/u.test(value);
  return {
    capsLetterCheck,
    numberCheck,
    pwdLengthCheck,
    specialCharCheck,
    isValidPassword:
      capsLetterCheck &&
      numberCheck &&
      pwdLengthCheck &&
      specialCharCheck &&
      /[a-z]/.test(value) &&
      !/\s/.test(value) &&
      value.length <= 32,
  };
}

/** Validação client-side espelhando o back-end, antes de enviar. */
export function validateSignup(
  data: SignupForm,
  password: Password,
): UserError {
  const validation: UserError = {};
  const emailError = validateEmail(data.email);
  if (emailError) validation.email = emailError;
  const fullNameError = validateFullName(data.fullName);
  if (fullNameError) validation.fullName = fullNameError;
  const usernameError = validateUsername(data.username);
  if (usernameError) validation.username = usernameError;
  const passwordError = validatePassword(password.password);
  if (passwordError) validation.password = passwordError;
  const confirmError = validatePasswordConfirmation(
    password.password,
    password.confirmPassword,
  );
  if (confirmError) validation.confirmPassword = confirmError;
  const birthDateError = validateBirthDate(data.birthDate);
  if (birthDateError) validation.birthDate = birthDateError;
  if (data.gender === 'OTHER' && data.genderDescription.trim().length > 60) {
    validation.genderDescription =
      'A descrição deve ter no máximo 60 caracteres.';
  }
  return validation;
}

/** Erros de campo da API de cadastro, mapeados para o formulário. */
export function mapSignupFieldErrors(error: unknown): UserError {
  const errorValues: UserError = {};
  getApiFieldErrors(error).forEach((item) => {
    if (item.fieldName === 'email') {
      errorValues.email = item.message;
    } else if (item.fieldName === 'fullName') {
      errorValues.fullName = item.message;
    } else if (item.fieldName === 'username') {
      errorValues.username = item.message;
    } else if (item.fieldName === 'birthDate') {
      errorValues.birthDate = item.message;
    } else if (item.fieldName === 'gender') {
      errorValues.gender = item.message;
    } else if (item.fieldName === 'genderDescription') {
      errorValues.genderDescription = item.message;
    } else if (
      item.fieldName === 'password.password' ||
      item.fieldName === 'password'
    ) {
      errorValues.password = item.message;
    } else if (item.fieldName === 'password.confirmPassword') {
      errorValues.confirmPassword = item.message;
    }
  });
  return errorValues;
}
