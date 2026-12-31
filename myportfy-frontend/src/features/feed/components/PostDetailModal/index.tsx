import { useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { FiChevronLeft, FiX } from 'react-icons/fi';

import { getApiStatus } from '../../../../shared/api/api-error';
import { PostSkeleton } from '../../../../shared/ui/Skeleton';
import { useDialogFocus } from '../../../../shared/ui/useDialogFocus';
import { useMobileViewport } from '../../../../shared/ui/useMobileViewport';
import { useVisualViewportBox } from '../../../../shared/ui/useVisualViewportBox';
import { useInvalidateFeed } from '../../hooks/useFeed';
import { usePostDetail } from '../../hooks/usePostDetail';
import type { Post as PostType } from '../../types/post';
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
  // Quem abriu a partir de um card (feed, salvos, perfil) entrega o
  // post que já estava na tela no estado da navegação: o
  // modal abre com ele na hora, sem load global nem skeleton, e a
  // busca do detalhe corre em segundo plano. Link direto não traz
  // seed: no celular cai no skeleton regional do post (#636,
  // #858); no PC o diálogo é segurado até o detalhe resolver
  // (#1183).
  const seed = (location.state as { post?: PostType } | null)?.post;
  const { data: post, error, isError } = usePostDetail(postId, seed);
  // Layout do detalhe (#1109): até 820px, o post aberto é o de
  // sempre; no PC, post COM foto abre no modal de duas colunas e
  // post SEM foto não abre — o link direto cai no feed, na posição
  // do post (o clique nas listas nem navega, ver PostComponent).
  const isNarrowViewport = useMobileViewport('(max-width: 820px)');
  const hasMedia = post
    ? (post.images?.length ?? 0) > 0 || Boolean(post.imageURL)
    : false;
  const wide = Boolean(post) && hasMedia && !isNarrowViewport;
  // #904: com o post do seed pintado, a falha transitória da busca em
  // segundo plano (rede/5xx) não troca a tela pelo erro; mas o 404
  // prova que a publicação não existe mais (removida entre a lista e
  // o clique) e a mensagem de erro vence o seed.
  const detailNotFound = isError && getApiStatus(error) === 404;
  const showError = detailNotFound || (isError && !post);
  // #1109: com o detalhe resolvido, sem mídia e fora do celular,
  // o post não abre no PC: a rota cai no feed (efeito abaixo).
  const redirectToFeed =
    !isNarrowViewport && Boolean(post) && !hasMedia && !detailNotFound;
  // #1183: no PC, a abertura sem seed segura o diálogo até o
  // detalhe resolver. Enquanto a busca corre, o fundo fica como
  // está, sem o diálogo em "Carregando…"; resolvido sem foto, a
  // rota cai no feed sem o diálogo ter aparecido; resolvido com
  // foto (ou com erro), o diálogo abre já com o desfecho. No
  // celular e na abertura com seed, o diálogo pinta como sempre.
  const holdDialog =
    !isNarrowViewport && !seed && ((!post && !showError) || redirectToFeed);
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

  const dialogRef = useDialogFocus<HTMLDivElement>(close, !holdDialog);
  // No celular com o teclado aberto, a viewport visual encolhe e o
  // diálogo fixo em 100dvh deixava o feed de trás aparecendo numa
  // faixa: o overlay acompanha a área realmente visível.
  const viewportBox = useVisualViewportBox();

  useEffect(() => {
    if (holdDialog) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [holdDialog]);

  // #1109: no PC, o detalhe de post sem foto não existe — com o
  // post carregado e sem mídia, a rota troca para o feed, que
  // rola até a posição do post (state.scrollToPostId, lido pela
  // FeedPage). O 404 continua mostrando a mensagem de erro.
  useEffect(() => {
    if (!redirectToFeed || !post) return;
    navigate('/feed', {
      replace: true,
      state: { scrollToPostId: post.publicId ?? postId },
    });
  }, [redirectToFeed, post, navigate, postId]);

  const wideLayout = wide && !showError;

  if (holdDialog) return null;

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
        $wide={wideLayout}
      >
        <Styled.TopBar>
          <Styled.BarSide>
            <Styled.BackButton
              type="button"
              aria-label="Voltar"
              onClick={close}
            >
              <FiChevronLeft aria-hidden="true" size={20} strokeWidth={2.2} />
            </Styled.BackButton>
          </Styled.BarSide>
          <Styled.BarTitle>Publicação</Styled.BarTitle>
          <Styled.BarSide aria-hidden="true" />
        </Styled.TopBar>
        <Styled.CloseButton
          type="button"
          aria-label="Fechar publicação"
          onClick={close}
        >
          <FiX aria-hidden="true" size={22} />
        </Styled.CloseButton>
        {showError ? (
          <Styled.Message role="alert">
            Não foi possível carregar essa publicação. Ela pode ter sido
            removida.
          </Styled.Message>
        ) : post ? (
          <Post
            props={post}
            toggleUpdated={toggleUpdated}
            variant={wideLayout ? 'detailWide' : 'detail'}
            highlightCommentId={highlightCommentId}
          />
        ) : (
          <PostSkeleton />
        )}
      </Styled.Dialog>
    </Styled.Overlay>,
    document.body,
  );
};
