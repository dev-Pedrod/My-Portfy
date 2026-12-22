import styled, { css } from 'styled-components';

export const EditorBody = styled.div<{ $preview?: boolean }>`
  ${({ theme, $preview }) => css`
    display: grid;
    grid-template-columns: ${$preview ? '1fr' : '34rem 1fr 28rem'};
    gap: 0;
    align-items: start;

    @media (max-width: 1100px) {
      grid-template-columns: ${$preview ? '1fr' : '30rem 1fr'};
    }

    @media ${theme.media.lteMedium} {
      grid-template-columns: 1fr;
    }
  `}
`;

export const SectionsPanel = styled.aside`
  ${({ theme }) => css`
    position: sticky;
    top: 6.4rem;
    height: calc(100vh - 6.4rem);
    padding: 2.4rem 1.6rem;
    background: ${theme.colors.surface};
    border-right: 0.1rem solid ${theme.colors.border};
    overflow-y: auto;

    h2 {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 0.8rem;
      font-size: 1.5rem;
      font-weight: ${theme.font.weight.bold};
    }

    @media ${theme.media.lteMedium} {
      position: static;
      height: auto;
      border-right: none;
      border-bottom: 0.1rem solid ${theme.colors.border};
    }
  `}
`;

export const PanelTabs = styled.div`
  ${({ theme }) => css`
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.4rem;
    padding: 0.4rem;
    border-radius: 1.4rem;
    background: ${theme.colors.mintSoft};

    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.6rem;
      min-height: 4.4rem;
      border: none;
      border-radius: 1.1rem;
      background: transparent;
      color: ${theme.colors.navy};
      font-family: ${theme.font.family.heading};
      font-size: 1.45rem;
      font-weight: ${theme.font.weight.bold};
      cursor: pointer;

      &[aria-selected='true'] {
        background: ${theme.colors.surface};
        box-shadow: 0 0.2rem 0.8rem rgba(16, 21, 34, 0.12);
      }

      &:focus-visible {
        outline: 0.3rem solid ${theme.colors.focusRing};
        outline-offset: 0.2rem;
      }
    }
  `}
`;

export const SectionList = styled.ul`
  ${({ theme }) => css`
    display: grid;
    gap: 0.4rem;
    margin-top: 1.6rem;
    list-style: none;

    @media ${theme.media.lteMedium} {
      grid-template-columns: 1fr;
    }
  `}
`;

export const SectionItem = styled.li<{
  $active?: boolean;
  $hidden?: boolean;
  $dropTarget?: boolean;
}>`
  ${({ theme, $active, $hidden, $dropTarget }) => css`
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.4rem 0.6rem 0.4rem 1.2rem;
    border-radius: 1.2rem;
    background: ${$active ? theme.colors.mintSoft : 'transparent'};
    border-left: 0.4rem solid
      ${$active ? theme.colors.mintStrong : 'transparent'};
    opacity: ${$hidden ? 0.55 : 1};
    box-shadow: ${
      $dropTarget ? `inset 0 0.3rem 0 ${theme.colors.mintDark}` : 'none'
    };

    .section-grip {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.4rem;
      min-height: 4.4rem;
      margin-left: -0.8rem;
      color: ${theme.colors.textMuted};
      cursor: grab;
      touch-action: none;

      &:active {
        cursor: grabbing;
      }
    }

    button {
      border: none;
      background: transparent;
      cursor: pointer;
      color: ${theme.colors.navy};
    }

    .section-actions button,
    .eye {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 3.6rem;
      height: 3.6rem;
      padding: 0;
      border-radius: 0.8rem;
      font-size: 1.4rem;

      &:hover:not(:disabled) {
        background: ${theme.colors.mintSoft};
        color: ${theme.colors.mintDark};
      }

      &:disabled {
        opacity: 0.35;
        cursor: default;
      }
    }

    .section-name {
      flex: 1;
      min-width: 0;
      min-height: 4.4rem;
      padding: 0.8rem 0;
      text-align: left;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 1.45rem;
      font-weight: ${$active ? theme.font.weight.bold : theme.font.weight.medium};
      font-family: ${theme.font.family.body};
    }

    .eye {
      color: ${theme.colors.textMuted};
    }
  `}
`;

export const AddSectionButton = styled.button`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.8rem;
    width: 100%;
    margin-top: 2rem;
    min-height: 4.4rem;
    padding: 0 1.2rem;
    border: 0.2rem dashed ${theme.colors.border};
    border-radius: 1.2rem;
    background: transparent;
    color: ${theme.colors.mintDark};
    font-family: ${theme.font.family.heading};
    font-size: 1.45rem;
    font-weight: ${theme.font.weight.bold};
    cursor: pointer;

    &:hover {
      border-color: ${theme.colors.mintStrong};
      background: ${theme.colors.mintSoft};
    }
  `}
`;
