import styled, { css } from 'styled-components';
import { AiOutlineLoading3Quarters } from 'react-icons/ai';

export const Spinner = styled(AiOutlineLoading3Quarters)`
  animation: loop 1s infinite linear;

  @keyframes loop {
    from {
      transform: rotate(0deg);
    }
    to {
      transform: rotate(360deg);
    }
  }
`;

export const Section = styled.section<{ $column?: boolean }>`
  ${({ theme, $column }) => css`
    border-top: 0.1rem solid ${theme.colors.border};
    padding: 1.6rem 2rem 2rem;
    display: flex;
    flex-direction: column;
    gap: 1.2rem;
    min-width: 0;

    /* Detalhe no mobile full-bleed (#673): respiro interno 1.6rem. */
    @media (max-width: 820px) {
      padding: 1.6rem 1.6rem 2rem;
    }

    ${
      $column &&
      css`
        /* Coluna do post aberto no PC (#1109): a seção ocupa o resto
         da coluna e NÃO rola — quem rola é a lista de comentários
         (CommentsScroll); a divisória (border-top) fica fixa no
         topo da área de rolagem e o respiro lateral passa para os
         filhos, para a barra de rolagem encostar na borda. */
        flex: 1;
        min-height: 0;
        padding: 1.6rem 0 0;
        gap: 0;
      `
    }
  `}
`;

/**
 * Raiz da seção na coluna do post aberto no PC (#1109): empilha a
 * seção rolável e o composer ancorado no rodapé da coluna.
 */
export const ColumnRoot = styled.div`
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
`;

/**
 * Área que rola na coluna (#1109): só a lista de comentários, com
 * barra de rolagem fina VISÍVEL ao lado (pedido do João nesta
 * issue, substituindo o "sem barra" da #1108 no PC).
 */
export const CommentsScroll = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    gap: 1.2rem;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 0.2rem 2rem 2rem;
    scrollbar-width: thin;
    scrollbar-color: color-mix(
        in srgb,
        ${theme.colors.textMuted} 45%,
        transparent
      )
      transparent;

    &::-webkit-scrollbar {
      width: 0.8rem;
    }

    &::-webkit-scrollbar-thumb {
      border-radius: 999px;
      background: color-mix(
        in srgb,
        ${theme.colors.textMuted} 45%,
        transparent
      );
    }

    &::-webkit-scrollbar-track {
      background: transparent;
    }
  `}
`;

/** Composer ancorado no rodapé da coluna do post aberto no PC (#1109). */
export const ColumnComposer = styled.div`
  ${({ theme }) => css`
    flex: none;
    padding: 1.2rem 2rem 1.6rem;
    background: ${theme.colors.surface};
  `}
`;
export const ComposerBar = styled.form`
  ${({ theme }) => css`
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    width: 100%;
    min-width: 0;
    padding: 0.8rem;
    border: 0.1rem solid ${theme.colors.border};
    border-radius: 1.6rem;
    background: ${theme.colors.surface};
    &:focus-within {
      border-color: ${theme.colors.textMuted};
    }
  `}
`;
export const ComposerRow = styled.div`
  display: flex;
  align-items: flex-end;
  gap: 0.4rem;
  min-width: 0;
`;
/** Aviso de e-mail não confirmado sob a linha do composer (#1068). */
export const EmailNoticeWrap = styled.div`
  margin-top: 0.2rem;
`;
export const SendButton = styled.button`
  ${({ theme }) => css`
    flex: 0 0 auto;
    width: 4rem;
    height: 4rem;
    border: none;
    border-radius: 50%;
    background: ${theme.colors.mintStrong};
    color: ${theme.colors.navy};
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    &:hover:not(:disabled) {
      background: ${theme.colors.mint};
    }
    &:disabled {
      background: ${theme.colors.disabledBackground};
      color: ${theme.colors.disabledText};
      cursor: default;
    }
  `}
`;
export const StickyComposer = styled.div`
  ${({ theme }) => css`
    position: sticky;
    bottom: 0;
    z-index: 2;
    margin: 0 -2rem -2rem;
    padding: 1rem 2rem 2rem;
    background: ${theme.colors.background};

    /* Cola nas bordas acompanhando o respiro de 1.6rem da seção. */
    @media (max-width: 820px) {
      margin: 0 -1.6rem -2rem;
      padding: 1rem 1.6rem 2rem;
    }
  `}
`;
export const Ghost = styled.button`
  ${({ theme }) => css`
    min-height: 4.4rem;
    padding: 0 0.8rem;
    border: none;
    border-radius: ${theme.radii.pill};
    background: transparent;
    color: ${theme.colors.textMuted};
    font-size: 1.35rem;
    font-weight: ${theme.font.weight.bold};
    cursor: pointer;
    &:hover {
      background: ${theme.colors.surfaceMuted};
      color: ${theme.colors.navy};
    }
  `}
`;
export const CommentItem = styled.div<{ $highlight?: boolean }>`
  ${({ theme, $highlight }) => css`
    display: flex;
    gap: 0.8rem;
    min-width: 0;
    margin-left: 2rem;
    border-radius: 1.2rem;
    ${
      $highlight
        ? `background: ${theme.colors.mintSoft}; outline: 0.2rem solid ${theme.colors.mintStrong}; outline-offset: 0.4rem;`
        : ''
    }
  `}
`;
export const AvatarColumn = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: 0 0 auto;
`;
export const Avatar = styled.img<{ $small?: boolean }>`
  ${({ theme, $small }) => css`
    width: ${$small ? '2.8rem' : '3.2rem'};
    height: ${$small ? '2.8rem' : '3.2rem'};
    border-radius: 50%;
    object-fit: cover;
    background: ${theme.colors.mintSoft};
    flex: 0 0 auto;
  `}
