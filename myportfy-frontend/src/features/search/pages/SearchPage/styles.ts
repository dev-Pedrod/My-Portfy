import styled, { css } from 'styled-components';

export const Main = styled.main`
  max-width: 96rem;
  margin: 0 auto;
  padding: 2.4rem 2.4rem 6.4rem;
`;

/**
 * Campo de busca em pílula com as ações dentro da ponta direita:
 * o x de limpar aparece quando há texto digitado e o botão de
 * lupa (círculo cinza, igual ao botão do composer de comentário)
 * submete a busca, como o Enter.
 */
export const SearchForm = styled.form`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 0.4rem;
    height: ${theme.controls.large};
    padding: 0 0.6rem 0 2rem;
    margin-bottom: 0.8rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: ${theme.radii.pill};
    background: ${theme.colors.surface};

    &:focus-within {
      border-color: ${theme.colors.mintDark};
      box-shadow: ${theme.shadows.focus};
    }

    input {
      flex: 1;
      min-width: 0;
      height: 100%;
      /* Corte limpo do que não cabe: texto e placeholder
         terminam em reticências, nunca com a letra cortada. */
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      /* Recuo antes dos botões da ponta: o texto digitado nunca
         corre para baixo do x nem da lupa. */
      padding-right: 0.8rem;
      border: 0;
      background: transparent;
      color: ${theme.colors.text};
      font-size: 1.6rem;
    }
    input:focus {
      outline: none;
    }
    input::placeholder {
      color: ${theme.colors.textMuted};
    }
    /* O x nativo do type=search duplicaria o botão de limpar. */
    input::-webkit-search-cancel-button {
      display: none;
    }
  `}
`;

export const ClearButton = styled.button`
  ${({ theme }) => css`
    flex: 0 0 auto;
    width: 3.6rem;
    height: 3.6rem;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: ${theme.colors.textMuted};
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;

    &:hover {
      color: ${theme.colors.navy};
      background: ${theme.colors.mintSoft};
    }
  `}
`;

/**
 * Botão de lupa da busca: mesmo tratamento do SendButton do
 * composer de comentário, no tom cinza de repouso dele (fundo
 * disabledBackground, ícone disabledText), escurecendo um degrau
 * no hover.
 */
export const SearchButton = styled.button`
  ${({ theme }) => css`
    flex: 0 0 auto;
    width: 4rem;
    height: 4rem;
    border: 0;
    border-radius: 50%;
    background: ${theme.colors.disabledBackground};
    color: ${theme.colors.disabledText};
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;

    &:hover {
      background: ${theme.colors.border};
      color: ${theme.colors.navy};
    }
  `}
`;

/** Abas de tipo com sublinhado, numa linha só. */
export const Tabs = styled.div`
  ${({ theme }) => css`
    display: flex;
    gap: 0.4rem;
    margin-bottom: 1.6rem;
    border-bottom: 0.1rem solid ${theme.colors.border};
    overflow-x: auto;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  `}
`;

export const Tab = styled.button<{ $active?: boolean }>`
  ${({ theme, $active }) => css`
    position: relative;
    flex: 0 0 auto;
    padding: 1.2rem 1.4rem;
    border: 0;
    background: transparent;
    color: ${$active ? theme.colors.navy : theme.colors.textMuted};
    font-family: ${theme.font.family.heading};
    font-weight: ${$active ? 700 : 500};
    font-size: 1.5rem;
    cursor: pointer;

    &::after {
      content: '';
      position: absolute;
      left: 0.8rem;
      right: 0.8rem;
      bottom: -0.1rem;
      height: 0.3rem;
      border-radius: 0.3rem;
      background: ${$active ? theme.colors.mintStrong : 'transparent'};
    }

    &:hover {
      color: ${theme.colors.navy};
    }
  `}
`;

/** Linha única de filtros: botão Filtros + chips ativos removíveis. */
export const FilterBar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.8rem;
  margin-bottom: 2.4rem;
`;

