import styled, { css } from 'styled-components';

import { formButtonStyles } from '../styles/form-styles';

/**
 * Grade da biblioteca de avatares: círculos sobre o fundo
 * clarinho dos avatares padrão (#EAFBF3, o mesmo dos arquivos
 * SVG), selecionado com anel menta e selo de check.
 */
export const Option = styled.button`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
  font: inherit;
`;

export const Circle = styled.span<{ $selected: boolean }>`
  ${({ theme, $selected }) => css`
    position: relative;
    display: block;
    width: 6.8rem;
    height: 6.8rem;
    border-radius: 50%;
    /* Fundo dos avatares padrão do produto. */
    background: #eafbf3;
    transition: ${theme.transitions.fast};

    img {
      display: block;
      width: 100%;
      height: 100%;
      border-radius: 50%;
      object-fit: cover;
    }

    ${
      $selected &&
      css`
        box-shadow:
          0 0 0 0.3rem ${theme.colors.surface},
          0 0 0 0.6rem ${theme.colors.mintStrong};
      `
    }
  `}
`;

export const CheckBadge = styled.span`
  ${({ theme }) => css`
    position: absolute;
    top: -0.2rem;
    right: -0.2rem;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.2rem;
    height: 2.2rem;
    border-radius: 50%;
    background: ${theme.colors.mintStrong};
    color: ${theme.colors.navy};
    font-size: 1.1rem;
    border: 0.2rem solid ${theme.colors.surface};
    z-index: 1;
  `}
`;

export const OptionLabel = styled.span`
  ${({ theme }) => css`
    font-size: 1.2rem;
    font-weight: ${theme.font.weight.semibold};
    color: ${theme.colors.textMuted};
  `}
`;

export const Library = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    min-height: 0;

    /* Realce ao passar o mouse só em quem ainda não está
       escolhido: o selecionado mantém o anel forte. */
    ${Option}:hover ${Circle}:not([data-selected='true']) {
      box-shadow:
        0 0 0 0.3rem ${theme.colors.surface},
        0 0 0 0.55rem ${theme.colors.mint};
    }

    ${Option}:focus-visible ${Circle} {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: 0.2rem;
    }
  `}
`;

/* Filtro por gênero no padrão de abas do produto (o mesmo das
   abas Geral/Seguindo do feed): textos lado a lado sobre a linha
   divisória, ativo em negrito navy com a barrinha menta embaixo,
   inativos em cinza, sem fundo de pílula. Em tela estreita a
   linha rola na horizontal em vez de quebrar. */
export const FilterTabs = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-wrap: nowrap;
    gap: 1.6rem;
    margin: 1.6rem 0 1.2rem;
    border-bottom: 0.1rem solid ${theme.colors.border};
    overflow-x: auto;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  `}
`;

export const FilterTab = styled.button<{ $active: boolean }>`
  ${({ theme, $active }) => css`
    flex: 0 0 auto;
    min-height: 4.4rem;
    padding: 0.4rem 0.2rem;
    border: none;
    border-bottom: 0.25rem solid
      ${$active ? theme.colors.mintStrong : 'transparent'};
    background: none;
    color: ${$active ? theme.colors.navy : theme.colors.textMuted};
    font-family: ${theme.font.family.heading};
    font-size: 1.45rem;
    font-weight: ${$active ? 800 : 600};
    white-space: nowrap;
    cursor: pointer;

    &:hover {
      color: ${theme.colors.navy};
    }

    &:focus-visible {
      outline: 0.2rem solid ${theme.colors.mintDark};
      outline-offset: 0.2rem;
    }

    /* Linha compacta no celular, como nas abas do feed. */
    @media ${theme.media.lteMedium} {
      min-height: 3.6rem;
      font-size: 1.3rem;
    }
  `}
`;

export const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(6.8rem, 1fr));
  gap: 1.4rem 1rem;
  max-height: 37rem;
  overflow-y: auto;
  /* Respiro para o anel do selecionado não encostar na borda. */
  padding: 0.5rem 0.4rem;
  scrollbar-width: thin;
`;

/* Crédito do pacote (exigência da licença): presente e legível,
   mas pequeno e discreto, sem competir com a grade. */
export const Credit = styled.p`
  ${({ theme }) => css`
    margin-top: 0.8rem;
    font-size: 1.1rem;
    text-align: center;
    color: ${theme.colors.textMuted};
  `}
