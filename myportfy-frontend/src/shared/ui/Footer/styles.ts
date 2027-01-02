import styled, { css } from 'styled-components';
import { Link } from 'react-router-dom';

export const FooterContainer = styled.footer`
  ${({ theme }) => css`
    background-color: ${theme.colors.background};
    border-top: 0.1rem solid ${theme.colors.border};
    cursor: default;
  `}
`;

export const FooterWrap = styled.div`
  ${({ theme }) => css`
    max-width: 110rem;
    margin: 0 auto;
    padding: ${theme.spacings.large} ${theme.spacings.medium};
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: ${theme.spacings.medium};
  `}
`;

export const LinksNav = styled.nav`
  width: 100%;
`;

export const LinksList = styled.ul`
  ${({ theme }) => css`
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 0.4rem ${theme.spacings.medium};
    list-style: none;
    margin: 0;
    padding: 0;
  `}
`;

const linkStyle = css`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    min-height: 3.6rem;
    font-size: ${theme.font.sizes.xsmall};
    color: ${theme.colors.textMuted};
    text-decoration: none;
  `}
`;

export const FooterLink = styled(Link)`
  ${linkStyle}

  ${({ theme }) => css`
    &:hover,
    &:focus-visible {
      color: ${theme.colors.text};
      text-decoration: underline;
      text-decoration-color: ${theme.colors.mintDark};
      text-underline-offset: 0.35rem;
    }
  `}
`;

export const BrandRow = styled.div`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    justify-content: center;
    gap: ${theme.spacings.xxsmall};
  `}
`;

export const BrandMark = styled.span`
  display: inline-flex;
  align-items: center;

  img {
    height: 2.2rem;
    width: auto;
    display: block;
  }
`;

export const WebsiteRights = styled.p`
  ${({ theme }) => css`
    color: ${theme.colors.textMuted};
    font-size: ${theme.font.sizes.xsmall};
    margin: 0;
    text-align: center;
  `}
`;