export const FiltersButton = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    gap: 0.8rem;
    height: ${theme.controls.small};
    padding: 0 1.6rem;
    border-radius: ${theme.radii.pill};
    border: 0.1rem solid ${theme.colors.border};
    background: ${theme.colors.surface};
    color: ${theme.colors.navy};
    font-weight: 600;
    font-size: 1.4rem;
    cursor: pointer;

    &:hover {
      border-color: ${theme.colors.mintDark};
    }
  `}
`;

export const FiltersBadge = styled.span`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 2rem;
    height: 2rem;
    padding: 0 0.5rem;
    border-radius: ${theme.radii.pill};
    background: ${theme.colors.mintStrong};
    color: ${theme.colors.navy};
    font-size: 1.2rem;
    font-weight: 700;
  `}
`;

export const ActiveChip = styled.span`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    height: ${theme.controls.small};
    padding: 0 0.8rem 0 1.4rem;
    border-radius: ${theme.radii.pill};
    border: 0.1rem solid ${theme.colors.mintDark};
    background: ${theme.colors.mint};
    color: ${theme.colors.navy};
    font-weight: 600;
    font-size: 1.35rem;

    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.2rem;
      height: 2.2rem;
      border: 0;
      border-radius: 50%;
      background: transparent;
      color: ${theme.colors.navy};
      cursor: pointer;
      padding: 0;
    }
    button:hover {
      background: ${theme.colors.mintSoft};
    }
  `}
`;

/** Folha de filtros: sobe de baixo no celular, modal no desktop. */
export const SheetOverlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(16, 21, 34, 0.45);

  @media (min-width: 821px) {
    align-items: center;
    padding: 2.4rem;
  }
`;

export const SheetPanel = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    width: 100%;
    max-height: 88vh;
    background: ${theme.colors.surface};
    border-radius: 2rem 2rem 0 0;
    box-shadow: ${theme.shadows.dialog};

    @media (min-width: 821px) {
      width: 52rem;
      max-width: 100%;
      max-height: 85vh;
      border-radius: 2rem;
    }
  `}
`;

export const SheetHeader = styled.div`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1.8rem 2rem 1.2rem;

    h2 {
      font-family: ${theme.font.family.heading};
      color: ${theme.colors.navy};
      font-size: 1.9rem;
    }

    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 3.6rem;
      height: 3.6rem;
      border: 0;
      border-radius: 50%;
      background: transparent;
      color: ${theme.colors.textMuted};
      cursor: pointer;
    }
    button:hover {
      color: ${theme.colors.navy};
      background: ${theme.colors.mintSoft};
    }
  `}
`;

export const SheetBody = styled.div`
  overflow-y: auto;
  padding: 0 2rem 1.6rem;
`;

export const SheetSection = styled.div`
  margin-bottom: 2.4rem;
`;

export const SheetSectionLabel = styled.h3`
  ${({ theme }) => css`
    font-family: ${theme.font.family.heading};
    color: ${theme.colors.navy};
    font-weight: 700;
    font-size: 1.4rem;
    margin-bottom: 1.2rem;
  `}
`;

