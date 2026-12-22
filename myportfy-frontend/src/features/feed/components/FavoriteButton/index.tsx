import { useEffect, useState } from 'react';
import { FaBookmark, FaRegBookmark } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';

import { useAuth } from '../../../auth';
import { getApiErrorMessage } from '../../../../shared/api/api-error';
import { useToast } from '../../../../shared/ui/toast';
import { favoritePost, unfavoritePost } from '../../api/favorites';
import * as Styled from './styles';

type FavoriteButtonProps = {
  postId: number;
  favoritedByMe?: boolean;
};

/**
 * Marcador de salvar post: otimista com rollback, privado (sem
 * contador). Anônimo vai ao login.
 */
export const FavoriteButton = ({
  postId,
  favoritedByMe = false,
}: FavoriteButtonProps) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [favorited, setFavorited] = useState(favoritedByMe);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    setFavorited(favoritedByMe);
  }, [favoritedByMe, postId]);

  const handleClick = async () => {
    if (!user) {
      navigate('/signin');
      return;
    }
    if (pending) return;
    const next = !favorited;
    setFavorited(next);
    setPending(true);
    try {
      const state = next
        ? await favoritePost(postId)
        : await unfavoritePost(postId);
      setFavorited(state.favoritedByMe);
      void queryClient.invalidateQueries({ queryKey: ['favorites'] });
      showToast(
        next ? 'Post salvo nos seus favoritos.' : 'Post removido dos salvos.',
        true,
      );
    } catch (error) {
      setFavorited(!next);
      showToast(
        getApiErrorMessage(
          error,
          next
            ? 'Não foi possível salvar o post.'
            : 'Não foi possível remover dos salvos.',
        ),
        false,
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <Styled.Button
      type="button"
      $active={favorited}
      aria-pressed={favorited}
      aria-label={favorited ? 'Remover dos salvos' : 'Salvar post'}
      title={favorited ? 'Remover dos salvos' : 'Salvar post'}
      disabled={pending}
      onClick={(event) => {
        event.stopPropagation();
        void handleClick();
      }}
    >
      {favorited ? (
        <FaBookmark aria-hidden="true" />
      ) : (
        <FaRegBookmark aria-hidden="true" />
      )}
    </Styled.Button>
  );
};
