import styled, { css } from 'styled-components';
import { Link } from 'react-router-dom';

import {
  ghostButtonStyles,
  iconButtonStyles,
  secondaryButtonStyles,
} from '../../../shared/ui/styles/button-styles';

export const Nav = styled.header<{ $chrome?: number }>`
  ${({ theme, $chrome = 0 }) => css`
    position: sticky;
    top: 0;
    z-index: 50;
    background: ${theme.colors.chromeBackground};
    backdrop-filter: blur(0.8rem);
    border-bottom: 0.1rem solid ${theme.colors.border};
    box-shadow: ${theme.shadows.card};

    /* Recolhimento com a rolagem (#758): só no celular; no desktop
       a barra fica sempre visível. */
    @media ${theme.media.lteMedium} {
      transform: translateY(-${$chrome * 100}%);
    }
  `}
`;

export const NavbarContainer = styled.div`
  ${({ theme }) => css`
    position: relative;
    display: flex;
    align-items: center;
    gap: 2.4rem;
    max-width: 124rem;
    height: 7.2rem;
    margin: 0 auto;
    padding: 0 2.4rem;

    @media ${theme.media.lteMedium} {
      gap: 1.2rem;
      padding: 0 1.6rem;
    }
  `}
`;

export const Brand = styled(Link)`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    flex-shrink: 0;
    padding: 0.6rem 0.4rem;
    border-radius: 1.2rem;

    img.brand-full {
      /* O SVG da logo tem viewBox largo (273x33); dimensionar pela
         largura evita a marca renderizar pequena na navbar. */
      width: 18.5rem;
      height: auto;
      display: block;
    }

    /* No celular a marca vira só o "M" da logo (#543): o logo-m.svg
       contém só os caminhos do "M" do logo.svg (#671) — nada do "Y"
       no arquivo, para nenhuma ponta vazar por recorte de viewBox. */
    img.brand-mark {
      display: none;
    }

    @media ${theme.media.lteMedium} {
      img.brand-full {
        display: none;
      }

      img.brand-mark {
        display: block;
        width: 3.9rem;
        height: auto;
      }
    }
  `}
`;

/**
 * Bloco único da direita (#558): menus, Publicar, sino e foto com o
 * mesmo respiro (0.4rem) entre todos os itens — o espaço liberado
 * vai para a busca, que é flexível. É também a âncora do menu do
 * usuário (Dropdown absoluto). No celular os itens de menu somem
 * (cada um se esconde) e sobra só o botão de abrir a gaveta.
 */
export const NavMenu = styled.nav`
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.4rem;
`;

const navItemStyles = css<{ $active?: boolean }>`
  ${({ theme, $active }) => css`
    position: relative;
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.2rem;
    min-height: 5.6rem;
    min-width: 6.4rem;
    padding: 0.4rem 0.8rem;
    border-radius: 1rem;
    text-decoration: none;
    font-family: ${theme.font.family.heading};
    font-size: 1.2rem;
    font-weight: ${theme.font.weight.semibold};
    color: ${$active ? theme.colors.navy : theme.colors.textMuted};

    svg {
      font-size: 2.1rem;
    }
    transition: ${theme.transitions.fast};

    &::after {
      content: '';
      position: absolute;
      left: 1.2rem;
      right: 1.2rem;
      bottom: 0.2rem;
      height: 0.3rem;
      border-radius: ${theme.radii.pill};
      background: ${theme.colors.mintStrong};
      transform: scaleX(${$active ? 1 : 0});
      transform-origin: left;
      transition: transform 0.2s ease-in-out;
    }

    &:hover {
      color: ${theme.colors.navy};
      &::after {
        transform: scaleX(1);
      }
    }

    /* No celular os itens de menu somem: a navegação é a barra
       inferior e a gaveta (#542). */
    @media ${theme.media.lteMedium} {
      display: none;
    }
  `}
`;

export const NavLinkItem = styled(Link)<{ $active?: boolean }>`
  ${navItemStyles}
`;

export const NavAnchor = styled.a<{ $active?: boolean }>`
  ${navItemStyles}
`;

/** Item de menu em botão (o Publicar, #558): mesmo desenho dos
 * itens de link, sem a pílula de "Nova publicação". */
export const NavButtonItem = styled.button<{ $active?: boolean }>`
  ${navItemStyles}
  border: none;
  background: transparent;
  cursor: pointer;
`;

export const SearchBox = styled.label`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 0.8rem;
    flex: 1;
    min-width: 16rem;
    height: 4.4rem;
    padding: 0 1.4rem;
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

    /* No celular a busca fica sempre aberta no topo (#543), entre
       a marca "M" e a borda — sem lupa nem linha expansível. */
    @media ${theme.media.lteMedium} {
      min-width: 0;
      height: 4rem;
      padding: 0 1.2rem;
    }
  `}
`;

const primaryStyles = css`
  ${secondaryButtonStyles('medium')}

  ${({ theme }) => css`
    @media ${theme.media.lteMedium} {
      display: none;
    }
  `}
`;

export const PrimaryLink = styled(Link)`
  ${primaryStyles}
`;

export const LoginLink = styled(Link)`
  ${ghostButtonStyles('medium')}
  padding: 0 1rem;

  ${({ theme }) => css`
    @media ${theme.media.lteMedium} {
      display: none;
    }
  `}
`;

/** Some no celular: sino e perfil vivem na barra inferior (#542). */
export const TopOnly = styled.div`
  display: contents;

  ${({ theme }) => css`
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
    min-height: 4.4rem;
    padding: 0.3rem 1rem 0.3rem 0.3rem;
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
    }

    /* Sem borda verde ao redor do perfil: o foco/aberto é
       indicado pelo fundo suave, não pelo anel global. */
    &:focus-visible {
      outline: none;
      background: ${theme.colors.mintSoft};
    }

    span {
      max-width: 12rem;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    @media ${theme.media.lteMedium} {
      /* No celular o perfil abre pela barra inferior (#542). */
      display: none;
    }
  `}
`;

export const MobileButton = styled.button`
  ${iconButtonStyles('medium')}
  display: none;
  border-radius: 1.2rem;
  font-size: 2.2rem;

  ${({ theme }) => css`
    @media ${theme.media.lteMedium} {
      display: inline-flex;
    }
  `}
`;
