import styled, { css } from 'styled-components';
import { Link } from 'react-router-dom';

/** Perfil público social: identidade clara menta/navy. */
export const Page = styled.main`
  ${({ theme }) => css`
    max-width: 76rem;
    margin: 0 auto;
    padding: 2.4rem 1.6rem 6.4rem;
    color: ${theme.colors.text};
    font-family: ${theme.font.family.body};

    /* Mobile full-bleed (#673): sem padding lateral; as faixas e
       os títulos ganham o respiro interno de 1.6rem. */
    @media (max-width: 820px) {
      padding-left: 0;
      padding-right: 0;
    }
  `}
`;

export const Header = styled.section`
  ${({ theme }) => css`
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 1.6rem;
    padding: 2.4rem;
    background: ${theme.colors.surface};
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 1.6rem;

    @media (max-width: 820px) {
      padding: 2.4rem 1.6rem;
      border-left: none;
      border-right: none;
      border-radius: 0;
    }
  `}
`;

/**
 * Linha do topo do cabeçalho (#1107): foto à esquerda e a coluna
 * de identidade ao lado (nome, @ e contadores). Sem wrap: os
 * contadores nunca caem para baixo da foto — no celular as fontes
 * menores da coluna garantem a folga (regressão da #1045).
 */
export const TopRow = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 2rem;
  width: 100%;

  @media (max-width: 820px) {
    gap: 1.4rem;
  }
`;

/**
 * Botão de opções do perfil de terceiros (#1107): canto superior
 * direito do cartão, fora da linha de ações.
 */
export const OptionsCorner = styled.div`
  position: absolute;
  top: 1.2rem;
  right: 1.2rem;
`;

export const Tabs = styled.div`
  display: flex;
  gap: 1.6rem;
  margin-top: 1.6rem;
  border-bottom: 0.1rem solid ${({ theme }) => theme.colors.border};

  @media (max-width: 820px) {
    padding: 0 1.6rem;
  }
`;

export const TabButton = styled.button<{ $active?: boolean }>`
  ${({ theme, $active }) => css`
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
    cursor: pointer;
  `}
`;

export const Avatar = styled.img`
  width: 10rem;
  height: 10rem;
  border-radius: 50%;
  object-fit: cover;
  flex: none;

  /* No celular a foto desce um degrau para os três contadores
     caberem numa linha só ao lado dela (#1045). */
  @media (max-width: 820px) {
    width: 8rem;
    height: 8rem;
  }
`;

/**
 * Coluna ao lado da foto (#1107): nome, @ e contadores empilhados,
 * com fontes um degrau menores que as do desenho anterior (#1045)
 * para a coluna caber ao lado da foto também no celular.
 */
export const Identity = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding-top: 0.4rem;

    h1 {
      font-family: ${theme.font.family.heading};
      font-size: 2rem;
      color: ${theme.colors.navy};
      margin: 0;
      overflow-wrap: anywhere;
    }

    @media (max-width: 820px) {
      padding-top: 0.2rem;

      h1 {
        font-size: 1.7rem;
      }
    }
  `}
`;

export const Username = styled.p`
  ${({ theme }) => css`
    margin: 0.2rem 0 0;
    color: ${theme.colors.mintDark};
    font-weight: 700;
    font-size: 1.35rem;

    @media (max-width: 820px) {
      font-size: 1.25rem;
    }
  `}
`;

/**
 * Bio do perfil (#1045): respeita as quebras (pre-line) e, quando
 * passa de 3 linhas exibidas, é cortada no próprio texto com "…"
 * e o "Ver mais" em negrito inline (ver ProfileBio).
 */
export const Bio = styled.p`
  ${({ theme }) => css`
    /* Sem margem própria: quem espaça a bio das linhas acima é o
       gap do Header (#1107). */
    margin: 0;
    color: ${theme.colors.textMuted};
    overflow-wrap: anywhere;
    white-space: pre-line;
  `}
`;

/** Medidor invisível do corte da bio: mesma tipografia do Bio. */
export const BioMeasure = styled(Bio)`
  position: absolute;
  top: 0;
  left: 0;
  margin: 0;
  visibility: hidden;
  pointer-events: none;
`;

/** "Ver mais" da bio: texto em negrito no fluxo, sem cara de botão. */
export const BioMore = styled.button`
  ${({ theme }) => css`
    display: inline;
    padding: 0;
    border: none;
    background: none;
    cursor: pointer;
    font: inherit;
    font-weight: 700;
    color: ${theme.colors.navy};

    &:hover,
    &:focus-visible {
      text-decoration: underline;
    }
  `}
