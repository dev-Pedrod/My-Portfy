// styles
import * as Styled from "./styles";

// components
import { TextComponent } from '../../../shared/ui/TextComponent';
import { PostModal } from '../PostModal';

// context
import { useAuth } from "../../../features/auth/hooks/useAuth";
import { resolveAvatarUrl } from "../../../shared/lib/avatar";

type PostInputProps = {
  toggle: () => void;
  showForm: boolean;
}

export const PostInputComponent = ({toggle, showForm}: PostInputProps) => {
  const { user } = useAuth();
  return (
      <Styled.Container>
      <Styled.DivInput>
        <Styled.AuthorImage src={resolveAvatarUrl(user)} alt=""/>
        <Styled.InputButton onClick={() => toggle()}>
          <TextComponent>Criar publicação</TextComponent>
        </Styled.InputButton>

        <Styled.ImageButton onClick={() => toggle()}>
          <Styled.ImageIcon/>
        </Styled.ImageButton>
      </Styled.DivInput>

      {showForm && (
        <PostModal toggle={toggle}/>
      )}

    </Styled.Container>
  )
}
