import { useEffect } from "react";

import { AuthLayout } from "../../components/AuthLayout";
import { Signup } from "../../components/SignupComponent";
import portfolio from "../../../../assets/images/portfolio.svg";

export const SignupPage = () => {
  useEffect(() => {
    document.title = "Signup | MyPortfy";
    window.scrollTo(0, 0);
  }, []);

  return (
    <AuthLayout
      illustration={portfolio}
      illustrationAlt="Ilustração de criação de portfólio"
      welcomeTitle="Mostre seu trabalho para o mundo"
      welcomeText="Crie sua conta e monte seu portfólio em minutos."
    >
      <Signup />
    </AuthLayout>
  );
};
