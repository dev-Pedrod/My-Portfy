import { useEffect } from "react";

import email from "../../../../assets/images/email.svg";
import { AuthLayout } from "../../components/AuthLayout";
import { Forgot } from "../../components/Forgot";

export const ForgotPage = () => {
  useEffect(() => {
    document.title = "Forgot | MyPortfy";
    window.scrollTo(0, 0);
  }, []);

  return (
    <AuthLayout
      illustration={email}
      illustrationAlt="Ilustração de recuperação de conta por e-mail"
      welcomeTitle="Esqueceu a senha?"
      welcomeText="Sem problema — a gente te ajuda a voltar."
    >
      <Forgot />
    </AuthLayout>
  );
};
