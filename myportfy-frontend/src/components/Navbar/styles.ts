import styled, { css } from "styled-components";
import { Link } from "react-router-dom";

export const Nav = styled.header`
  ${({ theme }) => css`
    position: sticky;
    top: 0;
    z-index: 50;
    background: rgba(252, 252, 252, 0.92);
    backdrop-filter: blur(0.8rem);
    border-bottom: 0.1rem solid ${theme.colors.border};
    box-shadow: ${theme.shadows.card};
  `}
`;

export const NavbarContainer = styled.div`
  ${({ theme }) => css`
    position: relative;
    display: flex;
    align-items: center;
    gap: 3.2rem;
    max-width: 124rem;
    height: 7.2rem;
    margin: 0 auto;
    padding: 0 2.4rem;

    @media ${theme.media.lteMedium} {
      gap: 1.6rem;
      padding: 0 1.6rem;
    }
  `}
`;

export const Brand = styled(Link)`
  ${() => css`
    display: inline-flex;
    align-items: center;
    flex-shrink: 0;
    padding: 0.6rem 1rem;
    border-radius: 1.2rem;

    img {
      height: 3rem;
      width: auto;
      display: block;
    }
  `}
`;

export const NavMenu = styled.nav`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 0.4rem;
    margin-right: auto;

    @media ${theme.media.lteMedium} {
      display: none;
    }
  `}
`;

const navItemStyles = css<{ $active?: boolean }>`
  ${({ theme, $active }) => css`
    position: relative;
    padding: 1rem 1.2rem;
    border-radius: 1rem;
    text-decoration: none;
    font-family: ${theme.font.family.heading};
    font-size: 1.5rem;
    font-weight: ${theme.font.weight.semibold};
    color: ${theme.colors.navy};
    transition: ${theme.transitions.fast};

    &::after {
      content: "";
      position: absolute;
      left: 1.2rem;
      right: 1.2rem;
      bottom: 0.4rem;
      height: 0.3rem;
      border-radius: ${theme.radii.pill};
      background: ${theme.colors.mintStrong};
      transform: scaleX(${$active ? 1 : 0});
      transform-origin: left;
      transition: transform 0.2s ease-in-out;
    }

    &:hover {
      color: ${theme.colors.mintDark};
      &::after {
        transform: scaleX(1);
      }
    }
  `}
`;

export const NavLinkItem = styled(Link)<{ $active?: boolean }>`
  ${navItemStyles}
`;

export const NavAnchor = styled.a<{ $active?: boolean }>`
  ${navItemStyles}
`;

export const SearchBox = styled.label`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 0.8rem;
    min-width: 24rem;
    padding: 0.9rem 1.4rem;
    border: 0.2rem solid ${theme.colors.border};
    border-radius: ${theme.radii.pill};
    background: ${theme.colors.surface};
    color: ${theme.colors.textMuted};
    transition: ${theme.transitions.fast};

    &:focus-within {
      border-color: ${theme.colors.mintDark};
      box-shadow: ${theme.shadows.focus};
    }

    input {
      width: 100%;
      border: none;
      outline: none;
      box-shadow: none;

      &:focus,
      &:focus-visible {
        outline: none;
        border: none;
        box-shadow: none;
      }
      background: transparent;
      color: ${theme.colors.navy};
      font-size: 1.4rem;

      &::placeholder {
        color: ${theme.colors.textMuted};
      }
    }

    @media ${theme.media.lteMedium} {
      display: none;
    }
  `}
`;

export const Actions = styled.div`
  ${({ theme }) => css`
    position: relative;
    display: flex;
    align-items: center;
    gap: 1.2rem;
    margin-left: auto;

    @media ${theme.media.lteMedium} {
      gap: 0.8rem;
    }
  `}
`;

const primaryStyles = css`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    gap: 0.8rem;
    padding: 1.1rem 2rem;
    border: 0.2rem solid transparent;
    border-radius: ${theme.radii.pill};
    background: ${theme.colors.mintStrong};
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-size: 1.5rem;
    font-weight: ${theme.font.weight.bold};
    text-decoration: none;
    white-space: nowrap;
    cursor: pointer;
    transition: ${theme.transitions.fast};

    &:hover {
      background: ${theme.colors.mint};
      transform: translateY(-0.1rem);
    }

    @media ${theme.media.lteMedium} {
      display: none;
    }
  `}
`;

export const PrimaryLink = styled(Link)`
  ${primaryStyles}
`;

export const PrimaryButton = styled.button`
  ${primaryStyles}
`;

export const LoginLink = styled(Link)`
  ${({ theme }) => css`
    padding: 1rem 0.6rem;
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-size: 1.5rem;
    font-weight: ${theme.font.weight.semibold};
    text-decoration: none;

    &:hover {
      color: ${theme.colors.mintDark};
    }

    @media ${theme.media.lteMedium} {
      display: none;
    }
  `}
`;

export const ProfileButton = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    gap: 0.8rem;
    padding: 0.4rem 0.8rem 0.4rem 0.4rem;
    border: none;
    border-radius: ${theme.radii.pill};
    background: transparent;
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-size: 1.4rem;
    font-weight: ${theme.font.weight.semibold};
    cursor: pointer;

    img {
      width: 3.8rem;
      height: 3.8rem;
      border-radius: 50%;
      object-fit: cover;
      border: 0.2rem solid ${theme.colors.mintStrong};
    }

    span {
      max-width: 12rem;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    @media ${theme.media.lteMedium} {
      span {
        display: none;
      }
    }
  `}
`;

export const MobileButton = styled.button`
  ${({ theme }) => css`
    display: none;
    padding: 1rem;
    border: none;
    border-radius: 1rem;
    background: transparent;
    color: ${theme.colors.navy};
    font-size: 2.2rem;
    cursor: pointer;

    @media ${theme.media.lteMedium} {
      display: inline-flex;
    }
  `}
`;
