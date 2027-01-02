import styled, { css, keyframes } from 'styled-components';

import { FormButton } from './styles';

/**
 * Estilos do cadastro em etapas (#586): indicador de etapas, chips
 * de gênero, nascimento segmentado, senha animada e a tela de
 * sucesso com confetes.
 */

const pop = keyframes`
  0% { transform: scale(0.6); }
  60% { transform: scale(1.25); }
  100% { transform: scale(1); }
`;

const slideIn = keyframes`
  from { opacity: 0; transform: translateX(1.6rem); }
  to { opacity: 1; transform: translateX(0); }
`;

const confettiFall = keyframes`
  0% { transform: translateY(-10%) rotate(0deg); opacity: 1; }
  85% { opacity: 1; }
  100% { transform: translateY(34rem) rotate(560deg); opacity: 0; }
`;

export const StepSlide = styled.div`
  animation: ${slideIn} 0.28s ease;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

export const StepsBar = styled.ol`
  ${() => css`
    display: flex;
    align-items: flex-start;
    list-style: none;
    margin: 0 0 1.6rem;
    padding: 0;
  `}
`;

export const StepItem = styled.li<{ $state: 'done' | 'current' | 'todo' }>`
  ${({ theme, $state }) => css`
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    position: relative;

    /* Linha que liga as etapas: pinta de menta ao avançar. */
    &::before {
      content: '';
      position: absolute;
      top: 1.7rem;
      left: calc(-50% + 2rem);
      width: calc(100% - 4rem);
      height: 0.3rem;
      border-radius: ${theme.radii.pill};
      background: ${
        $state === 'todo' ? theme.colors.border : theme.colors.mintStrong
      };
    }

    &:first-child::before {
      content: none;
    }
  `}
`;

export const StepIcon = styled.span<{ $state: 'done' | 'current' | 'todo' }>`
  ${({ theme, $state }) => css`
    display: flex;
    align-items: center;
    justify-content: center;
    width: 3.4rem;
    height: 3.4rem;
    border-radius: 50%;
    font-size: 1.6rem;
    background: ${
      $state === 'todo' ? theme.colors.surfaceMuted : theme.colors.mint
    };
    color: ${theme.colors.navy};
    border: 0.2rem solid
      ${$state === 'todo' ? theme.colors.border : theme.colors.mintStrong};
    z-index: 1;
  `}
`;

export const GenderChips = styled.div`
  display: flex;
  gap: 0.8rem;
  margin-bottom: 0.8rem;
`;

export const GenderChip = styled.button<{ $selected: boolean }>`
  ${({ theme, $selected }) => css`
    flex: 1 1 0;
    min-width: 0;
    min-height: 4.4rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    padding: 0.8rem 0.6rem;
    border-radius: 1.2rem;
    border: 0.2rem solid
      ${$selected ? theme.colors.mintStrong : theme.colors.border};
    background: ${$selected ? theme.colors.mintSoft : theme.colors.surface};
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.body};
    font-size: 1.3rem;
    font-weight: ${theme.font.weight.normal};
    white-space: nowrap;
    cursor: pointer;
    transition: ${theme.transitions.fast};

    &:hover {
      border-color: ${theme.colors.mintStrong};
    }
  `}