`;
export const ThreadLine = styled.span`
  ${({ theme }) => css`
    flex: 1;
    width: 0.2rem;
    min-height: 1.2rem;
    margin-top: 0.4rem;
    border-radius: ${theme.radii.pill};
    background: ${theme.colors.border};
  `}
`;
export const CommentMain = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
`;
export const Bubble = styled.div`
  ${({ theme }) => css`
    padding: 0.8rem 1.2rem;
    border-radius: 0 1.2rem 1.2rem 1.2rem;
    /* Um degrau só abaixo da superfície do post ('surfaceSunken'),
       como a prévia do feed (#934): no escuro o fundo da página
       (#0D1220) ficava quase preto sobre a div (#161E30) — #975.
       Raiz e resposta usam esta mesma bolha (CommentBody). */
    background: ${theme.colors.surfaceSunken};
    min-width: 0;
    overflow-wrap: anywhere;
    align-self: flex-start;
    max-width: 100%;
  `}
`;
export const Replies = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin-top: 0.8rem;
  min-width: 0;
`;
export const ReplyItem = styled.div<{ $highlight?: boolean }>`
  ${({ theme, $highlight }) => css`
    display: flex;
    gap: 0.8rem;
    min-width: 0;
    border-radius: 1.2rem;
    ${
      $highlight
        ? `background: ${theme.colors.mintSoft}; outline: 0.2rem solid ${theme.colors.mintStrong}; outline-offset: 0.4rem;`
        : ''
    }
  `}
`;
export const ReplyButton = styled.button<{ $active?: boolean }>`
  ${({ theme, $active }) => css`
    min-height: 3.6rem;
    padding: 0 0.8rem;
    border: none;
    border-radius: ${theme.radii.pill};
    background: ${$active ? theme.colors.surfaceMuted : 'transparent'};
    color: ${$active ? theme.colors.navy : theme.colors.textMuted};
    font-size: 1.35rem;
    font-weight: ${theme.font.weight.medium};
    white-space: nowrap;
    cursor: pointer;
    @media ${theme.media.lteMedium} {
      padding: 0 0.6rem;
    }
    &:hover {
      background: ${theme.colors.surfaceMuted};
      color: ${theme.colors.navy};
    }
  `}
`;

/**
 * Controle do fio do comentário removido (#639, #1011): sem a linha
 * de ações, o placeholder sustenta as respostas por este botão —
 * "Respostas (N)" recolhido, "Ocultar respostas" aberto, com o
 * estado no aria (aria-expanded/aria-label). Cinza neutro e discreto
 * como o Responder, para não destacar o placeholder.
 */
export const ThreadToggle = styled.button`
  ${({ theme }) => css`
    min-height: 3.6rem;
    padding: 0 0.6rem;
    border: none;
    border-radius: ${theme.radii.pill};
    background: transparent;
    color: ${theme.colors.textMuted};
    font-size: 1.35rem;
    font-weight: ${theme.font.weight.medium};
    white-space: nowrap;
    cursor: pointer;
    &:hover {
      background: ${theme.colors.surfaceMuted};
      color: ${theme.colors.navy};
    }
  `}
`;
export const IconAction = styled.button<{ $danger?: boolean }>`
  ${({ theme, $danger }) => css`
    flex: 0 0 auto;
    width: 3.6rem;
    height: 3.6rem;
    @media ${theme.media.lteMedium} {
      width: 3.2rem;
    }
    border: none;
    border-radius: 50%;
    background: transparent;
    color: ${theme.colors.textMuted};
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    &:hover {
      background: ${theme.colors.mintSoft};
      color: ${$danger ? theme.colors.crimson : theme.colors.navy};
    }
  `}
