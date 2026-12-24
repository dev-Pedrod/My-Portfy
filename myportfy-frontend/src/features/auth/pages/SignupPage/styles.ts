import styled, { css } from 'styled-components';

export { Blobs } from '../../components/AuthLayout/styles';

export const LogoDiv = styled.div`
  ${({ theme }) => css`
    height: 3rem;
    z-index: 9;
    margin-top: -2rem;
    padding: 1rem;
    position: fixed;

    @media ${theme.media.lteMedium} {
      position: sticky;
      height: 3rem;
      margin-top: -0.5rem;
      margin-bottom: 4rem;
      margin-left: -1rem;
    }
  `}
`;
