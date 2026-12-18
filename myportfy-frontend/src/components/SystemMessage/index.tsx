import * as Styled from "./styles";

type MessageProps = {
  isSuccess: boolean;
  text: string;
  onClose?: () => void;
};

export const Message = ({ isSuccess, text, onClose }: MessageProps) => {
  if (!text) {
    return null;
  }

  return (
    <Styled.MessageContainer>
      <Styled.MessageWrapper
        $isSuccess={isSuccess}
        role={isSuccess ? "status" : "alert"}
        aria-live={isSuccess ? "polite" : "assertive"}
      >
        <Styled.DivIcon aria-hidden="true">
          {isSuccess ? <Styled.Success /> : <Styled.Error />}
        </Styled.DivIcon>
        <Styled.MessageDiv>
          <Styled.MessageText>{text}</Styled.MessageText>
          <Styled.LoadingBar aria-hidden="true" />
        </Styled.MessageDiv>
        {onClose && (
          <Styled.CloseButton
            type="button"
            aria-label="Fechar mensagem"
            onClick={onClose}
          >
            ×
          </Styled.CloseButton>
        )}
      </Styled.MessageWrapper>
    </Styled.MessageContainer>
  );
};
