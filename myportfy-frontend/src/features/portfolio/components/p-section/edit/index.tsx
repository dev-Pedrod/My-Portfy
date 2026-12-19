
// styles
import * as Styled from "./styles";

// components
import {TextComponent} from "../../../../../shared/ui/TextComponent";

type SectionEditProps = {
  isOpen: boolean,
  toggle: () => void
}

export const SectionEdit = ({isOpen, toggle}: SectionEditProps) => {

  return (
    <Styled.Container $isOpen={isOpen}>
      <Styled.Header>
        <TextComponent>Editar seção</TextComponent>
        <Styled.HeaderBtnIcon onClick={() => toggle()}>
          <Styled.CloseIcon/>
        </Styled.HeaderBtnIcon>
      </Styled.Header>
      <Styled.Wrapper>

      </Styled.Wrapper>
    </Styled.Container>
  );
};
