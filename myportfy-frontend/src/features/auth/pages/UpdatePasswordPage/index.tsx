import { useEffect } from "react";

import password from "../../../../assets/images/password.svg";
import { AuthLayout } from "../../components/AuthLayout";
import { UpdatePassword } from "../../components/UpdatePassword";

export const UpdatePasswordPage = () => {
  useEffect(() => {
    document.title = "Password | MyPortfy";
    window.scrollTo(0, 0);
  }, []);

  return (
    <AuthLayout
      illustration={password}
      illustrationAlt="Ilustração de criação de nova senha"
      welcomeTitle="Quase lá!"
      welcomeText="Escolha uma senha forte para proteger sua conta."
    >
      <UpdatePassword />
    </AuthLayout>
  );
};
