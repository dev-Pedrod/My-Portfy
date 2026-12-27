import styled, { css } from 'styled-components';

// icons
import { BsCardImage } from 'react-icons/bs';

// components
import { Container as Text } from '../../../../shared/ui/TextComponent/styles';

export const Container = styled.div`
  ${({ theme }) => css`
    background: ${theme.colors.surface};
    display: flex;
    justify-content: center;
    align-items: center;
    border-bottom: 0.1rem solid ${theme.colors.border};
    max-height: 15rem;
    width: 100%;
    padding: 0.8rem 2rem 1.6rem;
    transition: all 0.2s ease-in-out;
    cursor: default;

    /* Composer do feed no mobile (#673): respiro interno 1.6rem. */
    @media (max-width: 820px) {
      padding: 0.8rem 1.6rem 1.6rem;
    }

    ${Text} {
      color: ${theme.colors.textSecondary};
      font-size: ${theme.font.sizes.xsmall};
    }
  `}
`;

export const DivInput = styled.div`
  ${({ theme }) => css`
    display: flex;
    gap: 1rem;
    width: 100%;
    height: 5.2rem;
    align-items: stretch;
  `}
`;

export const InputButton = styled.button`
  ${({ theme }) => css`
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 5rem;
    cursor: pointer;
    background: ${theme.colors.surface};
    height: 100%;
    padding: 0 1.5rem;
    transition: all 0.5s;
    width: 100%;
    text-align: start;

    &:hover {
      background: ${theme.colors.mintSoft};
      border-color: ${theme.colors.mintStrong};
    }

    &:focus-visible {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: 0.2rem;
    }
  `}
`;

export const ImageButton = styled.button`
  ${({ theme }) => css`
    border-radius: 5rem;
    border: none;
    cursor: pointer;
    background: ${theme.colors.surface};
    height: 100%;
    transition: all 0.5s;
    width: 5.2rem;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: ${theme.colors.textMuted};
    &:hover {
      background: ${theme.colors.mintSoft};
      color: ${theme.colors.mintDark};
    }
    &:focus-visible {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: 0.2rem;
    }
  `}
`;

export const ImageIcon = styled(BsCardImage)`
  ${({ theme }) => css`
    width: 2.4rem;
    height: 2.4rem;
  `}
`;

export const AuthorImage = styled.img`
  ${({ theme }) => css`
    height: 5.2rem;
    width: 5.2rem;
    flex-shrink: 0;
    object-fit: cover;
    border-radius: 5rem;
    cursor: pointer;
  `}
`;
