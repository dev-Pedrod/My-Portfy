import type { ChangeEvent } from 'react';
import { FaTimes } from 'react-icons/fa';
import { FiChevronDown, FiEye, FiEyeOff } from 'react-icons/fi';

import type { User } from '../../../../shared/types/user';
import { useAvatarResolver } from '../../../../shared/ui/useAvatarResolver';
import { TextComponent } from '../../../../shared/ui/TextComponent';
import * as Styled from './styles';

type EditorHeaderProps = {
  isUpdate: boolean;
  user: User | null;
  title: string;
  /** Estado do contador de visualizações neste post (#1042). */
  viewLabel: string;
  /** Visibilidade efetiva do contador (ícone do chip). */
  viewPublic: boolean;
  onOpenViewPanel: () => void;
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
  viewLabel,
  viewPublic,
  onOpenViewPanel,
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
        <Styled.AuthorRow>
          <Styled.UserDiv>
            <Styled.AuthorImage src={avatarUrl(user)} alt="" />
            <span>
              <strong>{user?.fullName}</strong>
              <small>@{user?.username}</small>
            </span>
          </Styled.UserDiv>

          <Styled.ViewChip
            type="button"
            aria-haspopup="dialog"
            aria-label={`Contador de visualizações: ${viewLabel}`}
            onClick={onOpenViewPanel}
          >
            {viewPublic ? (
              <FiEye aria-hidden="true" size={18} />
            ) : (
              <FiEyeOff aria-hidden="true" size={18} />
            )}
            <FiChevronDown aria-hidden="true" size={16} />
            <Styled.ViewChipTip aria-hidden="true">
              Contador de visualizações: {viewLabel}
            </Styled.ViewChipTip>
          </Styled.ViewChip>
        </Styled.AuthorRow>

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
          <Styled.TitleCounter aria-hidden="true">
            {title.length}/50
          </Styled.TitleCounter>
        </Styled.PostTopDiv>
      </Styled.TopDiv>
    </>
  );
};
