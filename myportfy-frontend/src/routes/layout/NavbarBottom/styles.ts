import { Link } from 'react-router-dom';
import styled, { css } from 'styled-components';

export const Bar = styled.nav<{ $chrome?: number }>`
  ${({ theme, $chrome = 0 }) => css`
    display: none;

    @media ${theme.media.lteMedium} {
      display: block;
      position: fixed;
      right: 0;
      bottom: 0;
      left: 0;
      z-index: 60;
      border-top: 0.1rem solid ${theme.colors.border};
      background: ${theme.colors.surface};
      padding-bottom: env(safe-area-inset-bottom);
      /* Recolhimento com a rolagem (#758): progresso compartilhado
         com a navbar superior. Os 1,6rem a mais cobrem o que vaza
         para cima da borda da barra — o botão de criar elevado
         (margin-top: -1,6rem) e o badge do sino —, que com 100%
         puro continuavam visíveis no pé da tela (#1049). */
      transform: translateY(calc(${$chrome * 100}% + ${$chrome * 1.6}rem));
    }
  `}
`;

export const Items = styled.div`
  display: flex;
  align-items: stretch;
  justify-content: space-around;
  height: 5.6rem;
`;

const itemStyles = css`
  ${({ theme }) => css`
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.2rem;
    color: ${theme.colors.textMuted};
    font-family: ${theme.font.family.heading};
    font-size: 1.1rem;
    font-weight: ${theme.font.weight.medium};
    text-decoration: none;

    svg {
      font-size: 2.2rem;
    }

    img {
      width: 2.6rem;
      height: 2.6rem;
      border-radius: 50%;
      object-fit: cover;
    }
  `}
`;

export const Item = styled(Link)<{ $active?: boolean }>`
  ${itemStyles}
  ${({ theme, $active }) =>
    $active &&
    css`
      color: ${theme.colors.navy};
      font-weight: ${theme.font.weight.semibold};
    `}
`;

export const BellItem = styled.div`
  ${itemStyles}

  /* O botão do sino embutido mede 4.4rem: ícone + rótulo estouram
     os 5.6rem do item e o rótulo vazava para fora da barra. Aqui o
     botão encolhe para perto da caixa dos ícones dos demais itens
     (o seletor é só o botão do sino, filho direto do invólucro —
     os botões do painel ficam fora). O alvo de toque continua
     sendo o item inteiro, que repassa o clique ao sino (#608). */
  > div > button {
    width: 2.8rem;
    height: 2.8rem;
  }
`;

export const CreateSlot = styled.div`
  display: flex;
  flex: 1;
  align-items: flex-start;
  justify-content: center;
`;

export const CreateButton = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 4.8rem;
    height: 4.8rem;
    margin-top: -1.6rem;
    border: 0.3rem solid ${theme.colors.surface};
    border-radius: 50%;
    /* Preenchimento menta com ícone navy: botão escuro é fora da
       identidade (guarda do visual.spec). */
    background: ${theme.colors.mintStrong};
    color: ${theme.colors.navy};
    font-size: 2rem;
    box-shadow: ${theme.shadows.bottomBar};
    cursor: pointer;
  `}
`;
