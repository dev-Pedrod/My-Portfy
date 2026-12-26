// assets
import LogoMP from '../../../assets/images/logo.svg';

// styles
import * as Styled from './styles';

type LoadingProps = {
  message?: string;
};

/**
 * Tela de carregamento original (branch master): logo com barra
 * animada, sem card, spinner ou skeleton. A mensagem é só para
 * leitores de tela.
 */
export const Loading = ({ message = 'Carregando...' }: LoadingProps) => {
  return (
    <Styled.LoadingContainer
      role="status"
      aria-live="polite"
      aria-label={message}
    >
      <Styled.LoadingWrapper>
        <Styled.Logo src={LogoMP} alt="" />
        <Styled.LoadingBar aria-hidden="true" />
      </Styled.LoadingWrapper>
    </Styled.LoadingContainer>
  );
};
