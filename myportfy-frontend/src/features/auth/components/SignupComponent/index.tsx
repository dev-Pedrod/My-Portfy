import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';

import { useAuth } from '../../hooks/useAuth';
import { useUsernameAvailability } from '../../hooks/useUsernameAvailability';
import { useToast } from '../../../../shared/ui/toast';
import { useSignup } from '../../hooks/useAuthMutations';
import type {
  Gender,
  Password,
  User,
  UserError,
} from '../../../../shared/types/user';
// Gender entra só no payload final; o formulário usa GenderOption.
import {
  getApiErrorCode,
  getApiErrorMessage,
} from '../../../../shared/api/api-error';
import { SocialLoginButtons } from '../SocialLoginButtons';
import {
  Turnstile,
  TurnstileConfigError,
  TurnstileConfigLoadError,
  useCaptchaChallenge,
  type TurnstileHandle,
} from '../Turnstile';
import emailArt from '../../../../assets/images/email.svg';
import emailArtDark from '../../../../assets/images/email-dark.svg';
import { useThemedArt } from '../../../../shared/ui/ThemedArt';
import {
  serializeAvatarChoice,
  type AvatarSelection,
} from '../../../../shared/lib/personas';
import { Confetti } from './Confetti';
import { StepAbout } from './StepAbout';
import { StepAccount } from './StepAccount';
import { StepAvatar } from './StepAvatar';
import { StepIndicator } from './StepIndicator';
import { StepPassword } from './StepPassword';
import {
  mapSignupFieldErrors,
  passwordChecks,
  validateSignup,
  validateSignupStep,
  type PasswordChecks,
  type SignupForm,
  type SignupStep,
} from './signup-form';
import * as Styled from './styles';
import * as Wizard from './wizard-styles';

type SignupProps = {
  /** A página usa a etapa para trocar a arte/texto da coluna de boas-vindas. */
  onStepChange?: (step: SignupStep) => void;
};

const FIRST_FIELD_BY_STEP: Record<SignupStep, string> = {
  1: 'fullName',
  2: 'signup-avatar-heading',
  3: 'email',
  4: 'password',
};

/**
 * Cadastro em 4 etapas (#586): Sobre você → Seu avatar → Sua
 * conta → Sua senha, com validação por etapa sem perder o que
 * foi digitado e a mesma chamada de cadastro de sempre no fim.
 * Sem seletor Entrar/Cadastrar no topo (o "Já tem conta?" no
 * rodapé faz esse caminho) e sem descrições: na etapa 1 os
 * sociais abrem o cartão, logo abaixo dos ícones das etapas.
 * A etapa de avatar é opcional: sem avatar escolhido, vale
 * a bolinha padrão.
 */
