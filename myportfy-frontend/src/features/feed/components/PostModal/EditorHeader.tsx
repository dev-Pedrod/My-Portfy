import type { ChangeEvent } from 'react';
import { FaTimes } from 'react-icons/fa';

import type { User } from '../../../../shared/types/user';
import { useAvatarResolver } from '../../../../shared/ui/useAvatarResolver';
import { TextComponent } from '../../../../shared/ui/TextComponent';
import * as Styled from './styles';

type EditorHeaderProps = {
  isUpdate: boolean;
  user: User | null;
  title: string;
  onToggle: () => void;
  onChange: (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => void;
};

/** Cabeçalho do modal: título, autor e campo de título do post. */
export const EditorHeader = ({
  isUpdate,
  user,
  title,
  onToggle,
  onChange,
}: EditorHeaderProps) => {
  const avatarUrl = useAvatarResolver();
  return (
    <>
      <Styled.Header>
        <TextComponent>
          {isUpdate ? 'Editar publicação' : 'Criar publicação'}
        </TextComponent>
        <Styled.CloseButton
          type="button"
          aria-label="Fechar"
          onClick={onToggle}
        >
          <FaTimes aria-hidden="true" />
        </Styled.CloseButton>
      </Styled.Header>

      <Styled.TopDiv>
        <Styled.UserDiv>
          <Styled.AuthorImage src={avatarUrl(user)} alt="" />
          <span>
            <strong>{user?.fullName}</strong>
            <small>@{user?.username}</small>
          </span>
        </Styled.UserDiv>

        <Styled.PostTopDiv>
          <Styled.Inputs
            id="post-title"
            type="text"
            name="title"
            value={title}
            placeholder="Título"
            aria-label="Título"
            maxLength={50}
            onChange={onChange}
          />
        </Styled.PostTopDiv>
      </Styled.TopDiv>
    </>
  );
};
