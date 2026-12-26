import styled, { css } from 'styled-components';

export const ItemCards = styled.ul`
  ${({ theme }) => css`
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--pf-item-gap, 1rem);
    margin-top: 2.4rem;
    list-style: none;

    li {
      position: relative;
      padding: 1.6rem;
      border: 0.1rem solid var(--pf-item-border, ${theme.colors.border});
      border-radius: var(--pf-radius, 1.8rem);
      background: var(--pf-item-bg, var(--pf-bg, ${theme.colors.surface}));
      color: var(--pf-item-text, var(--pf-heading-color, ${theme.colors.navy}));
      font-size: var(--pf-item-font, 1.4rem);
    }

    strong {
      font-family: var(--pf-heading, 'Montserrat', sans-serif);
      font-size: 1.1em;
    }

    span {
      display: block;
      margin-top: 0.2rem;
      font-weight: ${theme.font.weight.semibold};
      opacity: 0.8;
    }

    p {
      margin-top: 0.6rem;
      line-height: 1.55;
      opacity: 0.85;
    }

    @media ${theme.media.lteMedium} {
      grid-template-columns: minmax(0, 1fr);
    }
  `}
`;

export const ItemActions = styled.span`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    margin-left: 0.6rem;
    vertical-align: middle;

    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.6rem;
      height: 2.6rem;
      padding: 0;
      border: none;
      border-radius: 50%;
      background: transparent;
      color: inherit;
      font-size: 1.15rem;
      cursor: pointer;
      opacity: 0.65;

      &:hover,
      &:focus-visible {
        opacity: 1;
        background: color-mix(
          in srgb,
          var(--pf-accent, #5cebae) 35%,
          transparent
        );
        outline: none;
      }
    }

    article > &,
    li > & {
      float: right;
    }
  `}
`;

export const AlignmentBar = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.6rem;
    margin-top: 1.4rem;
    padding: 0.8rem;
    border: 0.1rem dashed ${theme.colors.border};
    border-radius: 1.2rem;
    background: color-mix(in srgb, ${theme.colors.mintSoft} 45%, transparent);
    color: ${theme.colors.navy};
    font-size: 1.25rem;
    font-weight: 700;
    text-align: left;

    > span {
      padding-inline: 0.4rem;
    }

    .pf-width-row {
      display: inline-flex;
      align-items: center;
      gap: 0.6rem;
      min-height: 4.4rem;
      padding-inline: 0.4rem;
    }

    input[type='range'] {
      width: 12rem;
      accent-color: ${theme.colors.mintDark};
    }

    output {
      min-width: 5.2rem;
      font-variant-numeric: tabular-nums;
    }

    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      min-height: 4.4rem;
      padding: 0 1rem;
      border: 0.1rem solid ${theme.colors.border};
      border-radius: ${theme.radii.pill};
      background: ${theme.colors.surface};
      color: ${theme.colors.navy};
      font: inherit;
      cursor: pointer;

      &[aria-pressed='true'] {
        border-color: ${theme.colors.mintDark};
        background: ${theme.colors.mint};
        color: ${theme.colors.navy};
      }

      &:focus-visible {
        outline: 0.25rem solid ${theme.colors.mintDark};
        outline-offset: 0.2rem;
      }

      @media ${theme.media.lteMedium} {
        flex: 1 1 auto;
        padding-inline: 0.7rem;

        span {
          display: none;
        }
      }
    }
  `}
`;

export const ItemStyleBar = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: 1rem 1.4rem;
    margin-top: 1.6rem;
    padding: 1.2rem;
    border: 0.1rem dashed ${theme.colors.border};
    border-radius: 1.2rem;
    font-size: 1.25rem;
    font-weight: 600;
    color: ${theme.colors.navy};

    label {
      display: grid;
      gap: 0.4rem;
    }

    select {
      min-height: 3.4rem;
      padding: 0 0.8rem;
      border: 0.1rem solid ${theme.colors.border};
      border-radius: 0.8rem;
      background: ${theme.colors.surface};
      font: inherit;
    }

    input[type='color'] {
      width: 4.4rem;
      height: 3.4rem;
      padding: 0.2rem;
      border: 0.1rem solid ${theme.colors.border};
      border-radius: 0.8rem;
      background: ${theme.colors.surface};
      cursor: pointer;
    }

    > button {
      min-height: 3.4rem;
      padding: 0 1.2rem;
      border: 0.1rem solid ${theme.colors.border};
      border-radius: ${theme.radii.pill};
      background: ${theme.colors.surface};
      font: inherit;
      cursor: pointer;
    }
  `}
`;

/* Foto do portfólio: preview arrastável + controles de ajuste (#80). */
