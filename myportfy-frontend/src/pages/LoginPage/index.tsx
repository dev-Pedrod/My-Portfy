import { useEffect } from "react";

import { Footer } from "../../components/Footer";
import { GridTwoColumn } from "../../components/Grids/GridTwoColumn";
import { Login } from "../../components/Login";
import { LogoLink } from "../../components/LogoLink";
import login from "../../assets/images/Login.svg";
import logo from "../../assets/images/logo.svg";
import { LogoDiv } from "./styles";

export const LoginPage = () => {
  useEffect(() => {
    document.title = "Login | MyPortfy";
    window.scrollTo(0, 0);
  }, []);

  return (
    <>
      <LogoDiv>
        <LogoLink srcImg={logo} link="/" text="My Portfy" />
      </LogoDiv>
      <GridTwoColumn
        srcImg={login}
        alt="Entrada"
        imgStart={true}
        component={<Login />}
      />
      <Footer />
    </>
  );
};
