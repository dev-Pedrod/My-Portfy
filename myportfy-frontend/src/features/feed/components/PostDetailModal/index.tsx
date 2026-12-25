import { useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { FaTimes } from 'react-icons/fa';

import { Loading } from '../../../../shared/ui/Loading';
import { useDialogFocus } from '../../../../shared/ui/useDialogFocus';
import { useVisualViewportBox } from '../../../../shared/ui/useVisualViewportBox';
import { useInvalidateFeed } from '../../hooks/useFeed';
import { usePostDetail } from '../../hooks/usePostDetail';
import { Post } from '../PostComponent';
import * as Styled from './styles';

/**
 * Modal de detalhe da publicação (rota /post/:id). Renderiza sobre a
 * tela de fundo (feed, busca, portfólio), que continua montada:
 * fechar volta para onde estava, sem perder a rolagem. Acesso direto
 * pela URL compartilhada cai sobre o feed.
 */
export const PostDetailModal = () => {
  const { id } = useParams();
  // Identificador público (publicId) da URL; a API resolve UUID ou número.
  const postId = id ?? '';
  const navigate = useNavigate();
  const location = useLocation();
  const toggleUpdated = useInvalidateFeed();
  const { data: post, isPending, isError } = usePostDetail(postId);
  const [searchParams] = useSearchParams();
  const highlightCommentId = searchParams.get('comment') ?? undefined;
  const hasBackground = Boolean(
    (location.state as { background?: unknown } | null)?.background,
  );

  const close = useCallback(() => {
    if (hasBackground) {
      navigate(-1);
    } else {
      navigate('/feed', { replace: true });
    }
  }, [hasBackground, navigate]);

  const dialogRef = useDialogFocus<HTMLDivElement>(close);
  // No celular com o teclado aberto, a viewport visual encolhe e o
  // diálogo fixo em 100dvh deixava o feed de trás aparecendo numa
  // faixa: o overlay acompanha a área realmente visível.
  const viewportBox = useVisualViewportBox();

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return createPortal(
    <Styled.Overlay
      role="presentation"
      style={
        viewportBox
          ? { top: viewportBox.top, height: viewportBox.height }
          : undefined
      }
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <Styled.Dialog
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Publicação"
      >
        <Styled.CloseButton
          type="button"
          aria-label="Fechar publicação"
          onClick={close}
        >
          <FaTimes aria-hidden="true" />
        </Styled.CloseButton>
        {isPending ? (
          <Loading />
        ) : isError || !post ? (
          <Styled.Message role="alert">
            Não foi possível carregar essa publicação. Ela pode ter sido
            removida.
          </Styled.Message>
        ) : (
          <Post
            props={post}
            toggleUpdated={toggleUpdated}
            variant="detail"
            highlightCommentId={highlightCommentId}
          />
        )}
      </Styled.Dialog>
    </Styled.Overlay>,
    document.body,
  );
};