export const Signup = ({ onStepChange }: SignupProps) => {
  const successIllustration = useThemedArt(emailArt, emailArtDark);
  const { login } = useAuth();
  const signup = useSignup();
  const { showToast } = useToast();
  const [step, setStep] = useState<SignupStep>(1);
  const [data, setData] = useState<SignupForm>({
    email: '',
    fullName: '',
    username: '',
    birthDate: '',
    gender: '',
    genderDescription: '',
  });
  const [birthPartial, setBirthPartial] = useState(false);
  // Escolha da biblioteca na etapa 2: avatar da galeria,
  // avatar montado no montador ou a bolinha padrão (null;
  // pular a etapa mantém o null).
  const [avatar, setAvatar] = useState<AvatarSelection>(null);
  const [errors, setErrors] = useState<UserError>({});
  const [password, setPassword] = useState<Password>({
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  // Desafio anti-robô obrigatório (#880): o widget mora na etapa
  // final (a do envio) e a conta só é criada com o token dele.
  // Quem decide se ele é exigido é o servidor (#905): sem
  // exigência, sem widget e sem trava; com exigência e sem site
  // key, erro de configuração no lugar do widget; com a consulta
  // ao servidor falhando, erro de carregamento e envio travado
  // (#961).
  const captchaChallenge = useCaptchaChallenge();
  const captchaBlocked =
    captchaChallenge === 'misconfigured' || captchaChallenge === 'unavailable';
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaError, setCaptchaError] = useState<string | null>(null);
  const turnstileRef = useRef<TurnstileHandle>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [checks, setChecks] = useState<PasswordChecks>({
    capsLetterCheck: false,
    numberCheck: false,
    pwdLengthCheck: false,
    specialCharCheck: false,
    isValidPassword: false,
  });
  const usernameAvailability = useUsernameAvailability(data.username);
  const proceedRef = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    onStepChange?.(step);
  }, [step, onStepChange]);

  // Ao trocar de etapa, o foco vai para o primeiro campo dela.
  useEffect(() => {
    document.getElementById(FIRST_FIELD_BY_STEP[step])?.focus();
  }, [step]);

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;
    if (name === 'password' || name === 'confirmPassword') {
      setPassword((current) => ({ ...current, [name]: value }));
      if (name === 'password') {
        setChecks(passwordChecks(value));
      }
    } else {
      setData((current) => ({ ...current, [name]: value }));
    }
    setErrors((current) => ({ ...current, [name]: null }));
  }

  const goToStep = (next: SignupStep) => {
    setErrors({});
    setStep(next);
    window.scrollTo(0, 0);
  };

  const handleNext = () => {
    const validation = validateSignupStep(
      step,
      data,
      password,
      usernameAvailability === 'taken',
    );
    if (step === 1 && birthPartial) {
      validation.birthDate =
        'Complete a data de nascimento ou deixe os três campos vazios.';
    }
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      const firstInvalid = Object.keys(validation)[0];
      document.getElementById(firstInvalid)?.focus();
      return;
    }
    goToStep((step + 1) as SignupStep);
  };

  const finishSignup = (emailConfirmationSent: boolean) => {
    const proceed = async () => {
      // Só promete o e-mail se o back confirmar o envio. Se ele não
      // saiu (false ou campo ausente em API antiga), avisa sem
      // prometer e leva direto ao perfil, onde fica o botão
      // "Reenviar e-mail de confirmação".
      if (emailConfirmationSent) {
        // Essa mensagem some rápido demais no padrão; fica 8s na
        // tela, o dobro do padrão do toast (#1054).
        showToast(
          `Olá ${data.username.trim()}! Enviamos um e-mail de confirmação para você`,
          true,
          8000,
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
        emailConfirmationSent ? '/feed' : '/profile',
      );
    };
    proceedRef.current = proceed;
    setSuccess(true);
    window.setTimeout(() => {
      void proceedRef.current?.();
    }, 2600);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const validation = validateSignup(data, password);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      // Volta para a etapa do primeiro erro.
      const firstInvalid = Object.keys(validation)[0];
      const targetStep: SignupStep =
        firstInvalid === 'password' || firstInvalid === 'confirmPassword'
          ? 4
          : firstInvalid === 'email' || firstInvalid === 'username'
            ? 3
            : 1;
      setStep(targetStep);
      window.setTimeout(
        () => document.getElementById(firstInvalid)?.focus(),
        50,
      );
      return;
    }

    setSubmitting(true);

    const avatarChoice = serializeAvatarChoice(avatar);

    const newUser: User = {
      email: data.email.trim(),
      fullName: data.fullName.trim(),
      username: data.username.trim(),
      password,
      // Escolha da etapa de avatar (#1166): sem escolha (pular ou
      // deixar o padrão), o campo nem viaja e a conta nasce com o
      // avatar padrão.
      ...(avatarChoice ? { avatarChoice } : {}),
      ...(data.birthDate ? { birthDate: data.birthDate } : {}),
      ...(data.gender ? { gender: data.gender as unknown as Gender } : {}),
      ...(data.gender === 'OTHER' && data.genderDescription.trim()
        ? { genderDescription: data.genderDescription.trim() }
        : {}),
    };

    setCaptchaError(null);
    try {
      const response = await signup.mutateAsync({
        user: newUser,
        turnstileToken: captchaToken ?? undefined,
      });
      if (response.status === 201) {
        finishSignup(response.data?.emailConfirmationSent === true);
      }
    } catch (signupError) {
      const captchaCode = getApiErrorCode(signupError);
      if (
        captchaCode === 'CAPTCHA_REQUIRED' ||
        captchaCode === 'CAPTCHA_INVALID'
      ) {
        // Erro do desafio é inline na etapa final, nunca toast:
        // reseta o widget para gerar um token novo e mantém o
        // usuário onde ele está.
        turnstileRef.current?.reset();
        setStep(4);
        setCaptchaError(
          getApiErrorMessage(
            signupError,
            captchaCode === 'CAPTCHA_REQUIRED'
              ? 'Confirme que você não é um robô para continuar.'
              : 'A confirmação anti-robô falhou. Tente novamente.',
          ),
        );
        return;
      }
      const errorValues = mapSignupFieldErrors(signupError);
      if (Object.keys(errorValues).length === 0) {
        showToast(
          getApiErrorMessage(
            signupError,
            'Não foi possível criar sua conta. Tente de novo.',
          ),
          false,
        );
      }
      setErrors(errorValues);
      const firstInvalid = Object.keys(errorValues)[0];
      if (firstInvalid === 'email' || firstInvalid === 'username') {
        setStep(3);
      } else if (
        firstInvalid === 'fullName' ||
        firstInvalid === 'birthDate' ||
        firstInvalid === 'gender' ||
        firstInvalid === 'genderDescription'
      ) {
        setStep(1);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <Styled.SignupContainer>
        <Wizard.SuccessBox>
          <Confetti />
          <Wizard.SuccessIllustration
            src={successIllustration}
            alt=""
            aria-hidden="true"
          />
          <h2>Conta criada!</h2>
          <p>
            Bem-vindo, {data.fullName.trim().split(' ')[0]}. Sua conta já está
            pronta para usar.
          </p>
          <Styled.FormButton
            type="button"
            onClick={() => void proceedRef.current?.()}
          >
            Começar agora
          </Styled.FormButton>
        </Wizard.SuccessBox>
      </Styled.SignupContainer>
    );
  }

  const allValid =
    checks.isValidPassword &&
    password.password === password.confirmPassword &&
    Object.keys(validateSignup(data, password)).length === 0;

  return (
    <Styled.SignupContainer>
      <Styled.Form onSubmit={handleSubmit} noValidate>
        <Styled.FormTitle>Crie sua conta grátis</Styled.FormTitle>
        <StepIndicator current={step} />
        {step === 1 && (
          <SocialLoginButtons
            dividerText="ou preencha abaixo"
            dividerPosition="after"
          />
        )}

        {step === 1 && (
          <StepAbout
            data={data}
            errors={errors}
            onChange={onChange}
            onSelectGender={(gender) => {
              setData((current) => ({ ...current, gender }));
              setErrors((current) => ({ ...current, gender: null }));
            }}
            onComposeBirthDate={(isoDate, partial) => {
              setBirthPartial(partial);
              setData((current) => ({ ...current, birthDate: isoDate }));
              setErrors((current) => ({ ...current, birthDate: null }));
            }}
          />
        )}
        {step === 2 && <StepAvatar value={avatar} onSelect={setAvatar} />}
        {step === 3 && (
          <StepAccount
            data={data}
            errors={errors}
            onChange={onChange}
            usernameAvailability={usernameAvailability}
          />
        )}
        {step === 4 && (
          <StepPassword
            data={data}
            password={password}
            errors={errors}
            checks={checks}
            showPassword={showPassword}
            showConfirmPassword={showConfirmPassword}
            onToggleShowPassword={() => setShowPassword((value) => !value)}
            onToggleShowConfirmPassword={() =>
              setShowConfirmPassword((value) => !value)
            }
            onChange={onChange}
          />
        )}

        {step === 4 && (
          <>
            {captchaChallenge === 'enabled' && (
              <Turnstile ref={turnstileRef} onTokenChange={setCaptchaToken} />
            )}
            {captchaChallenge === 'misconfigured' && <TurnstileConfigError />}
            {captchaChallenge === 'unavailable' && <TurnstileConfigLoadError />}
            {captchaError && (
              <Styled.ErrorMessage role="alert">
                {captchaError}
              </Styled.ErrorMessage>
            )}
          </>
        )}

        <Wizard.StepNav>
          {step > 1 && (
            <Wizard.BackButton
              type="button"
              onClick={() => goToStep((step - 1) as SignupStep)}
            >
              Voltar
            </Wizard.BackButton>
          )}
          {step === 2 && (
            <Wizard.SkipButton
              type="button"
              onClick={() => {
                // Pular mantém a bolinha padrão.
                setAvatar(null);
                goToStep(3);
              }}
            >
              Pular
            </Wizard.SkipButton>
          )}
          {step < 4 ? (
            <Styled.FormButton type="button" onClick={handleNext}>
              Continuar
            </Styled.FormButton>
          ) : (
            <Wizard.PulseWrap $pulse={allValid}>
              <Styled.FormButton
                type="submit"
                disabled={
                  submitting ||
                  captchaBlocked ||
                  (captchaChallenge === 'enabled' && !captchaToken)
                }
                aria-busy={submitting || undefined}
              >
                {submitting ? 'Criando...' : 'Criar minha conta'}
              </Styled.FormButton>
            </Wizard.PulseWrap>
          )}
        </Wizard.StepNav>
        <Styled.SwitchText>
          Já tem conta? <Styled.Link to="/signin">Entrar</Styled.Link>
        </Styled.SwitchText>
      </Styled.Form>
    </Styled.SignupContainer>
  );
};
