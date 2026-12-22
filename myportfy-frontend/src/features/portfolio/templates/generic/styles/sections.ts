import styled, { css } from 'styled-components';

import { projectCardCss } from './shared';

export const SectionHeading = styled.h2`
  font-size: 2.8rem;
  font-weight: 800;
  overflow-wrap: anywhere;
  word-break: break-word;
`;

export const SectionLead = styled.p`
  ${({ theme }) => css`
    margin-top: 1.2rem;
    max-width: var(--pf-text-width, 62rem);
    font-size: 1.6rem;
    line-height: 1.65;
    color: var(--pf-text, ${theme.colors.textMuted});
    overflow-wrap: anywhere;
    word-break: break-word;
  `}
`;

export const ProjectsGrid = styled.div`
  ${({ theme }) => css`
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--pf-item-gap, 2rem);
    margin-top: 3rem;

    @media ${theme.media.lteMedium} {
      grid-template-columns: minmax(0, 1fr);
    }
  `}
`;

export const ProjectCard = styled.article`
  ${projectCardCss}
`;

/** Card clicável (só quando o projeto tem link http/https válido). */

/** Card clicável (só quando o projeto tem link http/https válido). */
export const ProjectCardLink = styled.a`
  ${projectCardCss}

  ${({ theme }) => css`
    cursor: pointer;
    transition: ${theme.transitions.fast};

    &:hover {
      border-color: var(--pf-accent, ${theme.colors.mintStrong});
      box-shadow: ${theme.shadows.cardHover};
    }

    &:focus-visible {
      outline: 0.25rem solid ${theme.colors.mintDark};
      outline-offset: 0.3rem;
    }
  `}
`;

export const ProjectCardCta = styled.span`
  ${({ theme }) => css`
    display: inline-block;
    margin-top: 1.2rem;
    color: var(--pf-heading-color, ${theme.colors.mintDark});
    font-family: var(--pf-heading, 'Montserrat', sans-serif);
    font-size: 1.4rem;
    font-weight: 700;
  `}
`;

export const SkillsList = styled.ul`
  ${({ theme }) => css`
    display: flex;
    flex-wrap: wrap;
    gap: var(--pf-item-gap, 1rem);
    margin-top: 2.4rem;
    list-style: none;

    li {
      display: inline-flex;
      align-items: center;
      gap: 0.6rem;
      min-height: 3.6rem;
      padding: var(--pf-item-pad, 0 1.6rem);
      border: 0.1rem solid var(--pf-item-border, transparent);
      border-radius: var(--pf-button-radius, ${theme.radii.pill});
      background: var(
        --pf-item-bg,
        color-mix(in srgb, var(--pf-accent, #5cebae) 22%, transparent)
      );
      color: var(
        --pf-item-text,
        var(--pf-heading-color, ${theme.colors.mintDark})
      );
      font-size: var(--pf-item-font, 1.4rem);
      font-weight: ${theme.font.weight.semibold};
    }
  `}
`;

export const Timeline = styled.ul`
  ${({ theme }) => css`
    display: grid;
    gap: var(--pf-item-gap, 2rem);
    margin-top: 2.8rem;
    list-style: none;

    li {
      padding-left: 2.4rem;
      border-left: 0.3rem solid
        var(--pf-item-border, var(--pf-accent, ${theme.colors.mintStrong}));
      background: var(--pf-item-bg, transparent);
      color: var(--pf-item-text, inherit);
      font-size: var(--pf-item-font, 1.4rem);
    }

    strong {
      font-family: var(--pf-heading, 'Montserrat', sans-serif);
      font-size: 1.65rem;
    }

    span {
      display: block;
      margin-top: 0.2rem;
      font-size: 1.35rem;
      color: var(--pf-heading-color, ${theme.colors.mintDark});
      font-weight: ${theme.font.weight.semibold};
    }

    p {
      margin-top: 0.6rem;
      font-size: 1.5rem;
      line-height: 1.6;
      color: var(--pf-text, ${theme.colors.textMuted});
    }
  `}
`;

export const ContactBox = styled.div`
  ${({ theme }) => css`
    padding: 3.6rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: var(--pf-radius, 2.4rem);
    background: color-mix(
      in srgb,
      var(--pf-accent, #5cebae) 16%,
      var(--pf-bg, #fcfcfc)
    );
    color: var(--pf-text, ${theme.colors.textMuted});
    text-align: center;

    h2 {
      color: var(--pf-heading-color, ${theme.colors.navy});
      font-size: 2.8rem;
      overflow-wrap: break-word;
    }

    @media ${theme.media.lteMedium} {
      padding: 2.4rem 1.6rem;

      h2 {
        font-size: 2.3rem;
      }
    }

    p {
      margin: 1.2rem auto 2.4rem;
      max-width: 48rem;
      font-size: 1.55rem;
      line-height: 1.6;
      color: var(--pf-text, ${theme.colors.textMuted});
    }
  `}
`;

export const CustomSectionInput = styled.input`
  ${({ theme }) => css`
    width: 100%;
    border: none;
    border-bottom: 0.2rem dashed ${theme.colors.border};
    background: transparent;
    font-family: var(--pf-heading, 'Montserrat', sans-serif);
    font-size: 2.8rem;
    font-weight: 800;
    color: var(--pf-heading-color, ${theme.colors.navy});

    &:focus,
    &:focus-visible {
      outline: none;
      border-color: var(--pf-accent, ${theme.colors.mintStrong});
    }
  `}
`;

export const CustomSectionText = styled.textarea`
  ${({ theme }) => css`
    width: 100%;
    margin-top: 1.6rem;
    padding: 1.4rem;
    border: 0.2rem dashed ${theme.colors.border};
    border-radius: 1.4rem;
    background: transparent;
    font-size: 1.6rem;
    line-height: 1.6;
    color: var(--pf-text, ${theme.colors.textMuted});
    text-align: inherit;
    resize: vertical;

    &:focus,
    &:focus-visible {
      outline: none;
      border-color: var(--pf-accent, ${theme.colors.mintStrong});
    }
  `}
`;
