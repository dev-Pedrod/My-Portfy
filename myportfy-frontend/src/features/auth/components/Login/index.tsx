import { useState, type FormEvent } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';

import { useAuth } from '../../hooks/useAuth';
import { externalAuthorizeUrl } from '../../api/external';
import { PROVIDER_LABELS, ProviderIcon } from '../ProviderIcon';
import { useExternalProviders } from '../../hooks/useExternalAuth';
import {
  getApiErrorMessage,
  getApiStatus,
} from '../../../../shared/api/api-error';
import { FaEye, FaEyeSlash } from 'react-icons/fa';

import { AuthTabs } from '../AuthLayout';
import * as Styled from './styles';

type LoginLocationState = {
  from?: string;
  message?: string;
};

/** Mensagens do retorno do login social (redirect do back). */
const EXTERNAL_MESSAGES: Record<string, string> = {
  conflict:
    'Já existe uma conta com o e-mail desse provedor. Entre com sua senha e conecte o provedor em Configurações, em Contas conectadas.',
  error: 'Não foi possível entrar com o provedor. Tente de novo.',
  unavailable: 'Este provedor não está disponível no momento.',
  rate_limited: 'Muitas tentativas em pouco tempo. Aguarde e tente de novo.',
  login_required: 'Entre na sua conta para vincular um provedor.',
};

export const Login = () => {
  const { login } = useAuth();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const providersQuery = useExternalProviders();
  const externalMessage =
    EXTERNAL_MESSAGES[searchParams.get('external') ?? ''] ?? null;
  const providers = providersQuery.data ?? [];
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!username.trim() || !password) {
      setError('Informe seu nome de usuário ou e-mail e sua senha.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const state = location.state as LoginLocationState | null;
      await login(username.trim(), password, state?.from ?? '/feed');
    } catch (loginError) {
      // Mostra a mensagem vinda da API (ex.: 401 "Usuário ou senha
      // incorretos."); sem mensagem no corpo, usa o fallback.
      const fallback =
        getApiStatus(loginError) === 401
          ? 'Usuário ou senha incorretos.'
          : 'Ops! Houve um problema ao fazer login';
      setError(getApiErrorMessage(loginError, fallback));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Styled.LoginContainer>
      <AuthTabs active="signin" />
      <Styled.Form onSubmit={handleSubmit} noValidate>
        <Styled.FormTitle>Que bom te ver de novo</Styled.FormTitle>
        <Styled.FormSubtitle>
          Entre para continuar construindo seu portfólio.
        </Styled.FormSubtitle>
        {(location.state as LoginLocationState | null)?.message && (
          <Styled.Notice role="status">
            {(location.state as LoginLocationState).message}
          </Styled.Notice>
        )}
        {externalMessage && (
          <Styled.Notice role="status">{externalMessage}</Styled.Notice>
        )}

        <Styled.FormLabel htmlFor="username">
          Nome de usuário ou e-mail
        </Styled.FormLabel>
        <Styled.DivInput $hasError={error !== null}>
          <Styled.UsernameIcon aria-hidden="true" />
          <Styled.FormInput
            id="username"
            name="username"
            type="text"
            required
            autoComplete="username"
            placeholder="Nome de usuário ou e-mail"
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
            type={showPassword ? 'text' : 'password'}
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
          <Styled.TogglePassword
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
            aria-pressed={showPassword}
          >
            {showPassword ? <FaEyeSlash /> : <FaEye />}
          </Styled.TogglePassword>
        </Styled.DivInput>
        <Styled.ForgotRow>
          <Styled.Link to="/forgot">Esqueci a senha</Styled.Link>
        </Styled.ForgotRow>

        <Styled.ErrorMessage role={error ? 'alert' : undefined}>
          {error}
        </Styled.ErrorMessage>
        <Styled.FormButton
          type="submit"
          disabled={submitting}
          aria-busy={submitting || undefined}
        >
          {submitting ? 'Entrando...' : 'Entrar'}
        </Styled.FormButton>
        <Styled.SwitchText>
          Novo por aqui? <Styled.Link to="/signup">Criar conta</Styled.Link>
        </Styled.SwitchText>
        {providers.length > 0 && (
          <>
            <Styled.Divider>ou continue com</Styled.Divider>
            <Styled.ProviderList>
              {providers.map(({ provider }) => (
                <Styled.ProviderButton
                  key={provider}
                  href={externalAuthorizeUrl(provider)}
                >
                  <ProviderIcon provider={provider} />
                  Continuar com {PROVIDER_LABELS[provider]}
                </Styled.ProviderButton>
              ))}
            </Styled.ProviderList>
          </>
        )}
      </Styled.Form>
    </Styled.LoginContainer>
  );
};
