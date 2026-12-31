import { useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { FiChevronLeft, FiX } from 'react-icons/fi';

import {
  useScrollChrome,
  useScrollChromeSource,
} from '../../../../routes/layout/scrollChrome';
import { Navbar } from '../../../../routes/layout/Navbar';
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

  const dialogRef = useDialogFocus<HTMLDivElement>(
    close,
    !isNarrowViewport && !holdDialog,
  );
  // #1156 (direção aprovada pelo João em 2026-12-30): no celular o
  // post aberto é uma PÁGINA — quem rola é a janela, igual ao feed,
  // e as barras do app recolhem e voltam pela régua comum (#758).
  // O modo página vale até 820px (o mesmo corte do layout de uma
  // coluna); no PC segue o modal, com a rolagem interna do diálogo
  // alimentando o progresso das barras pelo gancho abaixo.
  const pageMode = isNarrowViewport;
  useScrollChromeSource(dialogRef);
  // Na página, a barra própria do post ("Publicação", sticky)
  // desce colada na navbar do app: o topo dela acompanha o
  // progresso de recolhimento — navbar visível, a barra do post
  // cola embaixo dela (7.2rem, a altura da navbar); navbar
  // recolhida, a barra do post assume o topo da tela.
  const chrome = useScrollChrome();
  // No celular com o teclado aberto, a viewport visual encolhe e o
  // diálogo fixo em 100dvh deixava o feed de trás aparecendo numa
  // faixa: o overlay acompanha a área realmente visível.
  const viewportBox = useVisualViewportBox();

  useEffect(() => {
    if (pageMode) {
      // Página (#1156): o fundo sai de cena (sem desmontar — o
      // estado e a rolagem dele voltam ao fechar) e a janela rola
      // o detalhe a partir do topo.
      const root = document.getElementById('root');
      const savedY = window.scrollY;
      if (root) root.style.display = 'none';
      window.scrollTo(0, 0);
      return () => {
        if (root) root.style.display = '';
        window.scrollTo(0, savedY);
        // A devolução imediata pode cair no vazio: com o fundo
        // escondido, a lista virtualizada do feed (#627) mede os
        // itens em 0 e a altura da página encolhe — o navegador
        // corta a posição restaurada para o que cabe no documento
        // encolhido (0, quando ele cabe na tela) e nada a recoloca
        // depois. Reafirmar dois quadros depois, quando o fundo já
        // remediu e a altura voltou: é a régua do reset da #841 (a
        // última escrita é a que vale), instantânea para não
        // animar. Se outro post abriu nesse meio-tempo, o fundo
        // está escondido de novo e a reafirmação não se aplica.
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (root && root.style.display === 'none') return;
            window.scrollTo({ top: savedY, behavior: 'instant' });
          });
        });
      };
    }
    if (holdDialog) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [pageMode, holdDialog]);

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

  const detailBody = showError ? (
    <Styled.Message role="alert">
      Não foi possível carregar essa publicação. Ela pode ter sido removida.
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
  );

  const backBar = (
    <>
      <Styled.BarSide>
        <Styled.BackButton type="button" aria-label="Voltar" onClick={close}>
          <FiChevronLeft aria-hidden="true" size={20} strokeWidth={2.2} />
        </Styled.BackButton>
      </Styled.BarSide>
      <Styled.BarTitle>Publicação</Styled.BarTitle>
      <Styled.BarSide aria-hidden="true" />
    </>
  );

  if (pageMode) {
    // Página do post no celular (#1156): a navbar do app (com o
    // menu inferior dentro dela) abre a página como em qualquer
    // tela, a barra própria do post cola embaixo dela e o conteúdo
    // rola com a janela. Sem papel de diálogo: é uma página, não
    // um modal — o menu inferior fica presente e o foco não é
    // preso. O X do PC segue no DOM (a CSS o esconde no celular),
    // como no modal.
    return createPortal(
      <Styled.PageShell>
        <Navbar />
        <Styled.TopBar style={{ top: `calc(${(1 - chrome) * 7.2}rem)` }}>
          {backBar}
        </Styled.TopBar>
        <Styled.CloseButton
          type="button"
          aria-label="Fechar publicação"
          onClick={close}
        >
          <FiX aria-hidden="true" size={22} />
        </Styled.CloseButton>
        {detailBody}
      </Styled.PageShell>,
      document.body,
    );
  }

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
        <Styled.TopBar>{backBar}</Styled.TopBar>
        <Styled.CloseButton
          type="button"
          aria-label="Fechar publicação"
          onClick={close}
        >
          <FiX aria-hidden="true" size={22} />
        </Styled.CloseButton>
        {detailBody}
      </Styled.Dialog>
    </Styled.Overlay>,
    document.body,
  );
};
