// styles
import * as Styled from './styles';

// components
import { TextComponent } from '../../../../shared/ui/TextComponent';
import { PostModal } from '../PostModal';

// context
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../auth';
import { useAvatarResolver } from '../../../../shared/ui/useAvatarResolver';

type PostInputProps = {
  toggle: () => void;
  showForm: boolean;
};

export const PostInputComponent = ({ toggle, showForm }: PostInputProps) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const avatarUrl = useAvatarResolver();
  // Feed é público para leitura; publicar exige login.
  const openComposer = () => {
    if (!user) {
      navigate('/signin');
      return;
    }
    toggle();
  };
  return (
    <Styled.Container>
      <Styled.DivInput>
        <Styled.AuthorImage src={avatarUrl(user)} alt="" />
        <Styled.InputButton onClick={openComposer}>
          <TextComponent>Criar publicação</TextComponent>
        </Styled.InputButton>

        <Styled.ImageButton onClick={openComposer}>
          <Styled.ImageIcon />
        </Styled.ImageButton>
      </Styled.DivInput>

      {showForm && <PostModal toggle={toggle} />}
    </Styled.Container>
  );
};
