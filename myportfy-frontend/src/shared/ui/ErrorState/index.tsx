import serverDownArt from '../../../assets/images/server-down.svg';
import serverDownArtDark from '../../../assets/images/server-down-dark.svg';
import { useThemedArt } from '../ThemedArt';
import * as Styled from './styles';

type ErrorStateProps = {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
};

/**
 * Estado de erro amigável (#1054): as telas de "não foi
 * possível carregar" estavam peladas, só com o texto.
 * Ilustração "Server down" conforme o tema + mensagem +
 * botão de tentar de novo de verdade (refetch de quem
 * chamou), no lugar do botãozinho sem estilo.
 */
export const ErrorState = ({
  message,
  onRetry,
  retryLabel = 'Tentar novamente',
}: ErrorStateProps) => {
  const illustration = useThemedArt(serverDownArt, serverDownArtDark);
  return (
    <Styled.Box role="alert">
      <Styled.Illustration src={illustration} alt="" aria-hidden="true" />
      <Styled.Message>{message}</Styled.Message>
      {onRetry && (
        <Styled.RetryButton type="button" onClick={onRetry}>
          {retryLabel}
        </Styled.RetryButton>
      )}
    </Styled.Box>
  );
};
