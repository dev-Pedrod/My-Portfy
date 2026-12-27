import { useEffect } from 'react';

import email from '../../../../assets/images/email.svg';
import emailDark from '../../../../assets/images/email-dark.svg';
import { useThemedArt } from '../../../../shared/ui/ThemedArt';
import { AuthLayout } from '../../components/AuthLayout';
import { Forgot } from '../../components/Forgot';

export const ForgotPage = () => {
  const illustration = useThemedArt(email, emailDark);
  useEffect(() => {
    document.title = 'Forgot | MyPortfy';
    window.scrollTo(0, 0);
  }, []);

  return (
    <AuthLayout
      illustration={illustration}
      illustrationAlt="Ilustração de recuperação de conta por e-mail"
      welcomeTitle="Esqueceu a senha?"
      welcomeText="Sem problema — a gente te ajuda a voltar."
    >
      <Forgot />
    </AuthLayout>
  );
};
