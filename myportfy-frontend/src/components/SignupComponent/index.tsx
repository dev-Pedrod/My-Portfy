import {
  useContext,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";

import { AuthContext } from "../../contexts/auth";
import { useToast } from "../../contexts/toast";
import { createUser } from "../../service/user.service";
import type { Gender, Password, User, UserError } from "../../types/user";
import { getApiFieldErrors } from "../../utils/api-error";
import { Heading } from "../Heading";
import { PWDRequisite } from "../PWDRequisite";
import { TextComponent } from "../TextComponent";
import * as Styled from "./styles";

type SignupForm = {
  email: string;
  fullName: string;
  username: string;
  birthDate: string;
  gender: Gender | "";
};

export const Signup = () => {
  const { login } = useContext(AuthContext);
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
  const [submitting, setSubmitting] = useState(false);
  const [pwdRequisite, setPWDRequisite] = useState(false);
  const [checks, setChecks] = useState({
    capsLetterCheck: false,
    numberCheck: false,
    pwdLengthCheck: false,
    isValidPassword: false,
  });

  const handleOnKeyUp = (event: { currentTarget: HTMLInputElement }) => {
    const { value } = event.currentTarget;
    const capsLetterCheck = /[A-Z]/.test(value);
    const numberCheck = /[0-9]/.test(value);
    const pwdLengthCheck = value.length >= 8;
    setChecks({
      capsLetterCheck,
      numberCheck,
      pwdLengthCheck,
      isValidPassword: capsLetterCheck && numberCheck && pwdLengthCheck,
    });
  };

  function onChange(
    event: ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) {
    const { name, value } = event.target;
    if (name === "password" || name === "confirmPassword") {
      setPassword({ ...password, [name]: value });
    } else {
      setData({ ...data, [name]: value });
    }
    setErrors({ ...errors, [name]: null });
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    window.scrollTo(0, 0);
    setSubmitting(true);

    const newUser: User = {
      email: data.email,
      fullName: data.fullName,
      username: data.username,
      password,
      ...(data.birthDate ? { birthDate: data.birthDate } : {}),
      ...(data.gender ? { gender: data.gender } : {}),
    };

    try {
      const response = await createUser(newUser);
      if (response.status === 201) {
        showToast(
          `Olá ${data.username}! Enviamos um e-mail de confirmação para você 😉`,
          true,
        );
        await login(data.username, password.password);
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
        } else if (item.fieldName === "password.password") {
          errorValues.password = item.message;
        }
      });
      if (Object.keys(errorValues).length === 0) {
        showToast("Ops! Houve um problema ao criar sua conta 😬", false);
      }
      setErrors(errorValues);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Styled.SignupContainer>
      <Heading size="medium">Crie sua conta</Heading>
      <Styled.FormWrap>
        <Styled.FormContent>
          <Styled.Form onSubmit={handleSubmit}>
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
                onChange={onChange}
              />
            </Styled.DivInput>
            <Styled.ErrorMessage>{errors.email}</Styled.ErrorMessage>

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
                onChange={onChange}
              />
            </Styled.DivInput>
            <Styled.ErrorMessage>{errors.fullName}</Styled.ErrorMessage>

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
                onChange={onChange}
              />
            </Styled.DivInput>
            <Styled.ErrorMessage>{errors.username}</Styled.ErrorMessage>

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
                type="password"
                required
                minLength={8}
                maxLength={32}
                name="password"
                autoComplete="new-password"
                placeholder="Senha"
                value={password.password}
                aria-invalid={errors.password != null || undefined}
                onChange={onChange}
                onKeyUp={handleOnKeyUp}
                onBlur={() => setPWDRequisite(false)}
                onFocus={() => setPWDRequisite(true)}
              />
            </Styled.DivInput>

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
              $hasError={errors.password != null}
              $borderColor={
                checks.isValidPassword &&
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
                type="password"
                required
                minLength={8}
                maxLength={32}
                name="confirmPassword"
                autoComplete="new-password"
                placeholder="Confirme a senha"
                value={password.confirmPassword}
                aria-invalid={errors.password != null || undefined}
                onChange={(event) => {
                  onChange(event);
                  setErrors({ ...errors, password: null });
                }}
              />
            </Styled.DivInput>
            <Styled.ErrorMessage>{errors.password}</Styled.ErrorMessage>

            <Styled.FormLabel htmlFor="birthDate">
              Data de nascimento
            </Styled.FormLabel>
            <Styled.DivInput>
              <Styled.CalendarIcon aria-hidden="true" />
              <Styled.FormInput
                id="birthDate"
                type="date"
                name="birthDate"
                autoComplete="bday"
                value={data.birthDate}
                onChange={onChange}
              />
            </Styled.DivInput>

            <Styled.FormLabel htmlFor="gender">Gênero</Styled.FormLabel>
            <Styled.DivInput>
              <Styled.GenderIcon aria-hidden="true" />
              <Styled.FormSelect
                id="gender"
                name="gender"
                value={data.gender}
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

            <Styled.FormButton
              type="submit"
              disabled={submitting}
              aria-busy={submitting || undefined}
            >
              {submitting ? "Cadastrando..." : "Cadastrar"}
            </Styled.FormButton>
            <Styled.DivLinks>
              <Styled.Link to="/signin">
                <TextComponent>Ou faça login</TextComponent>
              </Styled.Link>
            </Styled.DivLinks>
          </Styled.Form>
        </Styled.FormContent>
      </Styled.FormWrap>
    </Styled.SignupContainer>
  );
};