export const OptionList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
`;

export const OptionRow = styled.button<{ $active?: boolean }>`
  ${({ theme, $active }) => css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    min-height: ${theme.controls.medium};
    padding: 0 1.6rem;
    border: 0.1rem solid
      ${$active ? theme.colors.mintDark : theme.colors.border};
    border-radius: ${theme.radii.medium};
    background: ${$active ? theme.colors.mintSoft : theme.colors.surface};
    color: ${theme.colors.navy};
    font-weight: ${$active ? 700 : 500};
    font-size: 1.5rem;
    cursor: pointer;
  `}
`;

export const ChipGrid = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.8rem;
`;

export const FilterChip = styled.button<{ $active?: boolean }>`
  ${({ theme, $active }) => css`
    height: ${theme.controls.small};
    padding: 0 1.4rem;
    border-radius: ${theme.radii.pill};
    border: 0.1rem solid
      ${$active ? theme.colors.mintDark : theme.colors.border};
    background: ${$active ? theme.colors.mint : theme.colors.surface};
    color: ${theme.colors.navy};
    font-weight: ${$active ? 700 : 500};
    font-size: 1.4rem;
    cursor: pointer;
  `}
`;

export const SwitchRow = styled.div`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1.6rem;
    min-height: ${theme.controls.medium};
    padding: 0.4rem 0;

    span {
      color: ${theme.colors.text};
      font-size: 1.5rem;
    }
  `}
`;

export const Switch = styled.button<{ $on?: boolean }>`
  ${({ theme, $on }) => css`
    flex: 0 0 auto;
    position: relative;
    width: 4.8rem;
    height: 2.8rem;
    border: 0;
    border-radius: ${theme.radii.pill};
    background: ${$on ? theme.colors.mintStrong : theme.colors.border};
    cursor: pointer;
    transition: background 0.15s ease;

    &::after {
      content: '';
      position: absolute;
      top: 0.3rem;
      left: ${$on ? '2.3rem' : '0.3rem'};
      width: 2.2rem;
      height: 2.2rem;
      border-radius: 50%;
      background: ${theme.colors.surface};
      box-shadow: ${theme.shadows.card};
      transition: left 0.15s ease;
    }
  `}
`;

export const SheetFooter = styled.div`
  ${({ theme }) => css`
    display: flex;
    gap: 1.2rem;
    padding: 1.6rem 2rem 2rem;
    border-top: 0.1rem solid ${theme.colors.border};

    button {
      flex: 1;
      height: ${theme.controls.medium};
      border-radius: ${theme.radii.pill};
      font-weight: 700;
      font-size: 1.5rem;
      cursor: pointer;
    }
  `}
`;

export const ClearFiltersButton = styled.button`
  ${({ theme }) => css`
    border: 0.1rem solid ${theme.colors.border};
    background: ${theme.colors.surface};
    color: ${theme.colors.navy};
  `}
`;

export const ApplyFiltersButton = styled.button`
  ${({ theme }) => css`
    border: 0;
    background: ${theme.colors.mintStrong};
    color: ${theme.colors.navy};
  `}
`;

export const Section = styled.section`
  margin-bottom: 3.2rem;
  h2 {
    font-size: 2rem;
    margin-bottom: 1.6rem;
  }
`;

export const Card = styled.article`
  ${({ theme }) => css`
    display: flex;
    gap: 1.6rem;
    align-items: flex-start;
    padding: 2rem;
    margin-bottom: 1.2rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 2rem;
    background: ${theme.colors.surface};
    box-shadow: ${theme.shadows.card};

    > div {
      flex: 1;
      min-width: 0;
    }
    img {
      width: 5.6rem;
      height: 5.6rem;
      border-radius: 50%;
      object-fit: cover;
      flex-shrink: 0;
    }
    h3 {
      font-size: 1.7rem;
      margin-bottom: 0.4rem;
    }
    h3 a {
      color: ${theme.colors.navy};
      text-decoration: none;
    }
    h3 a:hover {
      color: ${theme.colors.mintDark};
    }
    p {
      color: ${theme.colors.textMuted};
      font-size: 1.5rem;
      line-height: 1.5;
    }
  `}
`;

export const Meta = styled.p`
  margin-top: 0.6rem;
  font-size: 1.35rem;
`;

export const Message = styled.p`
  ${({ theme }) => css`
    padding: 2.4rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 2rem;
    background: ${theme.colors.surface};
    color: ${theme.colors.textMuted};
    font-size: 1.55rem;
    text-align: center;
  `}
`;

export const Pagination = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1.6rem;
  margin-top: 2.4rem;
  font-size: 1.5rem;

  button {
    height: 4rem;
    padding: 0 1.8rem;
    border-radius: 5rem;
    border: 0.1rem solid ${({ theme }) => theme.colors.border};
    background: ${({ theme }) => theme.colors.surface};
    cursor: pointer;
    font-weight: 600;
  }
  button:disabled {
    opacity: 0.45;
    cursor: default;
  }
`;
