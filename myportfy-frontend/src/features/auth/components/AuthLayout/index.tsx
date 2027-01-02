import type { ReactNode } from 'react';

import { Navbar } from '../../../../routes/layout/Navbar';
import * as Styled from './styles';

type AuthLayoutProps = {
  illustration: string;
  illustrationAlt: string;
  welcomeTitle: string;
  /** Frase sob o título; quem não passa fica só com o título. */
  welcomeText?: string;
  /** Pontinho ativo sob o texto (a etapa, no cadastro em etapas). */
  activeDot?: number;
  /**
   * Quantidade de pontinhos sob a ilustração: o cadastro passa 4
   * (um por etapa); 0 esconde os pontinhos (caso do login, que
   * não tem etapas).
   */
  dotCount?: number;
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
  dotCount = 3,
  children,
}: AuthLayoutProps) => (
  <Styled.Page>
    <Navbar />
    <Styled.Split>
      <Styled.Welcome>
        <Styled.WelcomeArt>
          <img src={illustration} alt={illustrationAlt} />
        </Styled.WelcomeArt>
        <h2>{welcomeTitle}</h2>
        {welcomeText && <p>{welcomeText}</p>}
        {dotCount > 0 && (
          <Styled.Dots aria-hidden="true">
            {Array.from({ length: dotCount }, (_, dot) => (
              <span key={dot} className={dot === activeDot ? 'active' : ''} />
            ))}
          </Styled.Dots>
        )}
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
