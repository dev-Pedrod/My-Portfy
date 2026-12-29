import { useState, type ReactNode } from 'react';

import { Navbar } from '../../../../routes/layout/Navbar';
import { Sidebar } from '../../../../routes/layout/Sidebar';
import * as Styled from './styles';

type AuthLayoutProps = {
  illustration: string;
  illustrationAlt: string;
  welcomeTitle: string;
  welcomeText: string;
  /** Pontinho ativo sob o texto (a etapa, no cadastro em etapas). */
  activeDot?: number;
  children: ReactNode;
};

/**
 * Layout dividido das telas de autenticação (proposta 02):
 * ilustração + boas-vindas à esquerda, card do formulário à direita.
 * No celular a coluna de boas-vindas some e fica só o formulário
 * (#586) — era ela que estourava a largura das telas de auth.
 */
export const AuthLayout = ({
  illustration,
  illustrationAlt,
  welcomeTitle,
  welcomeText,
  activeDot = 0,
  children,
}: AuthLayoutProps) => {
  const [sidebar, setSidebar] = useState(false);
  return (
    <Styled.Page>
      <Navbar showSidebar={() => setSidebar((value) => !value)} />
      <Sidebar isOpen={sidebar} toggle={() => setSidebar((value) => !value)} />
      <Styled.Split>
        <Styled.Welcome>
          <Styled.WelcomeArt>
            <img src={illustration} alt={illustrationAlt} />
          </Styled.WelcomeArt>
          <h2>{welcomeTitle}</h2>
          <p>{welcomeText}</p>
          <Styled.Dots aria-hidden="true">
            {[0, 1, 2].map((dot) => (
              <span key={dot} className={dot === activeDot ? 'active' : ''} />
            ))}
          </Styled.Dots>
        </Styled.Welcome>
        <Styled.Card>{children}</Styled.Card>
      </Styled.Split>
    </Styled.Page>
  );
};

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
