import { Link } from 'react-router-dom';
import styled, { css } from 'styled-components';

export const Bar = styled.nav`
  ${({ theme }) => css`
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
    box-shadow: 0 0.4rem 1.2rem rgba(16, 21, 34, 0.25);
    cursor: pointer;
  `}
`;
