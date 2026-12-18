import * as Styled from "./styles";

type LoadingProps = {
  message?: string;
};

/**
 * Carregamento simples, como o antigo: spinner e texto centralizados,
 * sem card, logo ou skeleton.
 */
export const Loading = ({ message = "Carregando..." }: LoadingProps) => (
  <Styled.LoadingContainer
    role="status"
    aria-live="polite"
    aria-label={message}
  >
    <Styled.Spinner aria-hidden="true" />
    <Styled.LoadingText>{message}</Styled.LoadingText>
  </Styled.LoadingContainer>
);
