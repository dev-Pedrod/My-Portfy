import styled, { css, type DefaultTheme } from 'styled-components';

export type TitleProps = {
  $colorDark?: boolean;
  $size?: 'small' | 'medium' | 'big' | 'huge';
  $uppercase?: boolean;
};

const titleSize = {
  small: (theme: DefaultTheme) => css`
    font-size: ${theme.font.sizes.medium};
  `,
  medium: (theme: DefaultTheme) => css`
    font-size: ${theme.font.sizes.large};
  `,
  big: (theme: DefaultTheme) => css`
    font-size: ${theme.font.sizes.xlarge};
  `,
  huge: (theme: DefaultTheme) => css`
    font-size: ${theme.font.sizes.xhuge};
    ${mediaFont(theme)};
  `,
};

const mediaFont = (theme: DefaultTheme) => css`
  @media ${theme.media.lteMedium} {
    font-size: ${theme.font.sizes.xlarge};
  }
`;

const titleCase = ($uppercase: boolean) => css`
  text-transform: ${$uppercase ? 'uppercase' : 'none'};
`;

export const Title = styled.h1<TitleProps>`
  ${({ theme, $colorDark = true, $size = 'huge', $uppercase = false }) => css`
    color: ${$colorDark ? theme.colors.navy : theme.colors.white};
    font-family: ${theme.font.family.heading};
    ${titleSize[$size](theme)};
    ${titleCase($uppercase)};
  `}
`;
