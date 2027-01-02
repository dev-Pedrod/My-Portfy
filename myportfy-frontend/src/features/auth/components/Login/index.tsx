import { useRef, useState, type FormEvent } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';

import { useAuth } from '../../hooks/useAuth';
import { SocialLoginButtons } from '../SocialLoginButtons';
import {
  Turnstile,
  TurnstileConfigError,
  TurnstileConfigLoadError,
  useCaptchaChallenge,
  type TurnstileHandle,
} from '../Turnstile';
import {
  getApiErrorCode,
  getApiErrorMessage,
  getApiStatus,
} from '../../../../shared/api/api-error';
import { FaEye, FaEyeSlash } from 'react-icons/fa';

import { AuthTabs } from '../AuthLayout';
import { PulseWrap } from '../SignupComponent/wizard-styles';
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
  const externalMessage =
    EXTERNAL_MESSAGES[searchParams.get('external') ?? ''] ?? null;
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // Desafio anti-robô progressivo (#880): o formulário nasce sem
  // widget; ele aparece quando o servidor responde CAPTCHA_REQUIRED
  // e fica até o login passar, com o token acompanhando as tentativas.
  // Se o servidor exige mas a página não tem a site key (#905), o
  // lugar do widget mostra o erro de configuração; se a consulta
  // ao servidor falhou, mostra o erro de carregamento (#961).
  const captchaChallenge = useCaptchaChallenge();
  const captchaBlocked =
    captchaChallenge === 'misconfigured' || captchaChallenge === 'unavailable';
  const [captchaRequired, setCaptchaRequired] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const turnstileRef = useRef<TurnstileHandle>(null);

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
      await login(
        username.trim(),
        password,
        state?.from ?? '/feed',
        captchaRequired ? (captchaToken ?? undefined) : undefined,
      );
    } catch (loginError) {
      const code = getApiErrorCode(loginError);
      if (code === 'CAPTCHA_REQUIRED') {
        // O widget nasce agora, com a explicação acima dele; o
        // erro some porque a frase fixa já diz o que fazer.
        setCaptchaRequired(true);
        setError(null);
      } else if (code === 'CAPTCHA_INVALID') {
        // Token recusado/expirado: widget reseta para gerar outro.
        setCaptchaRequired(true);
        turnstileRef.current?.reset();
        setError(
          getApiErrorMessage(
            loginError,
            'A confirmação anti-robô falhou. Tente novamente.',
          ),
        );
      } else {
        // Tentativa que passou pelo desafio consome o token (uso
        // único): a próxima precisa de um novo do widget.
        if (captchaRequired) {
          turnstileRef.current?.reset();
        }
        // Mostra a mensagem vinda da API (ex.: 401 "Usuário ou senha
        // incorretos."); sem mensagem no corpo, usa o fallback.
        const fallback =
          getApiStatus(loginError) === 401
            ? 'Usuário ou senha incorretos.'
            : 'Ops! Houve um problema ao fazer login';
        setError(getApiErrorMessage(loginError, fallback));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Styled.LoginContainer>
      <AuthTabs active="signin" />
      <Styled.Form onSubmit={handleSubmit} noValidate $error={error !== null}>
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
        <SocialLoginButtons
          dividerText="ou com seu usuário e senha"
          dividerPosition="after"
        />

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
          <Styled.Link to="/reativar-conta">Reativar conta</Styled.Link>
          <Styled.Link to="/forgot">Esqueci a senha</Styled.Link>
        </Styled.ForgotRow>

        {captchaRequired && captchaChallenge === 'misconfigured' && (
          <TurnstileConfigError />
        )}
        {captchaRequired && captchaChallenge === 'unavailable' && (
          <TurnstileConfigLoadError />
        )}
        {captchaRequired && !captchaBlocked && (
          <>
            <Styled.CaptchaHint>
              Confirme que você não é um robô para continuar.
            </Styled.CaptchaHint>
            <Turnstile ref={turnstileRef} onTokenChange={setCaptchaToken} />
          </>
        )}

        {error && (
          <Styled.ErrorMessage role="alert">{error}</Styled.ErrorMessage>
        )}
        <PulseWrap $pulse={!submitting && !!username.trim() && !!password}>
          <Styled.FormButton
            type="submit"
            disabled={
              submitting ||
              (captchaRequired && captchaBlocked) ||
              (captchaRequired &&
                captchaChallenge === 'enabled' &&
                !captchaToken)
            }
            aria-busy={submitting || undefined}
          >
            {submitting ? (
              'Entrando...'
            ) : (
              <>
                Entrar <Styled.ArrowIcon aria-hidden="true" />
              </>
            )}
          </Styled.FormButton>
        </PulseWrap>
        <Styled.SwitchText>
          Novo por aqui? <Styled.Link to="/signup">Criar conta</Styled.Link>
        </Styled.SwitchText>
      </Styled.Form>
    </Styled.LoginContainer>
  );
};
