import { useEffect } from 'react';

import email from '../../../../assets/images/email.svg';
import emailDark from '../../../../assets/images/email-dark.svg';
import { useThemedArt } from '../../../../shared/ui/ThemedArt';
import { AuthLayout } from '../../components/AuthLayout';
import { Reactivate } from '../../components/Reactivate';

export const ReactivatePage = () => {
  const illustration = useThemedArt(email, emailDark);
  useEffect(() => {
    document.title = 'Reativar conta | MyPortfy';
    window.scrollTo(0, 0);
  }, []);

  return (
    <AuthLayout
      illustration={illustration}
      illustrationAlt="Ilustração de reativação de conta por e-mail"
      welcomeTitle="Quer sua conta de volta?"
      welcomeText="Se faz menos de 30 dias que você excluiu, dá para voltar."
    >
      <Reactivate />
    </AuthLayout>
  );
};
