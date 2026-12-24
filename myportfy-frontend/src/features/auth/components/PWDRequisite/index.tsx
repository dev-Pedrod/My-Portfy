import * as Styled from './styles';

type PWDRequisiteProps = {
  capsLetterFlag: boolean;
  numberFlag: boolean;
  lengthFlag: boolean;
  specialCharFlag: boolean;
};

export const PWDRequisite = ({
  capsLetterFlag,
  numberFlag,
  lengthFlag,
  specialCharFlag,
}: PWDRequisiteProps) => {
  return (
    <Styled.PWDContainer aria-label="Requisitos da senha">
      <Styled.Flags $isValid={numberFlag}>Pelo menos um número;</Styled.Flags>
      <Styled.Flags $isValid={lengthFlag}>
        Pelo menos 8 caracteres;
      </Styled.Flags>
      <Styled.Flags $isValid={capsLetterFlag}>
        Pelo menos uma letra maiúscula;
      </Styled.Flags>
      <Styled.Flags $isValid={specialCharFlag}>
        Pelo menos um caractere especial;
      </Styled.Flags>
    </Styled.PWDContainer>
  );
};
