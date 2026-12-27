import { useEffect, useState } from 'react';

import { AuthLayout } from '../../components/AuthLayout';
import { Signup } from '../../components/SignupComponent';
import type { SignupStep } from '../../components/SignupComponent/signup-form';
import emailIllustration from '../../../../assets/images/email.svg';
import emailIllustrationDark from '../../../../assets/images/email-dark.svg';
import passwordIllustration from '../../../../assets/images/password.svg';
import passwordIllustrationDark from '../../../../assets/images/password-dark.svg';
import personalDataIllustration from '../../../../assets/images/personal-data.svg';
import personalDataIllustrationDark from '../../../../assets/images/personal-data-dark.svg';
import { useThemedArt } from '../../../../shared/ui/ThemedArt';
import * as Styled from './styles';

const WELCOME_BY_STEP: Record<
  SignupStep,
  { illustration: string; alt: string; title: string; text: string }
> = {
  1: {
    illustration: personalDataIllustration,
    alt: 'Ilustração de dados pessoais',
    title: 'Conte quem você é',
    text: 'Seu nome, seu jeito — é assim que a comunidade vai te conhecer.',
  },
  2: {
    illustration: emailIllustration,
    alt: 'Ilustração de e-mail e contato',
    title: 'Sua conta, seu endereço',
    text: 'O @ que você escolher vira o endereço do seu portfólio.',
  },
  3: {
    illustration: passwordIllustration,
    alt: 'Ilustração de senha e segurança',
    title: 'Proteja sua conta',
    text: 'Uma senha forte guarda tudo o que você criar por aqui.',
  },
};

export const SignupPage = () => {
  const [step, setStep] = useState<SignupStep>(1);
  const personalDataArt = useThemedArt(
    personalDataIllustration,
    personalDataIllustrationDark,
  );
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
    step === 1 ? personalDataArt : step === 2 ? emailArt : passwordArt;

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
        welcomeText={welcome.text}
        activeDot={step - 1}
      >
        <Signup onStepChange={setStep} />
      </AuthLayout>
    </>
  );
};
