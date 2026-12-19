import {
  useContext,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { FaEye, FaEyeSlash } from "react-icons/fa";

import { useAuth } from "../../hooks/useAuth";
import { useToast } from "../../../../shared/ui/toast";
import { useSignup } from "../../hooks/useAuthMutations";
import type { Gender, Password, User, UserError } from "../../../../shared/types/user";
import { getApiErrorMessage, getApiFieldErrors } from "../../../../shared/api/api-error";
import {
  todayISODate,
  validateBirthDate,
  validateEmail,
  validateFullName,
  validatePassword,
  validatePasswordConfirmation,
  validateUsername,
} from "../../../../shared/lib/validation";
import { AuthTabs } from "../AuthLayout";
import { PWDRequisite } from "../PWDRequisite";
import * as Styled from "./styles";

type SignupForm = {
  email: string;
  fullName: string;
  username: string;
  birthDate: string;
  gender: Gender | "";
};

export const Signup = () => {
  const { login } = useAuth();
  const signup = useSignup();
  const { showToast } = useToast();
  const [data, setData] = useState<SignupForm>({
    email: "",
    fullName: "",
    username: "",
    birthDate: "",
    gender: "",
  });
  const [errors, setErrors] = useState<UserError>({});
  const [password, setPassword] = useState<Password>({
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [pwdRequisite, setPWDRequisite] = useState(false);
  const [checks, setChecks] = useState({
    capsLetterCheck: false,
    numberCheck: false,
    pwdLengthCheck: false,
    isValidPassword: false,
  });

  const updatePasswordChecks = (value: string) => {
    const capsLetterCheck = /[A-Z]/.test(value);
    const numberCheck = /[0-9]/.test(value);
    const pwdLengthCheck = value.length >= 8;
    setChecks({
      capsLetterCheck,
      numberCheck,
      pwdLengthCheck,
      isValidPassword:
        capsLetterCheck &&
        numberCheck &&
        pwdLengthCheck &&
        /[a-z]/.test(value) &&
        !/\s/.test(value) &&
        value.length <= 32,
    });
  };

  function onChange(
    event: ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) {
    const { name, value } = event.target;
    if (name === "password" || name === "confirmPassword") {
      setPassword((current) => ({ ...current, [name]: value }));
      if (name === "password") {
        updatePasswordChecks(value);
      }
    } else {
      setData((current) => ({ ...current, [name]: value }));
    }
    setErrors((current) => ({ ...current, [name]: null }));
  }

  /** Validação client-side espelhando o back-end, antes de enviar. */
  function validate(): UserError {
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
    return validation;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const validation = validate();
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
            `Olá ${data.username.trim()}! Enviamos um e-mail de confirmação para você 😉`,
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
          emailConfirmationSent ? "/feed" : "/profile",
        );
      }
    } catch (signupError) {
      const errorValues: UserError = {};
      getApiFieldErrors(signupError).forEach((item) => {
        if (item.fieldName === "email") {
          errorValues.email = item.message;
        } else if (item.fieldName === "fullName") {
          errorValues.fullName = item.message;
        } else if (item.fieldName === "username") {
          errorValues.username = item.message;
        } else if (item.fieldName === "birthDate") {
          errorValues.birthDate = item.message;
        } else if (item.fieldName === "gender") {
          errorValues.gender = item.message;
        } else if (
          item.fieldName === "password.password" ||
          item.fieldName === "password"
        ) {
          errorValues.password = item.message;
        } else if (item.fieldName === "password.confirmPassword") {
          errorValues.confirmPassword = item.message;
        }
      });
      if (Object.keys(errorValues).length === 0) {
        showToast(
          getApiErrorMessage(
            signupError,
            "Ops! Houve um problema ao criar sua conta 😬",
          ),
          false,
        );
      }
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
            <Styled.FormLabel htmlFor="email">E-mail*</Styled.FormLabel>
            <Styled.DivInput $hasError={errors.email != null}>
              <Styled.EmailIcon aria-hidden="true" />
              <Styled.FormInput
                id="email"
                type="email"
                required
                name="email"
                autoComplete="email"
                placeholder="E-mail"
                value={data.email}
                aria-invalid={errors.email != null || undefined}
                aria-describedby={errors.email ? "email-error" : undefined}
                onChange={onChange}
              />
            </Styled.DivInput>
            <Styled.ErrorMessage id="email-error" role={errors.email ? "alert" : undefined}>{errors.email}</Styled.ErrorMessage>

            <Styled.FormLabel htmlFor="fullName">Nome*</Styled.FormLabel>
            <Styled.DivInput $hasError={errors.fullName != null}>
              <Styled.Personicon aria-hidden="true" />
              <Styled.FormInput
                id="fullName"
                type="text"
                minLength={2}
                maxLength={55}
                required
                name="fullName"
                autoComplete="name"
                placeholder="Nome Completo"
                value={data.fullName}
                aria-invalid={errors.fullName != null || undefined}
                aria-describedby={errors.fullName ? "fullName-error" : undefined}
                onChange={onChange}
              />
            </Styled.DivInput>
            <Styled.ErrorMessage id="fullName-error" role={errors.fullName ? "alert" : undefined}>{errors.fullName}</Styled.ErrorMessage>

            <Styled.FormLabel htmlFor="username">Nome de usuário*</Styled.FormLabel>
            <Styled.DivInput $hasError={errors.username != null}>
              <Styled.UsernameIcon aria-hidden="true" />
              <Styled.FormInput
                id="username"
                type="text"
                required
                minLength={2}
                maxLength={16}
                name="username"
                autoComplete="username"
                placeholder="Nome de usuário"
                value={data.username}
                aria-invalid={errors.username != null || undefined}
                aria-describedby={errors.username ? "username-error" : undefined}
                onChange={onChange}
              />
            </Styled.DivInput>
            <Styled.ErrorMessage id="username-error" role={errors.username ? "alert" : undefined}>{errors.username}</Styled.ErrorMessage>

            <Styled.FormLabel htmlFor="password">Senha*</Styled.FormLabel>
            <Styled.DivInput
              $hasError={errors.password != null}
              $borderColor={
                checks.isValidPassword
                  ? "#0E7A4F"
                  : password.password !== ""
                    ? "#DC143C"
                    : undefined
              }
            >
              <Styled.PasswordIcon aria-hidden="true" />
              <Styled.FormInput
                id="password"
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                maxLength={32}
                name="password"
                autoComplete="new-password"
                placeholder="Senha"
                value={password.password}
                aria-invalid={errors.password != null || undefined}
                aria-describedby={errors.password ? "password-error" : undefined}
                onChange={onChange}
                onBlur={() => setPWDRequisite(false)}
                onFocus={() => setPWDRequisite(true)}
              />
              <Styled.TogglePassword
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                aria-pressed={showPassword}
              >
                {showPassword ? <FaEyeSlash aria-hidden="true" /> : <FaEye aria-hidden="true" />}
              </Styled.TogglePassword>
            </Styled.DivInput>
            <Styled.ErrorMessage id="password-error" role={errors.password ? "alert" : undefined}>{errors.password}</Styled.ErrorMessage>

            <Styled.PWDRequisiteDiv>
              {pwdRequisite && (
                <PWDRequisite
                  capsLetterFlag={checks.capsLetterCheck}
                  numberFlag={checks.numberCheck}
                  lengthFlag={checks.pwdLengthCheck}
                />
              )}
            </Styled.PWDRequisiteDiv>

            <Styled.FormLabel htmlFor="confirmPassword">
              Confirme a senha*
            </Styled.FormLabel>
            <Styled.DivInput
              $hasError={errors.confirmPassword != null}
              $borderColor={
                password.confirmPassword !== "" &&
                password.password === password.confirmPassword
                  ? "#0E7A4F"
                  : password.confirmPassword !== ""
                    ? "#DC143C"
                    : undefined
              }
            >
              <Styled.PasswordIcon aria-hidden="true" />
              <Styled.FormInput
                id="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                required
                minLength={8}
                maxLength={32}
                name="confirmPassword"
                autoComplete="new-password"
                placeholder="Confirme a senha"
                value={password.confirmPassword}
                aria-invalid={errors.confirmPassword != null || undefined}
                aria-describedby={errors.confirmPassword ? "confirmPassword-error" : undefined}
                onChange={onChange}
              />
              <Styled.TogglePassword
                type="button"
                onClick={() => setShowConfirmPassword((value) => !value)}
                aria-label={
                  showConfirmPassword
                    ? "Ocultar confirmação de senha"
                    : "Mostrar confirmação de senha"
                }
                aria-pressed={showConfirmPassword}
              >
                {showConfirmPassword ? <FaEyeSlash aria-hidden="true" /> : <FaEye aria-hidden="true" />}
              </Styled.TogglePassword>
            </Styled.DivInput>
            <Styled.ErrorMessage id="confirmPassword-error" role={errors.confirmPassword ? "alert" : undefined}>{errors.confirmPassword}</Styled.ErrorMessage>

            <Styled.FormLabel htmlFor="birthDate">
              Data de nascimento
            </Styled.FormLabel>
            <Styled.DivInput $hasError={errors.birthDate != null}>
              <Styled.CalendarIcon aria-hidden="true" />
              <Styled.FormInput
                id="birthDate"
                type="date"
                name="birthDate"
                autoComplete="bday"
                max={todayISODate()}
                value={data.birthDate}
                aria-invalid={errors.birthDate != null || undefined}
                aria-describedby={errors.birthDate ? "birthDate-error" : undefined}
                onChange={onChange}
              />
            </Styled.DivInput>
            <Styled.ErrorMessage id="birthDate-error" role={errors.birthDate ? "alert" : undefined}>{errors.birthDate}</Styled.ErrorMessage>

            <Styled.FormLabel htmlFor="gender">Gênero</Styled.FormLabel>
            <Styled.DivInput $hasError={errors.gender != null}>
              <Styled.GenderIcon aria-hidden="true" />
              <Styled.FormSelect
                id="gender"
                name="gender"
                value={data.gender}
                aria-invalid={errors.gender != null || undefined}
                onChange={onChange}
              >
                <Styled.FormOption value="" disabled>
                  Escolha uma opção
                </Styled.FormOption>
                <Styled.FormOption value="MALE">Masculino</Styled.FormOption>
                <Styled.FormOption value="FEMALE">Feminino</Styled.FormOption>
                <Styled.FormOption value="OTHER">Outro</Styled.FormOption>
              </Styled.FormSelect>
            </Styled.DivInput>
            <Styled.ErrorMessage>{errors.gender}</Styled.ErrorMessage>

            <Styled.FormButton
              type="submit"
              disabled={submitting}
              aria-busy={submitting || undefined}
            >
              {submitting ? "Cadastrando..." : "Cadastrar"}
            </Styled.FormButton>
            <Styled.SwitchText>
              Já tem conta? <Styled.Link to="/signin">Entrar</Styled.Link>
            </Styled.SwitchText>
      </Styled.Form>
    </Styled.SignupContainer>
  );
};
