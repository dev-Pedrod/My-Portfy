import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FaRegComment } from 'react-icons/fa';
import { FiEdit2, FiEye, FiEyeOff, FiFlag, FiTrash2 } from 'react-icons/fi';

import { useAuth } from '../../../auth';
import { useDeletePost, useUpdatePost } from '../../hooks/usePostMutations';
import {
  PostComments,
  TopCommentPreview,
  ReactionEmailNotice,
  HEART_EMOJI,
  useToggleReaction,
  type PostComment,
} from '../../../engagement';
import type { Post as PostType } from '../../types/post';
import { getApiErrorMessage } from '../../../../shared/api/api-error';
import { resolveAvatarUrl } from '../../../../shared/lib/avatar';
import { imageSrcSet } from '../../../../shared/lib/image-variants';
import { timeDifference } from '../../../../shared/lib/time-difference';
import { ConfirmAction } from '../../../../shared/ui/ConfirmAction';
import { useMobileViewport } from '../../../../shared/ui/useMobileViewport';
import { PostModal } from '../PostModal';
import { FavoriteButton } from '../FavoriteButton';
import { ReportDialog } from '../../../moderation';
import { RichText } from '../../../../shared/rich-text/RichText';
import { richTextPlainText } from '../../../../shared/rich-text/rich-text';
import * as Styled from './styles';
import { PostCover } from './PostCover';
import { PostHeader } from './PostHeader';
import { PostReactions } from './PostReactions';
import { ViewCount } from './ViewCount';
import {
  ViewVisibilityPanel,
  type ViewVisibilityValue,
} from '../ViewVisibility';
import * as ViewStyled from './view-count-styles';
import { useImpressionRegister } from '../../impressions/ImpressionsContext';
import { usePostIntentPrefetch } from '../../hooks/usePostIntentPrefetch';

type PostProps = {
  props: PostType;
  toggleUpdated: () => void;
  /**
   * "detail" = dentro do modal: texto completo e comentários
   * abertos. "detailWide" = o mesmo detalhe no layout de duas
   * colunas do PC (#1109), com palco da foto e coluna de conversa.
   */
  variant?: 'card' | 'detail' | 'embedded' | 'detailWide';
  /** "embedded" = dentro de um cartão com respiro (ex.: interações
   * do perfil): a foto NÃO vai de borda a borda no celular — ela
   * alinha com a coluna do texto. */
  highlightCommentId?: string;
  /** Comentário mais relevante pré-carregado (feed). */
  topComment?: PostComment | null;
};

