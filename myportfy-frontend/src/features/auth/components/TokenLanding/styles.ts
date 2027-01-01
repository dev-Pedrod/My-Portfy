import styled, { css } from 'styled-components';
import { Link } from 'react-router-dom';

import { formButtonStyles } from '../../../../shared/ui/styles/form-styles';

/**
 * Ilustração dentro do cartão, só no celular: no PC ela já
 * aparece na coluna de boas-vindas do AuthLayout, que no celular
 * some (#586) — sem esta cópia, a página de retorno do link
 * ficava sem ilustração nenhuma no aparelho (apontado pelo João
 * em 2026-12-29, na página do novo e-mail confirmado).
 */
export const LandingArt = styled.img`
  display: none;

  @media (max-width: 820px) {
    display: block;
    width: min(19rem, 68%);
    height: auto;
    margin: 0 auto 2rem;
  }
`;

/** Ação principal da página como botão de verdade (o primário
 *  dos formulários de auth), no lugar do link de texto. */
export const ActionLink = styled(Link)`
  ${formButtonStyles}
  ${({ theme }) => css`
    width: 100%;
    margin-top: 0.4rem;
    text-decoration: none;

    /* O contêiner herdado (ReactivateContainer) pinta todo
       link de verde (mintDark) e vencia a cor do botão
       primário: texto do botão é o navy sobre menta (onMint),
       como o padrão manda (apontado pelo João em 2026-12-29).
       O && sobe a especificidade acima da regra do contêiner. */
    && {
      color: ${theme.colors.onMint};
    }

    &:hover {
      text-decoration: none;
    }
  `}
`;

/** Botão de confirmação da página (#1225): o mesmo primário do
 *  ActionLink, mas como botão de verdade — é o clique explícito
 *  dele que consome o token, nunca a abertura da página. */
export const ActionButton = styled.button`
  ${formButtonStyles}
  ${({ theme }) => css`
    width: 100%;
    margin-top: 0.4rem;
    && {
      color: ${theme.colors.onMint};
    }
  `}
`;

/** Link de texto sob o botão (ex.: "Voltar para entrar"): na cor
 *  do texto da página, não em verde. */
export const TextLink = styled(Link)`
  ${({ theme }) => css`
    && {
      color: ${theme.colors.text};
    }
  `}
`;
