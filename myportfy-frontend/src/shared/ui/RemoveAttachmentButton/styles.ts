import styled, { css } from 'styled-components';

/**
 * X de remover anexo sobre a prévia (#635): círculo visual de 22px com
 * área de toque de ~44px via pseudo-elemento. O fundo escuro
 * translúcido é o padrão de controle sobre foto (não é botão de ação
 * sobre a superfície): token onMediaControl, onMediaControlHover no hover/foco.
 */
export const RemoveButton = styled.button`
  ${({ theme }) => css`
    position: absolute;
    top: 0.6rem;
    right: 0.6rem;
    width: 2.2rem;
    height: 2.2rem;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: ${theme.colors.onMediaControl};
    color: ${theme.colors.onMedia};
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;

    &::after {
      content: '';
      position: absolute;
      inset: -1.1rem;
    }

    &:hover,
    &:focus-visible {
      background: ${theme.colors.onMediaControlHover};
    }
  `}
`;
