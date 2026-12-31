import styled, { css } from 'styled-components';

export const Overlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2.4rem;
  background: ${({ theme }) => theme.colors.overlayStrong};

  @media (max-width: 820px) {
    padding: 0;
  }
`;

export const Dialog = styled.div<{ $wide?: boolean }>`
  ${({ theme, $wide }) => css`
    position: relative;
    width: min(72rem, 100%);
    max-height: calc(100dvh - 4.8rem);
    overflow-y: auto;
    border-radius: 2rem;
    background: ${theme.colors.surface};
    box-shadow: ${theme.shadows.cardHover};

    @media (max-width: 820px) {
      width: 100%;
      /* 100% do overlay, que acompanha a viewport visual (teclado). */
      height: 100%;
      max-height: 100%;
      border-radius: 0;
    }

    ${
      $wide &&
      css`
        /* Post aberto em duas colunas no PC (#1109): modal de
         tamanho FIXO — o mesmo para foto alta, larga ou quadrada,
         e de um post para o outro. Nada rola aqui dentro: quem
         rola é a lista de comentários da coluna. Só acima de
         821px; no celular o diálogo é o de sempre. */
        @media (min-width: 821px) {
          display: flex;
          flex-direction: column;
          width: min(118rem, 100%);
          height: min(86rem, calc(100dvh - 4.8rem));
          max-height: calc(100dvh - 4.8rem);
          overflow: hidden;
        }
      `
    }
  `}
`;

/**
 * Barra superior própria da tela de publicação (proposta de
 * 2026-12-28, do formato que o João aprovou no protótipo do
 * recorte único): seta de voltar à esquerda + "Publicação".
 * Substitui o X flutuante solto no canto: a tela ganha o
 * enquadre de uma tela de verdade, e a barra acompanha a
 * rolagem (sticky) com os comentários.
 */
export const TopBar = styled.div`
  ${({ theme }) => css`
    position: sticky;
    top: 0;
    z-index: 3;
    display: flex;
    align-items: center;
    gap: 0.8rem;
    /* Emenda da #1108 (decisão de João, 2026-12-29): a barra é
       colada no topo e nas laterais da tela, SEM padding — o
       respiro de 10px × 14px do protótipo da #1037 fazia a barra
       parecer flutuando dentro do diálogo. Com o botão Voltar de
       4.5rem e a divisória de 1px, a altura total é 46px. Fundo e
       divisória pelos tokens do produto, para a barra acompanhar
       o tema escuro. */
    padding: 0;
    background: ${theme.colors.surface};
    border-bottom: 0.1rem solid ${theme.colors.border};

    /* No PC a barra não aparece (decisão de João, 2026-12-28):
       lá quem fecha é o X no canto, igual ao do formulário de
       publicação. A barra é o padrão do celular. */
    @media (min-width: 821px) {
      display: none;
    }
  `}
`;

/**
 * X de fechar do PC (>=821px): simples, no canto superior
 * direito do cartão, igual ao X do formulário de publicação.
 * No celular fica escondido — lá vale a barra com a seta.
 */
export const CloseButton = styled.button`
  ${({ theme }) => css`
    display: none;

    @media (min-width: 821px) {
      display: inline-flex;
      position: absolute;
      top: 1.2rem;
      right: 1.2rem;
      z-index: 4;
      align-items: center;
      justify-content: center;
      width: 4rem;
      height: 4rem;
      border: 0;
      border-radius: 50%;
      background: transparent;
      color: ${theme.colors.navy};
      cursor: pointer;

      &:hover {
        background: ${theme.colors.mintSoft};
      }

      &:focus-visible {
        outline: 0.2rem solid ${theme.colors.focusRing};
        outline-offset: 0.1rem;
      }
    }
  `}
`;

/**
 * Bloco lateral da barra (64px no protótipo): o da esquerda
 * segura a seta; o da direita fica VAZIO e equilibra a barra
 * para o título ficar no centro de verdade.
 */
export const BarSide = styled.div`
  min-width: 6.4rem;
  display: flex;
  align-items: center;
`;

export const BackButton = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    /* 4.5rem: o maior alvo de toque que cabe na barra de 46px
       da #1108 (acima do mínimo de 44px do mobile). */
    width: 4.5rem;
    height: 4.5rem;
    flex-shrink: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: ${theme.colors.navy};
    cursor: pointer;

    &:hover {
      background: ${theme.colors.mintSoft};
    }

    &:focus-visible {
      outline: 0.2rem solid ${theme.colors.focusRing};
      outline-offset: 0.1rem;
    }
  `}
`;

export const BarTitle = styled.span`
  ${({ theme }) => css`
    flex: 1;
    text-align: center;
    font-family: ${theme.font.family.heading};
    /* 1,02rem na raiz de 16px do protótipo = 16,3px. */
    font-size: 1.6rem;
    font-weight: 700;
    color: ${theme.colors.navy};

    /* No celular, sem negrito (decisão de João, 2026-12-28):
       o "Publicação" da barra fica em peso normal. */
    @media (max-width: 820px) {
      font-weight: 400;
    }
  `}
`;

/**
 * Post aberto como PÁGINA no celular (#1156, direção aprovada pelo
 * João em 2026-12-30): até 820px o detalhe não é mais um diálogo
 * fixo por cima do feed — ele entra no fluxo do documento e quem
 * rola é a JANELA, igual ao feed. Com isso as barras do app (a
 * navbar superior e o menu inferior, renderizados aqui dentro
 * como em qualquer página) recolhem e voltam pela régua comum da
 * #758, a foto sobe junto com a página e a barra de endereço do
 * navegador acompanha a rolagem de verdade. O fundo (a página de
 * onde o post abriu) sai de cena via display:none enquanto a
 * página do post vive — estado e posição dele são restaurados ao
 * fechar (efeito no index.tsx). No PC (≥821px) nada muda: segue o
 * modal de sempre.
 */
export const PageShell = styled.div`
  position: relative;
  min-height: 100dvh;
  background: ${({ theme }) => theme.colors.background};
`;

export const Message = styled.p`
  ${({ theme }) => css`
    padding: 4.8rem 2.4rem;
    color: ${theme.colors.navy};
    font-family: ${theme.font.family.body};
    font-size: ${theme.font.sizes.medium};
    text-align: center;
  `}
`;
