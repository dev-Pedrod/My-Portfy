import styled, { css } from 'styled-components';
import { Link } from 'react-router-dom';

import {
  divInputStyles,
  errorMessageStyles,
  formButtonStyles,
  formInputStyles,
  formLabelStyles,
} from '../../../../shared/ui/styles/form-styles';
import {
  iconButtonStyles,
  secondaryButtonStyles,
} from '../../../../shared/ui/styles/button-styles';

export const ProfileHead = styled.div`
  display: flex;
  align-items: center;
  gap: 1.8rem;
  margin-bottom: 2.4rem;
  flex-wrap: wrap;
`;

export const Avatar = styled.img`
  ${({ theme }) => css`
    width: 8rem;
    height: 8rem;
    border-radius: 50%;
    object-fit: cover;
    background: ${theme.colors.mintSoft};
  `}
`;

export const AvatarWrap = styled.div`
  position: relative;
  flex-shrink: 0;
  line-height: 0;
`;

export const CameraButton = styled.button`
  ${({ theme }) => css`
    position: absolute;
    right: -0.2rem;
    bottom: -0.2rem;
    width: 3.2rem;
    height: 3.2rem;
    border-radius: 50%;
    border: 0.2rem solid ${theme.colors.surface};
    background: ${theme.colors.mint};
    color: ${theme.colors.navy};
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 1.5rem;
    cursor: pointer;
    transition: ${theme.transitions.fast};

    &:hover:not(:disabled) {
      background: ${theme.colors.mintStrong};
    }

    &:focus-visible {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: 0.2rem;
    }

    &:disabled {
      background: ${theme.colors.disabledBackground};
      color: ${theme.colors.disabledText};
      cursor: not-allowed;
    }
  `}
`;

export const PhotoActions = styled.div`
  display: flex;
  gap: 0.8rem;
  flex-wrap: wrap;
  margin-top: 0.8rem;
`;

export const PhotoActionButton = styled.button<{ $danger?: boolean }>`
  ${({ theme, $danger }) => css`
    min-height: 3.6rem;
    padding: 0 1.4rem;
    border-radius: ${theme.radii.pill};
    border: 0.15rem solid
      ${$danger ? theme.colors.crimson : theme.colors.mintStrong};
    background: ${theme.colors.surface};
    color: ${$danger ? theme.colors.crimsonDark : theme.colors.mintDark};
    font-family: ${theme.font.family.heading};
    font-size: 1.35rem;
    font-weight: ${theme.font.weight.semibold};
    cursor: pointer;
    transition: ${theme.transitions.fast};

    &:hover:not(:disabled) {
      background: ${theme.colors.mintSoft};
    }

    &:focus-visible {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: 0.2rem;
    }

    &:disabled {
      border-color: ${theme.colors.border};
      color: ${theme.colors.disabledText};
      cursor: not-allowed;
    }
  `}
`;

export const ProfileName = styled.p`
  ${({ theme }) => css`
    margin: 0;
    font-family: ${theme.font.family.heading};
    font-size: ${theme.font.sizes.medium};
    font-weight: ${theme.font.weight.bold};
    color: ${theme.colors.navy};
    overflow-wrap: anywhere;
  `}
`;

export const ProfileUsername = styled.p`
  ${({ theme }) => css`
    margin: 0.2rem 0 0;
    font-size: ${theme.font.sizes.xsmall};
    color: ${theme.colors.textMuted};
  `}
`;

export const SkeletonCard = styled.div`
  ${({ theme }) => css`
    max-width: 76rem;
    margin: 0 auto 2.4rem;
    padding: ${theme.spacings.large};
    background: ${theme.colors.surface};
    border: 0.1rem solid ${theme.colors.border};
    border-radius: ${theme.radii.medium};
    display: grid;
    gap: 1.4rem;
  `}
`;

export const SkeletonBar = styled.div<{ $width?: string; $height?: string }>`
  ${({ theme, $width, $height }) => css`
    width: ${$width ?? '100%'};
    height: ${$height ?? '1.6rem'};
    border-radius: ${theme.radii.pill};
    background: ${theme.colors.mintSoft};
  `}
`;
