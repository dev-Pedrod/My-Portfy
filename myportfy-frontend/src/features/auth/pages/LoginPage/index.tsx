import { useEffect } from 'react';

import { AuthLayout } from '../../components/AuthLayout';
import { Blobs } from '../../components/AuthLayout/styles';
import { Login } from '../../components/Login';
import login from '../../../../assets/images/Login.svg';
import loginDark from '../../../../assets/images/Login-dark.svg';
import { useThemedArt } from '../../../../shared/ui/ThemedArt';

export const LoginPage = () => {
  const illustration = useThemedArt(login, loginDark);
  useEffect(() => {
    document.title = 'Login | MyPortfy';
    window.scrollTo(0, 0);
  }, []);

  return (
    <>
      <Blobs aria-hidden="true">
        <span className="blob-a" />
        <span className="blob-b" />
        <span className="blob-c" />
      </Blobs>
      <AuthLayout
        illustration={illustration}
        illustrationAlt="Ilustração de acesso seguro à conta"
        welcomeTitle="Bem-vindo de volta!"
        welcomeText="Seu portfólio está esperando por você."
        dotCount={0}
      >
        <Login />
      </AuthLayout>
    </>
  );
};
