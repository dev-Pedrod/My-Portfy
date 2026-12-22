import styled, { css, type DefaultTheme } from 'styled-components';

const containerBackgroundActivate = (theme: DefaultTheme) => css`
  background: ${theme.colors.ligthGray};
  color: ${theme.colors.text};
`;

export const Container = styled.div<{ $background: boolean }>`
  ${({ theme, $background }) => css`
    color: ${theme.colors.text};
    ${$background && containerBackgroundActivate(theme)};
    min-height: 100vh;
    display: flex;
    align-items: center;
  `}
`;
