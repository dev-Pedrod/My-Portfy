import { useEffect, useRef, useState, type FormEvent } from 'react';

import { useForgotPassword } from '../../hooks/useAuthMutations';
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
} from '../../../../shared/api/api-error';
import { Link } from 'react-router-dom';
import { TextComponent } from '../../../../shared/ui/TextComponent';
import * as Styled from './styles';

export const Forgot = () => {
  const forgotPasswordMutation = useForgotPassword();
  const defaultH1 = 'Digite seu email para recuperar sua conta';
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [h1, setH1] = useState(defaultH1);
  const [btnDisabled, setBtnDisabled] = useState(false);
  const [showMessage, setShowMessage] = useState(false);
  const [seconds, setSeconds] = useState(45);
  const [btnPlaceHolder, setBtnPlaceHolder] = useState('Enviar');
  const [showTimer, setShowTimer] = useState(false);
  // Desafio anti-robô obrigatório (#880): a rota dispara e-mail,
  // então o envio só sai com o token do widget. Quem decide se ele
  // é exigido é o servidor (#905): sem exigência, sem widget e sem
  // trava; com exigência e sem site key, erro de configuração; com
  // a consulta ao servidor falhando, erro de carregamento e envio
  // travado (#961).
  const captchaChallenge = useCaptchaChallenge();
  const captchaBlocked =
    captchaChallenge === 'misconfigured' || captchaChallenge === 'unavailable';
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const turnstileRef = useRef<TurnstileHandle>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBtnDisabled(true);
    setError(null);
    setH1('Enviando email...');
    try {
      await forgotPasswordMutation.mutateAsync({
        email: email.trim(),
        turnstileToken: captchaToken ?? undefined,
      });
      setH1('Verifique seu email');
      setShowTimer(true);
    } catch (forgotError) {
      const code = getApiErrorCode(forgotError);
      if (code === 'CAPTCHA_REQUIRED' || code === 'CAPTCHA_INVALID') {
        // Token recusado/expirado: reseta o widget para gerar
        // outro e mostra o erro aqui, sem toast genérico.
        turnstileRef.current?.reset();
        setError(
          getApiErrorMessage(
            forgotError,
            code === 'CAPTCHA_REQUIRED'
              ? 'Confirme que você não é um robô para continuar.'
              : 'A confirmação anti-robô falhou. Tente novamente.',
          ),
        );
      } else {
        setError(
          getApiErrorMessage(
            forgotError,
            'Ops! Houve um problema ao enviar o e-mail.',
          ),
        );
      }
      setBtnDisabled(false);
      setH1(defaultH1);
    }
  };

  useEffect(() => {
    if (!showTimer) {
      return;
    }
    const timer = setTimeout(() => {
      if (seconds > 0) {
        setSeconds(seconds - 1);
        if (seconds <= 40) {
          setShowMessage(true);
        }
      } else {
        setShowTimer(false);
        setBtnDisabled(false);
        setSeconds(45);
        setShowMessage(false);
        setH1('Você pode solicitar outro e-mail!');
        setBtnPlaceHolder('Solicitar outro');
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [showTimer, seconds]);

  return (
    <Styled.ForgotContainer>
      <Styled.FormWrap>
        <Styled.FormContent>
          <Styled.Form onSubmit={handleSubmit}>
            <Styled.FormH1>{h1}</Styled.FormH1>
            <Styled.FormSubtitle>
              Enviaremos um link para você criar uma nova senha.
            </Styled.FormSubtitle>
            <Styled.DivInput $hasError={error != null}>
              <Styled.EmailIcon aria-hidden="true" />
              <Styled.FormInput
                id="email"
                type="email"
                required
                autoComplete="email"
                placeholder="E-mail"
                name="email"
                value={email}
                aria-label="E-mail"
                aria-invalid={error != null || undefined}
                onChange={(event) => setEmail(event.target.value)}
              />
            </Styled.DivInput>

            {captchaChallenge === 'enabled' && (
              <Turnstile ref={turnstileRef} onTokenChange={setCaptchaToken} />
            )}
            {captchaChallenge === 'misconfigured' && <TurnstileConfigError />}
            {captchaChallenge === 'unavailable' && <TurnstileConfigLoadError />}

            <Styled.ErrorMessage role={error ? 'alert' : undefined}>
              {error}
            </Styled.ErrorMessage>

            <Styled.FormButton
              type="submit"
              disabled={
                btnDisabled ||
                captchaBlocked ||
                (captchaChallenge === 'enabled' && !captchaToken)
              }
            >
              {btnPlaceHolder}
            </Styled.FormButton>

            <Styled.SwitchText>
              Lembrou a senha? <Link to="/signin">Voltar para entrar</Link>
            </Styled.SwitchText>

            {showMessage && (
              <>
                <TextComponent>Não recebeu o e-mail?</TextComponent>
                <Styled.TextTimer>
                  {seconds !== 0
                    ? `Solicite outro em: ${seconds} segundos`
                    : 'Você já pode solicitar outro email!'}
                </Styled.TextTimer>
              </>
            )}
          </Styled.Form>
        </Styled.FormContent>
      </Styled.FormWrap>
    </Styled.ForgotContainer>
  );
};