`;

export const Counters = styled.div`
  display: flex;
  flex-wrap: nowrap;
  gap: 1.6rem;
  min-width: 0;
  margin-top: 1rem;

  @media (max-width: 820px) {
    gap: 1rem;
    margin-top: 0.8rem;
  }
`;

export const Counter = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: baseline;
    gap: 0.5rem;
    padding: 0.4rem 0.2rem;
    border: none;
    background: none;
    cursor: pointer;
    font-family: ${theme.font.family.body};
    font-size: 1.35rem;
    color: ${theme.colors.textMuted};
    white-space: nowrap;

    strong {
      font-family: ${theme.font.family.heading};
      font-size: 1.5rem;
      color: ${theme.colors.navy};
    }

    &:hover,
    &:focus-visible {
      color: ${theme.colors.mintDark};
      text-decoration: underline;
    }

    /* Celular: texto menor para os três caberem ao lado da foto,
       na mesma linha, sem cair para baixo dela (#1107/#1045). */
    @media (max-width: 820px) {
      font-size: 1.15rem;

      strong {
        font-size: 1.35rem;
      }
    }
  `}
`;

/**
 * Ações do perfil de terceiros (Seguir e Ver portfólio), alinhadas
 * à esquerda na própria linha (#1107); o menu de opções mora no
 * canto superior direito do cartão (OptionsCorner).
 * O próprio perfil não tem linha de ações no cabeçalho desde a
 * #1045: Editar perfil/Configurações são as abas logo abaixo e o
 * Editar portfólio fica no cartão de perfil do feed.
 */
export const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem;
`;

export const PortfolioLink = styled(Link)`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    min-height: 4rem;
    padding: 0.8rem 1.8rem;
    border-radius: 999px;
    border: 0.1rem solid ${theme.colors.navy};
    background: transparent;
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-weight: 700;
    font-size: 1.5rem;
    text-decoration: none;

    &:hover,
    &:focus-visible {
      background: ${theme.colors.mintSoft};
      text-decoration: underline;
    }
  `}
`;

export const SectionTitle = styled.h2`
  ${({ theme }) => css`
    font-family: ${theme.font.family.heading};
    font-size: 2rem;
    color: ${theme.colors.navy};
    margin: 2.8rem 0 1.6rem;

    @media (max-width: 820px) {
      padding: 0 1.6rem;
    }
  `}
`;

export const PostList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
`;

export const Message = styled.p`
  ${({ theme }) => css`
    color: ${theme.colors.textMuted};
    font-size: 1.5rem;
    text-align: center;
    padding: 3.2rem 1.6rem;
  `}
`;

export const LoadMore = styled.button`
  ${({ theme }) => css`
    align-self: center;
    min-height: 4rem;
    padding: 0.8rem 2rem;
    border-radius: 999px;
    border: 0.1rem solid ${theme.colors.border};
    background: ${theme.colors.surface};
    color: ${theme.colors.navy};
    font-weight: 700;
    font-size: 1.4rem;
    cursor: pointer;

    &:hover:not(:disabled),
    &:focus-visible:not(:disabled) {
      background: ${theme.colors.mintSoft};
    }

    &:disabled {
      color: ${theme.colors.disabledText};
      cursor: wait;
    }
  `}
`;

export const ActivityList = styled.ul`
  ${({ theme }) => css`
    list-style: none;
    margin: 0;
    padding: 0;
    background: ${theme.colors.surface};
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 1.6rem;
    overflow: hidden;

    @media (max-width: 820px) {
      border-left: none;
      border-right: none;
      border-radius: 0;
    }
  `}
`;

export const ActivityPost = styled.div`
  flex-basis: 100%;
  min-width: 0;
`;

export const ActivityItem = styled.li`
  ${({ theme }) => css`
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 1.2rem;
    padding: 1.4rem 1.8rem;
    font-size: 1.5rem;

    & + & {
      border-top: 0.1rem solid ${theme.colors.border};
    }

    svg {
      flex: none;
      color: ${theme.colors.mintDark};
      font-size: 1.8rem;
    }

    a {
      color: ${theme.colors.navy};
      font-weight: 700;
      text-decoration: none;
      overflow-wrap: anywhere;
    }

    a:hover,
    a:focus-visible {
      text-decoration: underline;
    }

    small {
      display: block;
      color: ${theme.colors.textMuted};
      font-size: 1.3rem;
    }
  `}
`;
