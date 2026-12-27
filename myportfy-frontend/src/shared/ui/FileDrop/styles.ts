import styled, { css } from 'styled-components';

/**
 * Véu sobre o composer enquanto um arquivo é arrastado por cima
 * (#638): borda tracejada menta, fundo esverdeado e o convite para
 * soltar. Não intercepta o mouse — quem recebe o drop é o composer.
 * As cores vêm do tema vigente (#909): no escuro o véu usa o
 * `mintSoft` escuro e o texto claro, não os valores do tema claro.
 */
export const DropOverlay = styled.div`
  ${({ theme }) => css`
    position: absolute;
    inset: 0;
    z-index: 5;
    display: grid;
    place-items: center;
    border: 0.2rem dashed ${theme.colors.mintStrong};
    border-radius: inherit;
    background: ${theme.colors.mintSoft}E6;
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-size: 1.5rem;
    font-weight: 700;
    pointer-events: none;
  `}
`;
