import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FaRegComment } from 'react-icons/fa';
import { FiEdit2, FiFlag, FiTrash2 } from 'react-icons/fi';

import { useAuth } from '../../../auth';
import { useToast } from '../../../../shared/ui/toast';
import { useDeletePost } from '../../hooks/usePostMutations';
import {
  PostComments,
  TopCommentPreview,
  ReactionButton,
  ReactionIcon,
  ReactionTypeIcons,
  useReactors,
  useToggleReaction,
  type PostComment,
  type ReactionType,
} from '../../../engagement';
import type { Post as PostType } from '../../types/post';
import { getApiErrorMessage } from '../../../../shared/api/api-error';
import { resolveAvatarUrl } from '../../../../shared/lib/avatar';
import { imageSrcSet } from '../../../../shared/lib/image-variants';
import { timeDifference } from '../../../../shared/lib/time-difference';
import { useCloseOnOutside } from '../../../../shared/ui/useCloseOnOutside';
import { ConfirmAction } from '../../../../shared/ui/ConfirmAction';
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
import * as ViewStyled from './view-count-styles';
import { useImpressionRegister } from '../../impressions/ImpressionsContext';
import { usePostIntentPrefetch } from '../../hooks/usePostIntentPrefetch';

type PostProps = {
  props: PostType;
  toggleUpdated: () => void;
  /** "detail" = dentro do modal: texto completo e comentários abertos. */
  variant?: 'card' | 'detail';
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
  const isDetail = variant === 'detail';
  // Abre o modal sobre a tela atual: a URL vira /post/:id
  // (compartilhável) e o fundo continua montado, preservando a rolagem.
  const openDetail = () => {
    if (isDetail || props.publicId === undefined) return;
    navigate(`/post/${props.publicId}`, {
      state: { background: location },
    });
  };
  const { user } = useAuth();
  const deletePostMutation = useDeletePost();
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
  const { showToast } = useToast();
  const [error, setError] = useState<string | null>(null);
  const [showDelete, setShowDelete] = useState(false);
  const [showUpdate, setShowUpdate] = useState(false);
  const [showMore, setShowMore] = useState(
    isDetail || richTextPlainText(props.content).length < 100,
  );
  const [commentCount, setCommentCount] = useState(props.commentCount ?? 0);
  const [showComments, setShowComments] = useState(isDetail);
  const [isDeleted, setDeleted] = useState(false);
  const [showReactors, setShowReactors] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const {
    myReaction,
    reactionCount,
    reactionTypes,
    isPending: reacting,
    toggle: toggleReactionMutation,
  } = useToggleReaction(props);
  const reactorsQuery = useReactors(props.publicId, showReactors);
  const reactors =
    reactorsQuery.data?.pages.flatMap((page) => page.items) ?? [];

  useEffect(() => {
    setCommentCount(props.commentCount ?? 0);
  }, [props.commentCount]);

  useEffect(() => {
    if (reactorsQuery.isError) {
      showToast(
        getApiErrorMessage(
          reactorsQuery.error,
          'Não foi possível listar quem reagiu.',
        ),
        false,
      );
    }
  }, [reactorsQuery.isError, reactorsQuery.error, showToast]);

  const toggleReaction = async (type: ReactionType = 'LIKE') => {
    if (props.publicId === undefined || reacting) return;
    if (!user) {
      navigate('/signin');
      return;
    }
    try {
      await toggleReactionMutation(type);
    } catch (reactionError) {
      showToast(
        getApiErrorMessage(
          reactionError,
          'Não foi possível registrar a reação.',
        ),
        false,
      );
    }
  };

  const toggleReactors = () => {
    if (props.publicId === undefined) return;
    setShowReactors((value) => !value);
  };
  // Popup de quem reagiu no padrão do produto: clicar fora ou Esc
  // fecha (#574).
  const reactorsRef = useCloseOnOutside<HTMLDivElement>(showReactors, () =>
    setShowReactors(false),
  );

  const isAuthor =
    user?.publicId !== undefined && user.publicId === props.author?.publicId;

  // Contador de visualizações (#737): com foto, selo dentro da
  // moldura; sem foto, linha própria acima da barrinha (#745) —
  // nunca dentro dela, onde quebrava o layout em tela estreita.
  const hasMedia = (props.images?.length ?? 0) > 0 || Boolean(props.imageURL);
  const showViewCount =
    props.publicId !== undefined && props.viewCount !== undefined;
  const viewBadge =
    showViewCount && hasMedia ? (
      <ViewCount count={props.viewCount as number} variant="badge" />
    ) : undefined;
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
        showToast('Publicação removida.', true);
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
      <Styled.Container
        ref={cardRef}
        id={props.publicId ? `post-${props.publicId}` : undefined}
        {...intentHandlers}
      >
        {props.hidden && (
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

        <PostHeader post={props} isAuthor={isAuthor} />

        <Styled.PostContent>
          {props.title &&
            (isDetail ? (
              <Styled.H2>{props.title}</Styled.H2>
            ) : (
              <Styled.TitleButton type="button" onClick={openDetail}>
                <Styled.H2>{props.title}</Styled.H2>
              </Styled.TitleButton>
            ))}

          <Styled.Texts as="div">
            <div
              style={
                showMore
                  ? undefined
                  : {
                      display: '-webkit-box',
                      WebkitLineClamp: 4,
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
            {richTextPlainText(props.content).length > 99 && (
              <Styled.ShowMore
                type="button"
                onClick={() => setShowMore((value) => !value)}
              >
                {!showMore ? 'Ver mais' : 'Ocultar'}
              </Styled.ShowMore>
            )}
          </Styled.Texts>
        </Styled.PostContent>

        <PostCover
          post={props}
          isDetail={isDetail}
          onOpen={openDetail}
          badge={viewBadge}
        />

        {showViewCount && !hasMedia && (
          <ViewStyled.Footer>
            <ViewCount count={props.viewCount as number} />
          </ViewStyled.Footer>
        )}
        <Styled.BottomDiv>
          <Styled.MetaRow>
            <PostReactions
              myReaction={myReaction}
              reactionCount={reactionCount}
              reactionTypes={reactionTypes}
              reacting={reacting}
              onToggleReaction={(type) => void toggleReaction(type)}
              showReactors={showReactors}
              reactors={reactors}
              onToggleReactors={toggleReactors}
              wrapRef={reactorsRef}
              hasMoreReactors={reactorsQuery.hasNextPage}
              onLoadMoreReactors={() => void reactorsQuery.fetchNextPage()}
              loadingMoreReactors={reactorsQuery.isFetchingNextPage}
            />
            <Styled.CommentButton
              type="button"
              aria-expanded={showComments}
              aria-label={`Comentários, ${commentCount}`}
              onClick={() => setShowComments((value) => !value)}
            >
              <FaRegComment aria-hidden="true" size={18} />
              {commentCount > 0 && <Styled.Count>{commentCount}</Styled.Count>}
            </Styled.CommentButton>
            {props.publicId !== undefined && (
              <>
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
                      type="button"
                      $danger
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
              </>
            )}
          </Styled.MetaRow>
        </Styled.BottomDiv>
        {!isDetail && !showComments && topComment && (
          <TopCommentPreview
            comment={topComment}
            onOpenThread={() => setShowComments(true)}
          />
        )}
        {showComments && props.publicId !== undefined && (
          <PostComments
            postId={props.publicId}
            stickyComposer={isDetail}
            highlightCommentId={highlightCommentId}
            onCountChange={(delta) =>
              setCommentCount((value) => Math.max(0, value + delta))
            }
          />
        )}
      </Styled.Container>
    </>
  );
};