`;

export const Expandable = styled.div<{ $open: boolean }>`
  display: grid;
  grid-template-rows: ${({ $open }) => ($open ? '1fr' : '0fr')};
  opacity: ${({ $open }) => ($open ? 1 : 0)};
  transition:
    grid-template-rows 0.25s ease,
    opacity 0.25s ease;

  > div {
    overflow: hidden;
    min-height: 0;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

export const BirthRow = styled.div`
  display: flex;
  align-items: center;
  gap: 0.8rem;
  margin-bottom: 0.8rem;

  span {
    font-size: 1.8rem;
    font-weight: 700;
  }
`;

export const BirthInput = styled.input<{ $wide?: boolean }>`
  ${({ theme, $wide }) => css`
    width: 100%;
    min-width: 0;
    flex: ${$wide ? '1.4' : '1'};
    min-height: 4.4rem;
    padding: 0 0.8rem;
    border: 0.2rem solid ${theme.colors.border};
    border-radius: 1.2rem;
    background: ${theme.colors.surface};
    color: ${theme.colors.navy};
    font-size: 1.6rem;
    text-align: center;

    &:focus {
      outline: none;
      border-color: ${theme.colors.mintStrong};
    }
  `}
`;

export const BirthPreview = styled.p`
  ${({ theme }) => css`
    min-height: 1.6rem;
    margin-bottom: 0.4rem;
    font-size: 1.3rem;
    font-weight: ${theme.font.weight.semibold};
    color: ${theme.colors.mintDark};
    text-align: left;
  `}
`;

export const UsernamePrefix = styled.span`
  ${({ theme }) => css`
    padding-left: 1.2rem;
    font-size: 1.6rem;
    font-weight: ${theme.font.weight.bold};
    color: ${theme.colors.textMuted};
  `}
`;

export const PortfolioPreview = styled.p`
  ${({ theme }) => css`
    min-height: 1.6rem;
    margin-bottom: 0.4rem;
    font-size: 1.3rem;
    color: ${theme.colors.textMuted};
    text-align: left;

    strong {
      color: ${theme.colors.mintDark};
    }
  `}
`;

export const SummaryList = styled.dl`
  ${({ theme }) => css`
    display: grid;
    gap: 0.6rem;
    margin-bottom: 1.6rem;
    padding: 1.2rem 1.6rem;
    border-radius: 1.2rem;
    background: ${theme.colors.mintSoft};
    font-size: 1.4rem;

    div {
      display: flex;
      gap: 0.8rem;
      min-width: 0;
    }

    dt {
      flex: none;
      font-weight: ${theme.font.weight.bold};
      color: ${theme.colors.navy};
    }

    dd {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  `}
`;

export const StrengthBar = styled.div`
  display: flex;
  gap: 0.6rem;
  margin: 0.4rem 0 0.8rem;
`;

export const StrengthSegment = styled.span<{
  $index: number;
  $lit: boolean;
}>`
  ${({ theme, $index, $lit }) => css`
    flex: 1;
    height: 0.8rem;
    border-radius: 999px;
    background: ${
      $lit
        ? [
            theme.colors.strengthWeak,
            theme.colors.strengthFair,
            theme.colors.mintStrong,
            theme.colors.mintDark,
          ][$index]
        : theme.colors.strengthTrack
    };
    ${
      $lit &&
      css`
        animation: ${pop} 0.3s ease;
      `
    }

    @media (prefers-reduced-motion: reduce) {
      animation: none;
    }
  `}
`;

export const StrongText = styled.p`
  ${({ theme }) => css`
    min-height: 1.6rem;
    margin-bottom: 0.4rem;
    font-size: 1.35rem;
    font-weight: ${theme.font.weight.bold};
    color: ${theme.colors.mintDark};
    text-align: left;
  `}
`;

export const BackButton = styled.button`
  ${({ theme }) => css`
    min-height: 4.8rem;
    border-radius: 1.2rem;
    border: 0.2rem solid ${theme.colors.border};
    background: ${theme.colors.surface};
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.heading};
    font-size: 1.5rem;
    font-weight: ${theme.font.weight.bold};
    cursor: pointer;

    &:hover {
      border-color: ${theme.colors.mintStrong};
    }
  `}
`;

/* Pular a etapa opcional (avatar): ação discreta, sem competir
   com o Continuar. */
export const SkipButton = styled.button`
  ${({ theme }) => css`
    min-height: 4.8rem;
    border-radius: 1.2rem;
    border: 0.2rem solid transparent;
    background: transparent;
    color: ${theme.colors.textMuted};
    font-family: ${theme.font.family.heading};
    font-size: 1.5rem;
    font-weight: ${theme.font.weight.bold};
    text-decoration: underline;
    cursor: pointer;

    &:hover {
      color: ${theme.colors.navy};
      border-color: ${theme.colors.border};
    }
  `}
`;

export const StepNav = styled.div`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: 1.2rem;
    margin-top: 1.2rem;

    > button {
      flex: 1;
      /* Linha alinhada (pedido do João): Voltar, Pular e
         Continuar na mesma altura, a do maior deles (o
         Continuar, large = 5,2rem). Sem isto, Voltar e Pular
         ficavam nos 4,8rem deles contra os 5,2rem do Continuar. */
      height: ${theme.controls.large};
    }

    /* O FormButton carrega margin-top próprio fora da
       navegação (telas de auth); aqui dentro ele empurrava o
       Continuar para baixo e desalinhava a linha. */
    ${FormButton} {
      margin-top: 0;
    }

    /* Continuar um pouco menor na linha de navegação: o respiro
       lateral de 3rem do botão grande vira 2rem aqui, e é esse
       respiro que faz o conteúdo mínimo dele passar de 150px e
       espremer os vizinhos no celular. Fora da navegação (tela
       de sucesso) o FormButton segue intacto. */
    > ${FormButton} {
      padding: 0 2rem;
    }

    /* No celular, Voltar maior e Continuar um pouco menor
       (pedido do João na proposta da biblioteca de avatares):
       em partes iguais, o Voltar ficava um quadradinho de uns
       67px ao lado do Continuar. No desktop a linha já é larga
       e os botões ficam equivalentes, então a proporção nova
       vale só até 768px. */
    @media ${theme.media.lteMedium} {
      /* Linha mais enxuta no celular (pedido do João): a
         altura cai de 5,2rem para 4,4rem (controls.medium) e a
         fonte aperta um degrau, com os três botões na mesma
         altura de antes. O min-height entra junto porque
         Voltar e Pular nascem com min-height de 4,8rem, que
         venceria a altura nova. No desktop fica como está. */
      > button {
        height: ${theme.controls.medium};
        min-height: ${theme.controls.medium};
        font-size: 1.45rem;
      }

      > ${BackButton} {
        flex: 1.6;
      }

      > ${SkipButton} {
        flex: 0.75;
      }

      > ${FormButton} {
        flex: 1.15;
      }
    }
  `}
