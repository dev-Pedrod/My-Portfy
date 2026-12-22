import type { ChangeEvent } from 'react';

import type { User } from '../../../../shared/types/user';
import { resolveAvatarUrl } from '../../../../shared/lib/avatar';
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
}: EditorHeaderProps) => (
  <>
    <Styled.Header>
      <TextComponent>
        {isUpdate ? 'Editar publicação' : 'Criar publicação'}
      </TextComponent>
      <Styled.HeaderBtn type="button" aria-label="Fechar" onClick={onToggle}>
        <Styled.CloseIcon />
      </Styled.HeaderBtn>
    </Styled.Header>

    <Styled.TopDiv>
      <Styled.UserDiv>
        <Styled.AuthorImage src={resolveAvatarUrl(user)} alt="" />
        <span>
          <strong>{user?.fullName}</strong>
          <small>@{user?.username}</small>
        </span>
      </Styled.UserDiv>

      <Styled.PostTopDiv>
        <Styled.FormLabel htmlFor="post-title">
          Título (opcional)
        </Styled.FormLabel>
        <Styled.Inputs
          id="post-title"
          type="text"
          name="title"
          value={title}
          placeholder="Título"
          maxLength={50}
          onChange={onChange}
        />
      </Styled.PostTopDiv>
    </Styled.TopDiv>
  </>
);
