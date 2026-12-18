import { useContext, useState, type FormEvent } from "react";
import { useLocation } from "react-router-dom";

import { AuthContext } from "../../contexts/auth";
import { getApiStatus } from "../../utils/api-error";
import { Heading } from "../Heading";
import { TextComponent } from "../TextComponent";
import * as Styled from "./styles";

type LoginLocationState = {
  from?: string;
  message?: string;
};

export const Login = () => {
  const { login } = useContext(AuthContext);
  const location = useLocation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!username.trim() || !password) {
      setError("Informe seu nome de usuário e sua senha.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const state = location.state as LoginLocationState | null;
      await login(username.trim(), password, state?.from ?? "/feed");
    } catch (loginError) {
      setError(
        getApiStatus(loginError) === 401
          ? "Usuário e/ou senha inválido."
          : "Ops! Houve um problema ao fazer login 😬",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Styled.LoginContainer>
      <Styled.FormWrap>
        <Styled.FormContent>
          <Styled.Form onSubmit={handleSubmit} noValidate>
            <Heading size="small">Faça login em sua conta</Heading>

            <Styled.FormLabel htmlFor="username">Nome de usuário</Styled.FormLabel>
            <Styled.DivInput $hasError={error !== null}>
              <Styled.UsernameIcon aria-hidden="true" />
              <Styled.FormInput
                id="username"
                name="username"
                type="text"
                required
                autoComplete="username"
                placeholder="Nome de usuário"
                value={username}
                aria-invalid={error !== null || undefined}
                onChange={(event) => {
                  setUsername(event.target.value);
                  setError(null);
                }}
              />
            </Styled.DivInput>

            <Styled.FormLabel htmlFor="password">Senha</Styled.FormLabel>
            <Styled.DivInput $hasError={error !== null}>
              <Styled.PasswordIcon aria-hidden="true" />
              <Styled.FormInput
                id="password"
                name="password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="Senha"
                value={password}
                aria-invalid={error !== null || undefined}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setError(null);
                }}
              />
            </Styled.DivInput>

            <Styled.ErrorMessage role={error ? "alert" : undefined}>
              {error}
            </Styled.ErrorMessage>
            <Styled.FormButton
              type="submit"
              disabled={submitting}
              aria-busy={submitting || undefined}
            >
              {submitting ? "Entrando..." : "Entrar"}
            </Styled.FormButton>
            <Styled.DivLinks>
              <Styled.Link to="/signup">
                <TextComponent>Crie uma conta</TextComponent>
              </Styled.Link>
              <Styled.Link to="/forgot">
                <TextComponent>Esqueci a senha</TextComponent>
              </Styled.Link>
            </Styled.DivLinks>
          </Styled.Form>
        </Styled.FormContent>
      </Styled.FormWrap>
    </Styled.LoginContainer>
  );
};
