import styled, { css } from 'styled-components';

export const Wrap = styled.span`
  ${({ theme }) => css`
    position: relative;
    display: inline-flex;
    min-height: 4rem;
    align-items: center;
    gap: 0.5rem;
    padding: 0 1rem;
    color: ${theme.colors.textMuted};
    cursor: default;
    user-select: none;
    -webkit-touch-callout: none;
  `}
`;

export const Tip = styled.span<{ $visible: boolean }>`
  ${({ theme, $visible }) => css`
    position: absolute;
    bottom: calc(100% + 0.4rem);
    left: 50%;
    transform: translateX(-50%);
    padding: 0.6rem 1rem;
    border: 1px solid ${theme.colors.border};
    border-radius: 1rem;
    background: ${theme.colors.surface};
    box-shadow: ${theme.shadows.cardHover};
    color: ${theme.colors.navy};
    font-size: 1.3rem;
    font-weight: ${theme.font.weight.bold};
    white-space: nowrap;
    pointer-events: none;
    opacity: ${$visible ? 1 : 0};
    visibility: ${$visible ? 'visible' : 'hidden'};
    transition:
      opacity 0.15s ease,
      visibility 0.15s ease;
    z-index: 5;
  `}
`;
