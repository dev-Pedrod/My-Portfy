import styled, { css } from "styled-components";
import { Link } from "react-router-dom";

import {
  divInputStyles,
  errorMessageStyles,
  formButtonStyles,
  formInputStyles,
  formLabelStyles,
} from "../../../../shared/ui/styles/form-styles";
import {
  iconButtonStyles,
  secondaryButtonStyles,
} from "../../../../shared/ui/styles/button-styles";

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

export const Form = styled.form`
  display: grid;
`;

export const FormLabel = styled.label`
  ${formLabelStyles}
  font-size: 1.45rem;
`;

export const DivInput = styled.div<{ $hasError?: boolean }>`
  ${divInputStyles}
  margin-bottom: 0.8rem;
`;

export const FormInput = styled.input`
  ${formInputStyles}
`;

export const FormSelect = styled.select`
  ${formInputStyles}
  cursor: pointer;
`;

export const TogglePassword = styled.button`
  ${iconButtonStyles("small")}
  font-size: 1.9rem;
`;

export const FieldHint = styled.p`
  ${({ theme }) => css`
    margin: 0 0 1.6rem;
    font-size: ${theme.font.sizes.xxsmall};
    color: ${theme.colors.textMuted};
  `}
`;

export const ErrorMessage = styled.p`
  ${errorMessageStyles}
  margin: 0 0 0.8rem;
  min-height: 1.6rem;
  text-align: left;
`;

export const FormError = styled.p`
  ${({ theme }) => css`
    margin: 0 0 1.6rem;
    padding: 1.2rem 1.6rem;
    border: 0.1rem solid ${theme.colors.crimson};
    border-radius: 1.2rem;
    background: #fff5f7;
    color: ${theme.colors.crimsonDark};
    font-size: 1.45rem;
    font-weight: ${theme.font.weight.semibold};
  `}
`;

export const SuccessMessage = styled.p`
  ${({ theme }) => css`
    margin: 0 0 1.6rem;
    padding: 1.2rem 1.6rem;
    border: 0.1rem solid ${theme.colors.mintStrong};
    border-radius: 1.2rem;
    background: ${theme.colors.mintSoft};
    color: ${theme.colors.navy};
    font-size: 1.45rem;
    font-weight: ${theme.font.weight.semibold};
  `}
`;

export const PrimaryButton = styled.button`
  ${formButtonStyles}
  justify-self: start;

  @media (max-width: 480px) {
    width: 100%;
  }
`;

export const SecondaryButton = styled.button`
  ${secondaryButtonStyles("large")}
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
    background: ${$confirmed ? theme.colors.mint : "#FFF3CD"};
    color: ${theme.colors.navy};
    font-size: ${theme.font.sizes.xxsmall};
    font-weight: ${theme.font.weight.bold};
  `}
`;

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
    border: 0.3rem solid ${theme.colors.mint};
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
    border: 0.15rem solid ${$danger ? theme.colors.crimson : theme.colors.mintStrong};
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
    width: ${$width ?? "100%"};
    height: ${$height ?? "1.6rem"};
    border-radius: ${theme.radii.pill};
    background: ${theme.colors.mintSoft};
  `}
`;

export const AccountLink = styled(Link)`
  ${({ theme }) => css`
    color: ${theme.colors.mintDark};
    font-weight: ${theme.font.weight.bold};
    text-decoration: none;

    &:hover {
      text-decoration: underline;
    }
  `}
`;
