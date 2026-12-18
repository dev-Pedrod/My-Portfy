
// assets
import LogoMP from '../../assets/images/logo.svg';

// styles
import * as Styled from './styles'

type LoadingProps = {
  message?: string;
}

/**
 * Estado de carregamento de página inteira: indicador centralizado
 * com spinner, texto acessível e skeleton, em vez de uma barra fina
 * sobre tela vazia.
 */
export const Loading = ({ message = "Carregando..." }: LoadingProps) => {
  return (
    <Styled.LoadingContainer role="status" aria-live="polite" aria-label={message}>
        <Styled.LoadingWrapper>
            <Styled.Logo src={LogoMP} alt=""/>
            <Styled.Spinner aria-hidden="true"/>
            <Styled.LoadingText>{message}</Styled.LoadingText>
            <Styled.Skeleton aria-hidden="true">
              <Styled.SkeletonBar $width="70%"/>
              <Styled.SkeletonBar $width="100%"/>
              <Styled.SkeletonBar $width="85%"/>
            </Styled.Skeleton>
        </Styled.LoadingWrapper>
    </Styled.LoadingContainer>
  )
}
