import type { ChangeEvent, ReactNode } from 'react';
import { FaTimes } from 'react-icons/fa';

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
  /** Prévia da imagem anexada: entra no topo, acima dos textos (#522). */
  children?: ReactNode;
};

/** Cabeçalho do modal: título, autor e campo de título do post. */
export const EditorHeader = ({
  isUpdate,
  user,
  title,
  onToggle,
  onChange,
  children,
}: EditorHeaderProps) => (
  <>
    <Styled.Header>
      <TextComponent>
        {isUpdate ? 'Editar publicação' : 'Criar publicação'}
      </TextComponent>
      <Styled.CloseButton type="button" aria-label="Fechar" onClick={onToggle}>
        <FaTimes aria-hidden="true" />
      </Styled.CloseButton>
    </Styled.Header>

    {children}

    <Styled.TopDiv>
      <Styled.UserDiv>
        <Styled.AuthorImage src={resolveAvatarUrl(user)} alt="" />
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