`;

export const PulseWrap = styled.div<{ $pulse: boolean }>`
  ${({ theme, $pulse }) =>
    $pulse &&
    css`
      button[type='submit'] {
        /* O anel pulsa nas cores do tema vigente (#909): os
           keyframes nascem aqui dentro porque em nível de módulo
           eles liam os tokens do tema claro mesmo no escuro. */
        animation: ${keyframes`
          0% { box-shadow: 0 0 0 0 ${theme.colors.pulseMint}; }
          70% { box-shadow: 0 0 0 1rem ${theme.colors.pulseMintFade}; }
          100% { box-shadow: 0 0 0 0 ${theme.colors.pulseMintFade}; }
        `}
          1.6s ease-out infinite;
      }

      @media (prefers-reduced-motion: reduce) {
        button[type='submit'] {
          animation: none;
        }
      }
    `}
`;

/* Ilustração da tela de sucesso (#1054): a tela estava pelada,
   só com o texto; entra o envelope das telas de conta, via
   useThemedArt no componente. */
export const SuccessIllustration = styled.img`
  display: block;
  width: min(22rem, 72%);
  height: auto;
  margin: 0 auto 1.6rem;
`;

export const SuccessBox = styled.div`
  position: relative;
  overflow: hidden;
  text-align: center;
  padding: 2.4rem 0.8rem;

  h2 {
    font-size: 2.4rem;
    font-weight: 800;
    margin-bottom: 0.8rem;
  }

  p {
    font-size: 1.5rem;
    margin-bottom: 2rem;
  }
`;

export const ConfettiPiece = styled.span<{
  $left: number;
  $delay: number;
  $color: string;
  $round?: boolean;
}>`
  ${({ $left, $delay, $color, $round }) => css`
    position: absolute;
    /* Nasce DENTRO da caixa: com top negativo e o overflow
       escondido da SuccessBox, as peças apareciam cortadas
       no topo (#1054). */
    top: 0.2rem;
    left: ${$left}%;
    width: 0.9rem;
    height: ${$round ? '0.9rem' : '1.4rem'};
    border-radius: ${$round ? '50%' : '0.2rem'};
    background: ${$color};
    animation: ${confettiFall} 2.6s ease-in ${$delay}s both;
    pointer-events: none;

    @media (prefers-reduced-motion: reduce) {
      display: none;
    }
  `}
`;
