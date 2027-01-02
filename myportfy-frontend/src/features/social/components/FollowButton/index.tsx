import { FaCheck, FaUserPlus } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';

import { useAuth } from '../../../auth';
import { useQueuedFollow } from '../../follows/useQueuedFollow';
import * as Styled from './styles';

type FollowButtonProps = {
  username: string;
  /**
   * publicId do alvo: é a chave do lote de seguir (#791/#792). Sem
   * ele o botão mostra o estado do servidor e o clique não
   * enfileira — as superfícies atuais todas o têm.
   */
  userPublicId?: string;
  followedByMe?: boolean;
  compact?: boolean;
  /** Nome exibido para o rótulo acessível (ex.: "Seguir Ana"). */
  displayName?: string;
  onToggled?: (followed: boolean) => void;
};

/**
 * Botão Seguir/Seguindo pela fila de seguir (#792): o clique é
 * síncrono e otimista, o envio sai em lote e a reversão de erro
 * definitivo é silenciosa (sem toast). Não aparece para o próprio
 * usuário; anônimo vai ao login.
 */
export const FollowButton = ({
  username,
  userPublicId,
  followedByMe = false,
  compact = false,
  displayName,
  onToggled,
}: FollowButtonProps) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { followed, toggle } = useQueuedFollow(userPublicId ?? null, username, {
    following: followedByMe,
    followerCount: null,
  });

  if (user?.username?.toLowerCase() === username.toLowerCase()) {
    return null;
  }

  const label = displayName ?? `@${username}`;
  const handleClick = () => {
    if (!user) {
      navigate('/signin');
      return;
    }
    // toggle() roda sempre: `onToggled?.(toggle())` pularia a
    // chamada quando a superfície não passa o callback (o `?.`
    // curto-circuita inclusive os argumentos).
    const followedNow = toggle();
    onToggled?.(followedNow);
  };

  return (
    <Styled.Button
      type="button"
      $followed={followed}
      $compact={compact}
      aria-pressed={followed}
      aria-label={followed ? `Deixar de seguir ${label}` : `Seguir ${label}`}
      onClick={(event) => {
        event.stopPropagation();
        handleClick();
      }}
    >
      {followed ? (
        <FaCheck aria-hidden="true" />
      ) : (
        <FaUserPlus aria-hidden="true" />
      )}
      {followed ? 'Seguindo' : 'Seguir'}
    </Styled.Button>
  );
};