`;

/* Entrada do montador: botão de contorno menta e texto navy,
   no mesmo tratamento do "Enviar foto" do painel do perfil. */
export const BuildButton = styled.button<{ $active: boolean }>`
  ${({ theme, $active }) => css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.8rem;
    width: 100%;
    min-height: 4.8rem;
    margin-bottom: 1.4rem;
    padding: 0 1.6rem;
    border-radius: 1.2rem;
    border: 0.2rem solid ${theme.colors.mintStrong};
    background: ${$active ? theme.colors.mintSoft : theme.colors.surface};
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-size: 1.5rem;
    font-weight: ${theme.font.weight.bold};
    cursor: pointer;

    &:hover {
      background: ${theme.colors.mintSoft};
    }

    &:focus-visible {
      outline: 0.3rem solid ${theme.colors.focusRing};
      outline-offset: 0.2rem;
    }
  `}
`;

/* Modo montador: prévia grande no topo e uma linha por peça. */
export const Builder = styled.div`
  display: flex;
  flex-direction: column;
`;

export const BackLink = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    align-self: flex-start;
    padding: 0.4rem 0;
    border: none;
    background: none;
    color: ${theme.colors.mintDark};
    font: inherit;
    font-size: 1.4rem;
    font-weight: ${theme.font.weight.semibold};
    cursor: pointer;

    &:hover {
      text-decoration: underline;
    }

    &:focus-visible {
      outline: 0.2rem solid ${theme.colors.mintDark};
      outline-offset: 0.2rem;
    }
  `}
`;

export const BuilderPreviewWrap = styled.div`
  display: flex;
  justify-content: center;
  padding: 0.6rem 0 1.4rem;
`;

export const BuilderPreview = styled.img`
  width: 15rem;
  height: 15rem;
  border-radius: 50%;
  object-fit: cover;
  /* Fundo dos avatares padrão do produto, enquanto a imagem carrega. */
  background: #eafbf3;
`;

export const BuilderRow = styled.div`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 1.2rem;
    padding: 0.7rem 0;
    border-top: 0.1rem solid ${theme.colors.border};

    &:first-child {
      border-top: none;
    }
  `}
`;

export const RowLabel = styled.span`
  ${({ theme }) => css`
    flex: 0 0 10.5rem;
    font-size: 1.35rem;
    font-weight: ${theme.font.weight.semibold};
    color: ${theme.colors.textMuted};
  `}
`;

export const CycleControl = styled.div`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex: 1;
`;

/* Setas das categorias do montador: só o glifo, em navy e
   maior, sem círculo desenhado. A área de toque continua
   generosa (4.4rem) e o fundo menta suave aparece só no
   hover/toque, como feedback discreto. */
export const CycleButton = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: 4.4rem;
    height: 4.4rem;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: ${theme.colors.navy};
    font-size: 1.9rem;
    cursor: pointer;
    transition: ${theme.transitions.fast};

    &:hover {
      background: ${theme.colors.mintSoft};
    }

    &:active {
      background: ${theme.colors.mintSoft};
    }

    &:focus-visible {
      outline: 0.2rem solid ${theme.colors.mintDark};
      outline-offset: 0.2rem;
    }
  `}
`;

export const CycleValue = styled.span`
  ${({ theme }) => css`
    flex: 1;
    text-align: center;
    font-size: 1.4rem;
    font-weight: ${theme.font.weight.semibold};
    color: ${theme.colors.navy};
  `}
`;

export const DotsRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.8rem;
  flex: 1;
`;

export const ColorDot = styled.button<{ $color: string; $selected: boolean }>`
  ${({ theme, $color, $selected }) => css`
    width: 2.6rem;
    height: 2.6rem;
    padding: 0;
    border-radius: 50%;
    border: 0.1rem solid ${theme.colors.border};
    background: #${$color};
    cursor: pointer;

    ${
      $selected &&
      css`
        box-shadow:
          0 0 0 0.3rem ${theme.colors.surface},
          0 0 0 0.55rem ${theme.colors.mintStrong};
      `
    }

    &:focus-visible {
      outline: 0.2rem solid ${theme.colors.mintDark};
      outline-offset: 0.2rem;
    }
  `}
`;

/* Confirmação do montador: o botão primário do produto. */
export const UseButton = styled.button`
  ${formButtonStyles}
  width: 100%;
  margin-top: 1.6rem;
  font-size: 1.6rem;
`;
