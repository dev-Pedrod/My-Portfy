import { useEffect } from 'react';

import password from '../../../../assets/images/password.svg';
import passwordDark from '../../../../assets/images/password-dark.svg';
import { useThemedArt } from '../../../../shared/ui/ThemedArt';
import { AuthLayout } from '../../components/AuthLayout';
import { UpdatePassword } from '../../components/UpdatePassword';

export const UpdatePasswordPage = () => {
  const illustration = useThemedArt(password, passwordDark);
  useEffect(() => {
    document.title = 'Password | MyPortfy';
    window.scrollTo(0, 0);
  }, []);

  return (
    <AuthLayout
      illustration={illustration}
      illustrationAlt="Ilustração de criação de nova senha"
      welcomeTitle="Quase lá!"
      welcomeText="Escolha uma senha forte para proteger sua conta."
    >
      <UpdatePassword />
    </AuthLayout>
  );
};
