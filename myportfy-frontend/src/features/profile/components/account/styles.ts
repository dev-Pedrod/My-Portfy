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

export const Page = styled.main`
  ${({ theme }) => css`
    background: ${theme.colors.background};
    min-height: 70vh;
    padding: ${theme.spacings.large} ${theme.spacings.medium}
      ${theme.spacings.xxlarge};
    box-sizing: border-box;
  `}
`;

export const Header = styled.div`
  max-width: 76rem;
  margin: 0 auto 2.4rem;
`;

export const Title = styled.h1`
  ${({ theme }) => css`
    margin: 0;
    font-family: ${theme.font.family.heading};
    font-size: ${theme.font.sizes.large};
    color: ${theme.colors.navy};
  `}
`;

export const Subtitle = styled.p`
  ${({ theme }) => css`
    margin: 0.8rem 0 2rem;
    font-size: ${theme.font.sizes.xsmall};
    color: ${theme.colors.textMuted};
  `}
`;

export const Tabs = styled.nav`
  ${({ theme }) => css`
    display: flex;
    gap: 0.8rem;
    flex-wrap: wrap;

    a {
      display: inline-flex;
      align-items: center;
      min-height: 4.4rem;
      padding: 0 1.8rem;
      border: 0.15rem solid ${theme.colors.border};
      border-radius: ${theme.radii.pill};
      background: ${theme.colors.surface};
      color: ${theme.colors.navy};
      font-family: ${theme.font.family.heading};
      font-size: 1.45rem;
      font-weight: ${theme.font.weight.semibold};
      text-decoration: none;
      transition: ${theme.transitions.fast};

      &:hover {
        border-color: ${theme.colors.mintStrong};
      }

      &.active {
        background: ${theme.colors.mint};
        border-color: ${theme.colors.mintStrong};
      }

      &:focus-visible {
        outline: 0.3rem solid ${theme.colors.focusRing};
        outline-offset: 0.2rem;
      }
    }
  `}
`;

export const Card = styled.section`
  ${({ theme }) => css`
    max-width: 76rem;
    margin: 0 auto 2.4rem;
    padding: ${theme.spacings.large};
    background: ${theme.colors.surface};
    border: 0.1rem solid ${theme.colors.border};
    border-radius: ${theme.radii.medium};
    box-shadow: ${theme.shadows.card};
    box-sizing: border-box;

    @media ${theme.media.lteMedium} {
      padding: ${theme.spacings.medium};
    }
  `}
`;

export const CardTitle = styled.h2`
  ${({ theme }) => css`
    margin: 0 0 0.6rem;
    font-family: ${theme.font.family.heading};
    font-size: ${theme.font.sizes.small};
    color: ${theme.colors.navy};
  `}
`;

export const CardText = styled.p`
  ${({ theme }) => css`
    margin: 0 0 2rem;
    font-size: 1.45rem;
    line-height: 1.55;
    color: ${theme.colors.textMuted};
  `}
`;

export const ReadOnlyGrid = styled.dl`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(22rem, 1fr));
  gap: 1.6rem;
  margin: 0 0 2rem;
`;

export const ReadOnlyItem = styled.div`
  ${({ theme }) => css`
    padding: 1.4rem 1.6rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 1.2rem;
    background: ${theme.colors.background};

    dt {
      font-family: ${theme.font.family.heading};
      font-size: ${theme.font.sizes.xxsmall};
      font-weight: ${theme.font.weight.semibold};
      color: ${theme.colors.textMuted};
      margin-bottom: 0.4rem;
    }

    dd {
      margin: 0;
      font-size: ${theme.font.sizes.xsmall};
      color: ${theme.colors.navy};
      overflow-wrap: anywhere;
    }
  `}
`;

export const StatusBadge = styled.span<{ $confirmed: boolean }>`
  ${({ theme, $confirmed }) => css`
    display: inline-block;
    padding: 0.4rem 1.2rem;
    border-radius: ${theme.radii.pill};
    background: ${$confirmed ? theme.colors.mint : theme.colors.warningSurface};
    color: ${theme.colors.navy};
    font-size: ${theme.font.sizes.xxsmall};
    font-weight: ${theme.font.weight.bold};
  `}
`;

export {
  Form,
  FormLabel,
  DivInput,
  FormInput,
  FormSelect,
  FormTextarea,
  TogglePassword,
  ErrorMessage,
  FormError,
  SuccessMessage,
  PrimaryButton,
  SecondaryButton,
  DangerButton,
} from './form-styles';

export {
  ProfileHead,
  Avatar,
  AvatarWrap,
  CameraButton,
  PhotoActions,
  PhotoActionButton,
  ProfileName,
  ProfileUsername,
  SkeletonCard,
  SkeletonBar,
} from './profile-styles';

export const OptionLabel = styled.p`
  ${({ theme }) => css`
    margin-top: 1.6rem;
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-size: 1.5rem;
    font-weight: ${theme.font.weight.semibold};
  `}
`;

export const OptionRow = styled.div`
  display: flex;
  align-items: center;
  gap: 2rem;
  margin-top: 0.8rem;
`;

export const IconOption = styled.button<{ $active: boolean }>`
  ${({ theme, $active }) => css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 4.4rem;
    height: 4.4rem;
    border: none;
    border-radius: ${theme.radii.pill};
    background: ${$active ? theme.colors.mintSoft : 'transparent'};
    color: ${$active ? theme.colors.mintDark : theme.colors.textMuted};
    font-size: 2.2rem;
    cursor: pointer;

    &:focus-visible {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: 0.2rem;
    }
  `}
`;

export const TextOption = styled.button<{ $active: boolean }>`
  ${({ theme, $active }) => css`
    padding: 0.4rem 0.2rem;
    border: none;
    border-bottom: 0.25rem solid
      ${$active ? theme.colors.mintStrong : 'transparent'};
    background: transparent;
    color: ${$active ? theme.colors.navy : theme.colors.textMuted};
    font-family: ${theme.font.family.heading};
    font-size: 1.45rem;
    font-weight: ${
      $active ? theme.font.weight.bold : theme.font.weight.semibold
    };
    cursor: pointer;

    &:disabled {
      cursor: default;
      opacity: 0.6;
    }

    &:focus-visible {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: 0.2rem;
    }
  `}
`;