`;
export const ReplyContext = styled.p`
  ${({ theme }) => css`
    padding: 0.2rem 0.4rem 0;
    font-size: 1.3rem;
    color: ${theme.colors.textMuted};
    a {
      color: ${theme.colors.navy};
      font-weight: ${theme.font.weight.semibold};
    }
  `}
`;

/** Faixa "Respondendo a" sobre o composer principal, com o cancelar. */
export const ReplyBanner = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
`;

export const ReplyCancelButton = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: center;
    width: 2.8rem;
    height: 2.8rem;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: ${theme.colors.textMuted};
    cursor: pointer;

    &:hover {
      color: ${theme.colors.navy};
    }
  `}
`;

/**
 * Linha de contexto da resposta (#651): "Respondendo a @usuario"
 * acima do texto; o clique rola até o comentário respondido e o
 * destaca. Discreta, em cinza — o @ em navy semibold, como na faixa
 * do composer.
 */
export const ReplyContextLine = styled.button`
  ${({ theme }) => css`
    display: block;
    margin: 0.2rem 0 0.2rem;
    padding: 0.2rem 0.4rem;
    margin-left: -0.4rem;
    border: none;
    border-radius: 0.8rem;
    background: none;
    font: inherit;
    font-size: 1.3rem;
    text-align: left;
    color: ${theme.colors.textMuted};
    cursor: pointer;
    span {
      color: ${theme.colors.navy};
      font-weight: ${theme.font.weight.semibold};
    }
    &:hover {
      background: ${theme.colors.surfaceMuted};
    }
  `}
`;
export const Author = styled.p`
  ${({ theme }) => css`
    font-family: ${theme.font.family.heading};
    font-size: 1.4rem;
    font-weight: ${theme.font.weight.bold};
    color: ${theme.colors.navy};
    span {
      color: ${theme.colors.textMuted};
      font-weight: 400;
      font-size: 1.25rem;
    }
    time {
      color: ${theme.colors.textMuted};
      font-weight: 400;
      font-size: 1.3rem;
      font-family: ${theme.font.family.body};
    }
  `}
`;
export const Body = styled.p`
  ${({ theme }) => css`
    margin-top: 0.4rem;
    font-size: 1.45rem;
    line-height: 1.5;
    color: ${theme.colors.text};
    white-space: pre-line;
    word-break: break-word;
  `}
`;
export const Actions = styled.div<{ $column?: boolean }>`
  ${({ theme, $column }) => css`
    display: flex;
    gap: 0.4rem;
    flex-wrap: nowrap;
    align-items: center;
    margin-top: 0.4rem;
    min-width: 0;
    @media ${theme.media.lteMedium} {
      gap: 0.2rem;
    }
    ${
      $column &&
      css`
        /* Ordenação no topo da coluna do post aberto no PC (#1109):
         fixa (fora da área que rola), com o respiro lateral da
         seção, que no modo coluna mora nos filhos. */
        flex: none;
        margin-top: 0;
        margin-bottom: 1.2rem;
        padding: 0 2rem;
      `
    }
  `}
`;
export const Message = styled.p`
  ${({ theme }) => css`
    font-size: 1.4rem;
    color: ${theme.colors.textMuted};
  `}
`;

export const CommentImage = styled.img`
  /* Tamanho de exibição do comentário: nunca estoura o card/feed. */
  max-width: min(100%, 36rem);
  width: auto;
  height: auto;
  max-height: 32rem;
  margin-top: 0.8rem;
  border-radius: 1.2rem;
  object-fit: contain;
  display: block;
`;

export const AttachmentPreview = styled.div`
  ${({ theme }) => css`
    position: relative;
    align-self: flex-start;
    max-width: min(100%, 36rem);
    min-width: 0;
    img {
      display: block;
      max-width: 100%;
      width: auto;
      height: auto;
      max-height: 24rem;
      border-radius: 1.2rem;
      object-fit: contain;
      border: 0.1rem solid ${theme.colors.border};
    }
    span {
      display: block;
      margin-top: 0.4rem;
      font-size: 1.25rem;
      color: ${theme.colors.textMuted};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  `}
`;

export const FileLabel = styled.label`
  ${({ theme }) => css`
    display: inline-flex;
    flex: 0 0 auto;
    width: 4rem;
    height: 4rem;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    cursor: pointer;
    font-size: 1.8rem;
    color: ${theme.colors.textMuted};
    &:hover {
      background: ${theme.colors.mintSoft};
      color: ${theme.colors.mintDark};
    }
    input {
      display: none;
    }
  `}
`;

export const HiddenNotice = styled.p`
  ${({ theme }) => css`
    margin: 0.8rem 0 0;
    padding: 0.8rem 1.2rem;
    border-radius: 1rem;
    background: ${theme.colors.mintSoft};
    color: ${theme.colors.navy};
    font-size: 1.35rem;
    line-height: 1.5;
  `}
`;
