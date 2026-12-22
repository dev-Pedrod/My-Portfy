import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

import logo from '../../../../assets/images/logo.svg';
import * as Styled from './styles';

type AuthLayoutProps = {
  illustration: string;
  illustrationAlt: string;
  welcomeTitle: string;
  welcomeText: string;
  children: ReactNode;
};

/**
 * Layout dividido das telas de autenticação (proposta 02):
 * ilustração + boas-vindas à esquerda, card do formulário à direita.
 */
export const AuthLayout = ({
  illustration,
  illustrationAlt,
  welcomeTitle,
  welcomeText,
  children,
}: AuthLayoutProps) => (
  <Styled.Page>
    <Styled.TopBar>
      <Link to="/" aria-label="MyPortfy — início">
        <img src={logo} alt="MyPortfy" />
      </Link>
    </Styled.TopBar>
    <Styled.Split>
      <Styled.Welcome>
        <Styled.WelcomeArt>
          <img src={illustration} alt={illustrationAlt} />
        </Styled.WelcomeArt>
        <h2>{welcomeTitle}</h2>
        <p>{welcomeText}</p>
        <Styled.Dots aria-hidden="true">
          <span className="active" />
          <span />
          <span />
        </Styled.Dots>
      </Styled.Welcome>
      <Styled.Card>{children}</Styled.Card>
    </Styled.Split>
  </Styled.Page>
);

type AuthTabsProps = {
  active: 'signin' | 'signup';
};

export const AuthTabs = ({ active }: AuthTabsProps) => (
  <Styled.Tabs aria-label="Entrar ou cadastrar">
    <Styled.Tab
      to="/signin"
      $active={active === 'signin'}
      aria-current={active === 'signin' ? 'page' : undefined}
    >
      Entrar
    </Styled.Tab>
    <Styled.Tab
      to="/signup"
      $active={active === 'signup'}
      aria-current={active === 'signup' ? 'page' : undefined}
    >
      Cadastrar
    </Styled.Tab>
  </Styled.Tabs>
);
