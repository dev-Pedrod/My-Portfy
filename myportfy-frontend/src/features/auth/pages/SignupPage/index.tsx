import { useEffect, useState } from 'react';

import { AuthLayout } from '../../components/AuthLayout';
import { Signup } from '../../components/SignupComponent';
import type { SignupStep } from '../../components/SignupComponent/signup-form';
import avatarsIllustration from '../../../../assets/images/avatars.svg';
import avatarsIllustrationDark from '../../../../assets/images/avatars-dark.svg';
import emailIllustration from '../../../../assets/images/email.svg';
import emailIllustrationDark from '../../../../assets/images/email-dark.svg';
import passwordIllustration from '../../../../assets/images/password.svg';
import passwordIllustrationDark from '../../../../assets/images/password-dark.svg';
import personalDataIllustration from '../../../../assets/images/personal-data.svg';
import personalDataIllustrationDark from '../../../../assets/images/personal-data-dark.svg';
import { useThemedArt } from '../../../../shared/ui/ThemedArt';
import * as Styled from './styles';

/**
 * Coluna de boas-vindas por etapa: só o título grande e a
 * ilustração, sem frase descritiva. Cada etapa tem a sua arte
 * unDraw, com a variante dark correspondente.
 */
const WELCOME_BY_STEP: Record<SignupStep, { alt: string; title: string }> = {
  1: {
    alt: 'Ilustração de dados pessoais',
    title: 'Conte quem você é',
  },
  2: {
    alt: 'Ilustração de escolha de avatar',
    title: 'Escolha seu avatar',
  },
  3: {
    alt: 'Ilustração de e-mail e contato',
    title: 'Sua conta, seu endereço',
  },
  4: {
    alt: 'Ilustração de senha e segurança',
    title: 'Proteja sua conta',
  },
};

export const SignupPage = () => {
  const [step, setStep] = useState<SignupStep>(1);
  const personalDataArt = useThemedArt(
    personalDataIllustration,
    personalDataIllustrationDark,
  );
  const avatarsArt = useThemedArt(avatarsIllustration, avatarsIllustrationDark);
  const emailArt = useThemedArt(emailIllustration, emailIllustrationDark);
  const passwordArt = useThemedArt(
    passwordIllustration,
    passwordIllustrationDark,
  );

  useEffect(() => {
    document.title = 'Signup | MyPortfy';
    window.scrollTo(0, 0);
  }, []);

  const welcome = WELCOME_BY_STEP[step];
  const illustration =
    step === 1
      ? personalDataArt
      : step === 2
        ? avatarsArt
        : step === 3
          ? emailArt
          : passwordArt;

  return (
    <>
      <Styled.Blobs aria-hidden="true">
        <span className="blob-a" />
        <span className="blob-b" />
        <span className="blob-c" />
      </Styled.Blobs>
      <AuthLayout
        illustration={illustration}
        illustrationAlt={welcome.alt}
        welcomeTitle={welcome.title}
        activeDot={step - 1}
        dotCount={4}
      >
        <Signup onStepChange={setStep} />
      </AuthLayout>
    </>
  );
};
