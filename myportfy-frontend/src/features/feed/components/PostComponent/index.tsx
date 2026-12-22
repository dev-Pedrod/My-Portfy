import { useEffect, useState, type KeyboardEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { BsThreeDotsVertical, BsTrashFill } from 'react-icons/bs';
import { MdEdit, MdReport } from 'react-icons/md';
import { FaRegComment } from 'react-icons/fa';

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
import { ProfileLink } from '../../../../shared/ui/ProfileLink';
import { PostModal } from '../PostModal';
import { FavoriteButton } from '../FavoriteButton';
import { BlockMuteMenuItems } from '../../../social';
import { ReportDialog } from '../../../moderation';
import { RichText } from '../../../../shared/rich-text/RichText';
import { richTextPlainText } from '../../../../shared/rich-text/rich-text';
import * as Styled from './styles';

type PostProps = {
  props: PostType;
  toggleUpdated: () => void;
  /** "detail" = dentro do modal: texto completo e comentários abertos. */
  variant?: 'card' | 'detail';
  highlightCommentId?: number;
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
    if (isDetail || props.id === undefined) return;
    navigate(`/post/${props.id}`, { state: { background: location } });
  };
  const { user } = useAuth();
  const deletePostMutation = useDeletePost();
  const { showToast } = useToast();
  const [error, setError] = useState<string | null>(null);
  const [showOptions, setShowOptions] = useState(false);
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
  const reactorsQuery = useReactors(props.id, showReactors);
  const reactors = reactorsQuery.data?.items ?? [];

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
    if (props.id === undefined || reacting) return;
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
    if (props.id === undefined) return;
    setShowReactors((value) => !value);
  };

  const isAuthor = user?.id !== undefined && user.id === props.author?.id;
  const optionsRef = useCloseOnOutside<HTMLDivElement>(showOptions, () =>
    setShowOptions(false),
  );
  const postOptions = (
    <Styled.PostOptionsDiv ref={optionsRef} $static={!props.imageURL}>
      <Styled.PostOptionsButton
        type="button"
        aria-label="Opções da publicação"
        aria-haspopup="menu"
        aria-expanded={showOptions}
        onClick={(event) => {
          event.stopPropagation();
          setShowOptions((value) => !value);
        }}
      >
        <BsThreeDotsVertical aria-hidden="true" />
      </Styled.PostOptionsButton>
      <Styled.PostOptionsWrapper
        $isOpen={showOptions}
        role="menu"
        aria-label="Opções da publicação"
      >
        {!isAuthor && (
          <Styled.DivOptions
            type="button"
            role="menuitem"
            aria-label="Denunciar publicação"
            onClick={() => {
              setShowOptions(false);
              if (!user) {
                navigate('/signin');
                return;
              }
              setShowReport(true);
            }}
          >
            <Styled.DivIcon>
              <MdReport aria-hidden="true" />
            </Styled.DivIcon>
            <Styled.DivText>Denunciar</Styled.DivText>
          </Styled.DivOptions>
        )}
        {!isAuthor && user && props.author?.username && (
          <BlockMuteMenuItems
            username={props.author.username}
            displayName={props.author.fullName}
            mutedByMe={props.author.mutedByMe}
            blockedByMe={props.author.blockedByMe}
            onCloseMenu={() => setShowOptions(false)}
          />
        )}
        {isAuthor && (
          <>
            <Styled.DivOptions
              type="button"
              role="menuitem"
              onClick={() => {
                setShowOptions(false);
                setShowUpdate(true);
              }}
            >
              <Styled.DivIcon>
                <MdEdit aria-hidden="true" />
              </Styled.DivIcon>
              <Styled.DivText>Editar</Styled.DivText>
            </Styled.DivOptions>
            <Styled.DivOptions
              type="button"
              role="menuitem"
              onClick={() => {
                setShowOptions(false);
                setShowDelete(true);
              }}
            >
              <Styled.DivIcon>
                <BsTrashFill aria-hidden="true" />
              </Styled.DivIcon>
              <Styled.DivText>Excluir</Styled.DivText>
            </Styled.DivOptions>
          </>
        )}
      </Styled.PostOptionsWrapper>
    </Styled.PostOptionsDiv>
  );

  const handleDelete = async () => {
    if (props.id === undefined) {
      return;
    }
    try {
      const response = await deletePostMutation.mutateAsync(props.id);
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
        />
      )}
      {showReport && props.id !== undefined && (
        <ReportDialog
          targetType="POST"
          targetId={props.id}
          onClose={() => setShowReport(false)}
        />
      )}
      <Styled.Container id={props.id ? `post-${props.id}` : undefined}>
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

        <Styled.AuthorRow>
          <ProfileLink
            username={props.author?.username}
            ariaLabel={
              props.author
                ? `Ver perfil de ${props.author.fullName}`
                : undefined
            }
          >
            <Styled.AuthorImage src={resolveAvatarUrl(props.author)} alt="" />
          </ProfileLink>
          <Styled.AuthorContentDiv>
            <Styled.AuthorName>
              <ProfileLink username={props.author?.username}>
                {props.author?.fullName}
              </ProfileLink>
              {isAuthor && ' • Você'}
            </Styled.AuthorName>
            <Styled.Texts $fontSmall>
              <ProfileLink username={props.author?.username}>
                @{props.author?.username}
              </ProfileLink>
              {props.createdAt ? ` • ${timeDifference(props.createdAt)}` : ''}
              {props.updatedAt && ' • Editado'}
            </Styled.Texts>
          </Styled.AuthorContentDiv>
          {postOptions}
        </Styled.AuthorRow>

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

        {props.imageURL ? (
          <Styled.Cover
            $detail={isDetail}
            {...(!isDetail && props.id !== undefined
              ? {
                  role: 'button',
                  tabIndex: 0,
                  'aria-label': `Abrir publicação ${props.title ?? ''}`.trim(),
                  onClick: openDetail,
                  onKeyDown: (event: KeyboardEvent) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      openDetail();
                    }
                  },
                }
              : {})}
          >
            <Styled.PostImage
              $detail={isDetail}
              src={props.imageURL}
              srcSet={imageSrcSet(
                props.imageURL,
                isDetail ? [800, 1200, 1600, 2048] : [480, 800, 1200],
              )}
              sizes={
                isDetail
                  ? '(max-width: 768px) 95vw, 900px'
                  : '(max-width: 768px) 95vw, 640px'
              }
              loading={isDetail ? 'eager' : 'lazy'}
              decoding="async"
              alt=""
            />
          </Styled.Cover>
        ) : null}

        <Styled.BottomDiv>
          <Styled.MetaRow>
            <Styled.ReactionWrap>
              <ReactionButton
                myReaction={myReaction}
                reactionCount={reactionCount}
                ariaLabel="Reagir à publicação"
                disabled={reacting}
                onToggle={(type) => void toggleReaction(type)}
              />
              {reactionCount > 0 && (
                <Styled.CountButton
                  type="button"
                  aria-label={`Ver quem reagiu, ${reactionCount} reações`}
                  aria-expanded={showReactors}
                  onClick={toggleReactors}
                >
                  <ReactionTypeIcons types={reactionTypes} /> {reactionCount}
                </Styled.CountButton>
              )}
              {showReactors && (
                <Styled.ReactorsList aria-label="Quem reagiu">
                  {reactors.length === 0 ? (
                    <Styled.ReactorItem>Carregando...</Styled.ReactorItem>
                  ) : (
                    reactors.map((reactor, index) => (
                      <Styled.ReactorItem
                        key={`${reactor.user?.id ?? index}-${reactor.type}`}
                      >
                        <ReactionIcon type={reactor.type} size={14} />{' '}
                        <ProfileLink username={reactor.user?.username}>
                          {reactor.user?.fullName} (@{reactor.user?.username})
                        </ProfileLink>
                      </Styled.ReactorItem>
                    ))
                  )}
                </Styled.ReactorsList>
              )}
            </Styled.ReactionWrap>
            <Styled.CommentButton
              type="button"
              aria-expanded={showComments}
              aria-label={`Comentários, ${commentCount}`}
              onClick={() => setShowComments((value) => !value)}
            >
              <FaRegComment aria-hidden="true" size={18} />
              {commentCount > 0 && <Styled.Count>{commentCount}</Styled.Count>}
            </Styled.CommentButton>
            {props.id !== undefined && (
              <FavoriteButton
                postId={props.id}
                favoritedByMe={props.favoritedByMe}
              />
            )}
          </Styled.MetaRow>
        </Styled.BottomDiv>
        {!isDetail && !showComments && topComment && (
          <TopCommentPreview
            comment={topComment}
            onOpenThread={() => setShowComments(true)}
          />
        )}
        {showComments && props.id !== undefined && (
          <PostComments
            postId={props.id}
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
