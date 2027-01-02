import styled, { css } from 'styled-components';
import { Link } from 'react-router-dom';
import { FaTimes } from 'react-icons/fa';

export const Backdrop = styled.div<{ $isOpen: boolean }>`
  position: fixed;
  inset: 0;
  z-index: 998;
  background: ${({ theme }) => theme.colors.overlay};
  opacity: ${(props) => (props.$isOpen ? 1 : 0)};
  pointer-events: ${(props) => (props.$isOpen ? 'auto' : 'none')};
  transition: opacity 0.25s ease;
  @media (min-width: 768.1px) {
    display: none;
  }
`;

export const Drawer = styled.aside<{ $isOpen: boolean; $dragX: number }>`
  ${({ theme, $isOpen, $dragX }) => css`
    position: fixed;
    top: 0;
    right: 0;
    z-index: 999;
    width: min(34rem, 88vw);
    height: 100dvh;
    display: flex;
    flex-direction: column;
    gap: 1.6rem;
    padding: 2rem;
    box-sizing: border-box;
    background: ${theme.colors.surface};
    border-left: 0.1rem solid ${theme.colors.border};
    box-shadow: ${theme.shadows.drawer};
    transform: translateX(${$isOpen ? `${$dragX}px` : '105%'});
    transition: ${$dragX ? 'none' : 'transform 0.28s ease'};
    visibility: ${$isOpen ? 'visible' : 'hidden'};
    overflow-y: auto;
    touch-action: pan-y;
    @media (min-width: 768.1px) {
      display: none;
    }
  `}
`;

export const Header = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.2rem;
`;

export const Profile = styled.div`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 1.2rem;
    min-width: 0;
    img {
      width: 5.6rem;
      height: 5.6rem;
      border-radius: 50%;
      object-fit: cover;
    }
    strong {
      display: block;
      font-family: ${theme.font.family.heading};
      font-size: 1.7rem;
      color: ${theme.colors.navy};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    span {
      color: ${theme.colors.textMuted};
      font-size: 1.35rem;
    }
  `}
`;

export const CloseButton = styled.button`
  ${({ theme }) => css`
    flex-shrink: 0;
    width: 4.8rem;
    height: 4.8rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 0;
    border-radius: 1.4rem;
    background: transparent;
    color: ${theme.colors.textMuted};
    &:hover {
      background: ${theme.colors.mintSoft};
      color: ${theme.colors.navy};
    }
    font-size: 2rem;
    cursor: pointer;
    &:focus-visible {
      outline: 0.3rem solid ${theme.colors.mintDark};
    }
  `}
`;

export const CloseIcon = styled(FaTimes)``;

export const Menu = styled.nav`
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
`;

export const MenuLink = styled(Link)<{ $active?: boolean }>`
  ${({ theme, $active }) => css`
    display: flex;
    align-items: center;
    gap: 1.4rem;
    min-height: 5.6rem;
    padding: 0 1.6rem;
    border-radius: 1.6rem;
    text-decoration: none;
    font-family: ${theme.font.family.heading};
    font-size: 1.65rem;
    font-weight: ${theme.font.weight.semibold};
    color: ${$active ? theme.colors.navy : theme.colors.textMuted};
    background: ${$active ? theme.colors.mintSoft : 'transparent'};
    svg {
      font-size: 2rem;
      color: ${$active ? theme.colors.navy : theme.colors.textMuted};
      flex-shrink: 0;
    }
    &:active {
      background: ${theme.colors.mintSoft};
    }
  `}
`;

export const Footer = styled.div`
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 1rem;
`;

export const PrimaryAction = styled(Link)`
  ${({ theme }) => css`
    min-height: 5.2rem;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: ${theme.radii.pill};
    border: 0.15rem solid ${theme.colors.border};
    background: ${theme.colors.surface};
    color: ${theme.colors.navy};
    &:hover {
      background: ${theme.colors.mintSoft};
      border-color: ${theme.colors.mintStrong};
    }
    font-family: ${theme.font.family.heading};
    font-size: 1.55rem;
    font-weight: ${theme.font.weight.bold};
    text-decoration: none;
  `}
`;

export const GhostAction = styled.button`
  ${({ theme }) => css`
    min-height: 5.2rem;
    border: 0.2rem solid ${theme.colors.border};
    border-radius: ${theme.radii.pill};
    background: transparent;
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-size: 1.55rem;
    font-weight: ${theme.font.weight.semibold};
    cursor: pointer;
  `}
`;