export const Post = ({
  props,
  toggleUpdated,
  variant = 'card',
  highlightCommentId,
  topComment,
}: PostProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const isWideDetail = variant === 'detailWide';
  const isDetail = variant === 'detail' || isWideDetail;
  const isEmbedded = variant === 'embedded';
  // Corte do post aberto em duas colunas (#1109): até 820px vale o
  // layout de sempre; acima, o detalhe com foto é o palco + coluna.
  const isNarrowViewport = useMobileViewport('(max-width: 820px)');
  const hasMedia = (props.images?.length ?? 0) > 0 || Boolean(props.imageURL);
  // Abre o modal sobre a tela atual: a URL vira /post/:id
  // (compartilhável) e o fundo continua montado, preservando a rolagem.
  // O post já carregado vai junto no estado: o modal abre com ele na
  // hora, sem esperar a busca do detalhe (que corre em segundo plano).
  const openDetail = () => {
    if (isDetail || props.publicId === undefined) return;
    // No PC, post sem imagem não abre (#1109): ele é lido e
    // comentado no próprio feed. No celular, abre como sempre.
    if (!isNarrowViewport && !hasMedia) return;
    navigate(`/post/${props.publicId}`, {
      state: { background: location, post: props },
    });
  };
  const { user } = useAuth();
  const deletePostMutation = useDeletePost();
  const updatePostMutation = useUpdatePost();
  // Tracker de impressões da lista (#622): sem provider (detalhe,
  // busca, salvos), o card não registra exibição.
  const registerImpression = useImpressionRegister();
  const cardRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const element = cardRef.current;
    if (!element || isDetail || !registerImpression) return;
    registerImpression(element, props.publicId);
    return () => registerImpression(null, props.publicId);
  }, [registerImpression, isDetail, props.publicId]);
  // Prefetch por intenção do detalhe (#629): só fora do detalhe.
  const intentHandlers = usePostIntentPrefetch(
    isDetail ? undefined : props.publicId,
  );
  const [error, setError] = useState<string | null>(null);
  const [showDelete, setShowDelete] = useState(false);
  const [showUpdate, setShowUpdate] = useState(false);
  const contentLength = richTextPlainText(props.content).length;
  const [showMore, setShowMore] = useState(isDetail || contentLength < 60);
  // "Ver mais" só existe quando o corte ESCONDE texto de verdade
  // (#1064): o candidato é o tamanho (60+ caracteres), mas quem
  // decide é a medida do bloco cortado — texto que cabe nas 3
  // linhas da prévia (comum no computador, de coluna larga) aparece
  // inteiro, sem botão. O bloco fica sempre cortado enquanto
  // recolhido para a medida continuar válida ao redimensionar.
  const textRef = useRef<HTMLDivElement>(null);
  const [textOverflows, setTextOverflows] = useState(false);
  const canCollapse = !isDetail && contentLength >= 60;
  useLayoutEffect(() => {
    if (showMore || !canCollapse) return;
    const el = textRef.current;
    if (!el) return;
    const measure = () => {
      // Sem layout de verdade (testes unitários), vale a regra dos
      // caracteres: o botão aparece como no comportamento anterior.
      if (el.scrollHeight === 0) {
        setTextOverflows(true);
        return;
      }
      setTextOverflows(el.scrollHeight > el.clientHeight + 1);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [showMore, canCollapse, props.content]);
  const [commentCount, setCommentCount] = useState(props.commentCount ?? 0);
  const [showComments, setShowComments] = useState(isDetail);
  const [isDeleted, setDeleted] = useState(false);
  const [showReport, setShowReport] = useState(false);
  // Painel de visibilidade do contador (#853): o override local
  // acompanha o post e muda na hora quando o painel salva.
  const [showViewPanel, setShowViewPanel] = useState(false);
  const [viewError, setViewError] = useState<string | null>(null);
  const [viewOverride, setViewOverride] = useState<ViewVisibilityValue>(
    props.viewCountVisibilityOverride ?? null,
  );

  useEffect(() => {
    setViewOverride(props.viewCountVisibilityOverride ?? null);
  }, [props.viewCountVisibilityOverride]);
  const {
    myReaction,
    reactionCount,
    reactionSummary,
    toggle: toggleReaction,
  } = useToggleReaction(props);

  useEffect(() => {
    setCommentCount(props.commentCount ?? 0);
  }, [props.commentCount]);

  // Clique 100% síncrono pela fila (#788): sem guarda anti-clique,
  // sem disabled, sem await e sem toast — erro definitivo reverte
  // em silêncio na própria fila.
  const handleToggleReaction = (emoji: string = HEART_EMOJI) => {
    if (props.publicId === undefined) return;
    if (!user) {
      navigate('/signin');
      return;
    }
    toggleReaction(emoji);
  };

  const isAuthor =
    user?.publicId !== undefined && user.publicId === props.author?.publicId;

  // Contador de visualizações (#737): com foto, selo dentro da
  // moldura; sem foto, linha própria acima da barrinha (#745) —
  // nunca dentro dela, onde quebrava o layout em tela estreita.
  // (`hasMedia` é calculado no topo do componente.)
  // #853: `viewCount: null` é "quem olha não pode ver" — o contador
  // não renderiza (sem selo, sem linha, sem buraco no layout).
  const showViewCount =
    props.publicId !== undefined &&
    props.viewCount !== undefined &&
    props.viewCount !== null;
  const viewBadge =
    showViewCount && hasMedia ? (
      <ViewCount count={props.viewCount as number} variant="badge" />
    ) : undefined;
  // Visibilidade efetiva do contador (#853): o override do post
  // vence o padrão da conta do autor (nesta tela, o próprio usuário).
  const accountViewDefault = user?.viewCountVisibility ?? 'ONLY_AUTHOR';
  const effectiveViewVisibility = viewOverride ?? accountViewDefault;

  // Pelo painel do post, aplicar é imediato: salva pelo PUT do post
  // com o override novo (o `null` explícito volta a seguir a conta).
  const handleSelectViewVisibility = async (next: ViewVisibilityValue) => {
    if (props.publicId === undefined) return;
    if (next === viewOverride) {
      setShowViewPanel(false);
      return;
    }
    setViewError(null);
    try {
      const response = await updatePostMutation.mutateAsync({
        id: props.publicId,
        post: {
          ...props,
          categoriesId: [],
          viewCountVisibilityOverride: next,
        },
      });
      if (response.status === 200) {
        setViewOverride(next);
        setShowViewPanel(false);
      }
    } catch (viewUpdateError) {
      setViewError(
        getApiErrorMessage(
          viewUpdateError,
          'Não foi possível salvar a visibilidade do contador.',
        ),
      );
    }
  };
  // Ações da publicação moram na linha de ações, depois de salvar
  // (#546): post alheio ganha a bandeira de denúncia; o próprio post
  // ganha editar/excluir. Sem login, a bandeira leva ao login, como
  // fazia o item Denunciar do menu antigo.
  const handleReport = () => {
    if (!user) {
      navigate('/signin');
      return;
    }
    setShowReport(true);
  };

  const handleDelete = async () => {
    if (props.publicId === undefined) {
      return;
    }
    try {
      const response = await deletePostMutation.mutateAsync(props.publicId);
      if (response.status === 204) {
        setDeleted(true);
        setShowDelete(false);
        toggleUpdated();
      }
    } catch (deleteError) {
      // 403 é falta de permissão (ex.: e-mail não confirmado) e não
      // derruba a sessão; 401 é tratado pelo cliente HTTP (#50).
      setError(
        getApiErrorMessage(
          deleteError,
          'Ops! Não foi possível excluir a publicação.',
        ),
      );
    }
  };

  if (isDeleted) {
    return (
      <Styled.Container>
        <Styled.PostContent>
          <Styled.H2>Publicação removida</Styled.H2>
          <Styled.Texts>Essa publicação foi deletada.</Styled.Texts>
        </Styled.PostContent>
      </Styled.Container>
    );
  }

  // Blocos do post, compartilhados entre o layout clássico (uma
  // coluna) e o de duas colunas do PC (#1109): lá a capa vai para
  // o palco e o resto mora na coluna da conversa.
  const headerNode = <PostHeader post={props} isAuthor={isAuthor} />;
  const contentNode = (
    <Styled.PostContent>
      {props.title &&
        (isDetail || (!isNarrowViewport && !hasMedia) ? (
          // No detalhe o título é texto; no PC sem imagem (#1109)
          // também: nada abre, então nada de botão nem de cursor
          // de mãozinha sobre o título.
          <Styled.H2>{props.title}</Styled.H2>
        ) : (
          <Styled.TitleButton type="button" onClick={openDetail}>
            <Styled.H2>{props.title}</Styled.H2>
          </Styled.TitleButton>
        ))}

      <Styled.Texts as="div">
        <div
          ref={textRef}
          style={
            showMore
              ? undefined
              : {
                  display: '-webkit-box',
                  WebkitLineClamp: 3,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }
          }
        >
          <RichText
            value={props.content}
            categories={props.categories?.map((c) => c.name)}
          />
        </div>
        {canCollapse && (showMore || textOverflows) && (
          <Styled.ShowMore
            type="button"
            onClick={() => setShowMore((value) => !value)}
          >
            {!showMore ? 'Ver mais' : 'Ocultar'}
          </Styled.ShowMore>
        )}
      </Styled.Texts>
    </Styled.PostContent>
  );
  const coverNode = (
    <PostCover
      post={props}
      isDetail={isDetail}
      isEmbedded={isEmbedded}
      onOpen={openDetail}
      badge={viewBadge}
      stage={isWideDetail}
    />
  );
  const viewFooterNode = showViewCount && !hasMedia && (
    <ViewStyled.Footer>
      <ViewCount count={props.viewCount as number} />
    </ViewStyled.Footer>
  );
  const metaNode = (
    <Styled.BottomDiv $wide={isWideDetail}>
      <Styled.MetaRow>
        <PostReactions
          postId={props.publicId}
          myReaction={myReaction}
          reactionCount={reactionCount}
          reactionSummary={reactionSummary}
          onToggleReaction={handleToggleReaction}
        />
        <Styled.CommentButton
          type="button"
          aria-expanded={showComments}
          aria-label={`Comentários, ${commentCount}`}
          title="Comentários"
          onClick={() => setShowComments((value) => !value)}
        >
          <FaRegComment aria-hidden="true" size={18} />
          {commentCount > 0 && <Styled.Count>{commentCount}</Styled.Count>}
        </Styled.CommentButton>
        {props.publicId !== undefined && (
          <Styled.RightActions>
            <FavoriteButton
              postId={props.publicId}
              favoritedByMe={props.favoritedByMe}
            />
            {!isAuthor && (
              <Styled.IconAction
                type="button"
                aria-label="Denunciar publicação"
                title="Denunciar publicação"
                onClick={(event) => {
                  event.stopPropagation();
                  handleReport();
                }}
              >
                <FiFlag aria-hidden="true" />
              </Styled.IconAction>
            )}
            {isAuthor && (
              <>
                <Styled.IconAction
                  type="button"
                  aria-label="Visibilidade do contador de visualizações"
                  title={
                    effectiveViewVisibility === 'PUBLIC'
                      ? 'Contador visível para todos'
                      : 'Contador visível só para você'
                  }
                  onClick={(event) => {
                    event.stopPropagation();
                    setViewError(null);
                    setShowViewPanel(true);
                  }}
                >
                  {effectiveViewVisibility === 'PUBLIC' ? (
                    <FiEye aria-hidden="true" />
                  ) : (
                    <FiEyeOff aria-hidden="true" />
                  )}
                </Styled.IconAction>
                <Styled.IconAction
                  type="button"
                  aria-label="Editar publicação"
                  title="Editar publicação"
                  onClick={(event) => {
                    event.stopPropagation();
                    setShowUpdate(true);
                  }}
                >
                  <FiEdit2 aria-hidden="true" />
                </Styled.IconAction>
                <Styled.IconAction
                  $danger
                  type="button"
                  aria-label="Excluir publicação"
                  title="Excluir publicação"
                  onClick={(event) => {
                    event.stopPropagation();
                    setShowDelete(true);
                  }}
                >
                  <FiTrash2 aria-hidden="true" />
                </Styled.IconAction>
              </>
            )}
          </Styled.RightActions>
        )}
      </Styled.MetaRow>
    </Styled.BottomDiv>
  );
  const commentsNode = showComments && props.publicId !== undefined && (
    <PostComments
      postId={props.publicId}
      stickyComposer={isDetail && !isWideDetail}
      columnLayout={isWideDetail}
      highlightCommentId={highlightCommentId}
      onCountChange={(delta) =>
        setCommentCount((value) => Math.max(0, value + delta))
      }
    />
  );

  return (
    <>
      {showDelete && (
        <ConfirmAction
          isOpen={showDelete}
          toggle={() => {
            setShowDelete(false);
            setError(null);
          }}
          actionTitle="Você está prestes a deletar essa publicação"
          confirmAction={handleDelete}
          errors={error}
          tone="danger"
        />
      )}
      {showReport && props.publicId !== undefined && (
        <ReportDialog
          targetType="POST"
          targetPublicId={props.publicId}
          onClose={() => setShowReport(false)}
        />
      )}
      {isAuthor && props.publicId !== undefined && (
        <ViewVisibilityPanel
          isOpen={showViewPanel}
          value={viewOverride}
          accountDefault={accountViewDefault}
          pending={updatePostMutation.isPending}
          error={viewError}
          onSelect={(next) => void handleSelectViewVisibility(next)}
          onClose={() => {
            setShowViewPanel(false);
            setViewError(null);
          }}
        />
      )}
      <Styled.Container
        ref={cardRef}
        id={props.publicId ? `post-${props.publicId}` : undefined}
        $wide={isWideDetail}
        {...intentHandlers}
      >
        {props.hidden && !isWideDetail && (
          <Styled.HiddenNotice role="status">
            Esta publicação foi ocultada pela moderação e só você a vê. Se achar
            que foi engano, responda ao e-mail de aviso para contestar.
          </Styled.HiddenNotice>
        )}
        {showUpdate && (
          <PostModal
            toggle={() => setShowUpdate(false)}
            isUpdate={true}
            postProps={props}
            toggleUpdated={toggleUpdated}
          />
        )}

        {isWideDetail ? (
          <>
            <Styled.Stage>{coverNode}</Styled.Stage>
            <Styled.DetailColumn>
              {props.hidden && (
                <Styled.HiddenNotice role="status">
                  Esta publicação foi ocultada pela moderação e só você a vê. Se
                  achar que foi engano, responda ao e-mail de aviso para
                  contestar.
                </Styled.HiddenNotice>
              )}
              {headerNode}
              {contentNode}
              {metaNode}
              <ReactionEmailNotice />
              {commentsNode}
            </Styled.DetailColumn>
          </>
        ) : (
          <>
            {headerNode}
            {contentNode}
            {coverNode}
            {viewFooterNode}
            {metaNode}
            <ReactionEmailNotice />
            {!isDetail && !showComments && topComment && (
              <TopCommentPreview
                comment={topComment}
                onOpenThread={() => setShowComments(true)}
              />
            )}
            {commentsNode}
          </>
        )}
      </Styled.Container>
    </>
  );
};
