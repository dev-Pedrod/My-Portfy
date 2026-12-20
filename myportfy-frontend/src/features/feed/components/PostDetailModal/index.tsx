import { useCallback, useEffect } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { FaTimes } from "react-icons/fa";

import { Loading } from "../../../../shared/ui/Loading";
import { useInvalidateFeed } from "../../hooks/useFeed";
import { usePostDetail } from "../../hooks/usePostDetail";
import { Post } from "../PostComponent";
import * as Styled from "./styles";

/**
 * Modal de detalhe da publicação (rota /post/:id). Renderiza sobre a
 * tela de fundo (feed, busca, portfólio), que continua montada:
 * fechar volta para onde estava, sem perder a rolagem. Acesso direto
 * pela URL compartilhada cai sobre o feed.
 */
export const PostDetailModal = () => {
  const { id } = useParams();
  const postId = Number(id);
  const navigate = useNavigate();
  const location = useLocation();
  const toggleUpdated = useInvalidateFeed();
  const { data: post, isPending, isError } = usePostDetail(postId);
  const [searchParams] = useSearchParams();
  const highlightCommentId = Number(searchParams.get("comment")) || undefined;
  const hasBackground = Boolean(
    (location.state as { background?: unknown } | null)?.background,
  );

  const close = useCallback(() => {
    if (hasBackground) {
      navigate(-1);
    } else {
      navigate("/feed", { replace: true });
    }
  }, [hasBackground, navigate]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [close]);

  return createPortal(
    <Styled.Overlay
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <Styled.Dialog role="dialog" aria-modal="true" aria-label="Publicação">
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
          <Post props={post} toggleUpdated={toggleUpdated} variant="detail" highlightCommentId={highlightCommentId} />
        )}
      </Styled.Dialog>
    </Styled.Overlay>,
    document.body,
  );
};
