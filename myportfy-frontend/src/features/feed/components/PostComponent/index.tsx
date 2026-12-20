import { useEffect, useState, type KeyboardEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { BsThreeDotsVertical, BsTrashFill } from "react-icons/bs";
import { MdEdit, MdReport } from "react-icons/md";
import { FaChevronDown, FaRegComment } from "react-icons/fa";

import { useAuth } from "../../../auth";
import { useToast } from "../../../../shared/ui/toast";
import { useDeletePost } from "../../hooks/usePostMutations";
import {
  useReactors,
  useToggleReaction,
} from "../../../engagement";
import {
  REACTION_OPTIONS,
  type ReactionType,
} from "../../../engagement";
import { PostComments, ReactionIcon } from "../../../engagement";
import type { Post as PostType } from "../../types/post";
import { getApiErrorMessage } from "../../../../shared/api/api-error";
import { resolveAvatarUrl } from "../../../../shared/lib/avatar";
import { imageSrcSet } from "../../../../shared/lib/image-variants";
import { timeDifference } from "../../../../shared/lib/time-difference";
import { ConfirmAction } from "../../../../shared/ui/ConfirmAction";
import { ProfileLink } from "../../../../shared/ui/ProfileLink";
import { PostModal } from "../PostModal";
import * as Styled from "./styles";

type PostProps = {
  props: PostType;
  toggleUpdated: () => void;
  /** "detail" = dentro do modal: texto completo e comentários abertos. */
  variant?: "card" | "detail";
};

export const Post = ({ props, toggleUpdated, variant = "card" }: PostProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const isDetail = variant === "detail";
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
  const [showMore, setShowMore] = useState(isDetail || props.content.length < 100);
  const [commentCount, setCommentCount] = useState(props.commentCount ?? 0);
  const [showComments, setShowComments] = useState(isDetail);
  const [isDeleted, setDeleted] = useState(false);
  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const [showReactors, setShowReactors] = useState(false);
  const {
    isLiked,
    myReaction,
    reactionCount,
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
          "Não foi possível listar quem reagiu.",
        ),
        false,
      );
    }
  }, [reactorsQuery.isError, reactorsQuery.error, showToast]);

  const toggleReaction = async (type: ReactionType = "LIGHTNING") => {
    if (props.id === undefined || reacting) return;
    if (!user) {
      navigate("/signin");
      return;
    }
    setShowReactionPicker(false);
    try {
      await toggleReactionMutation(type);
    } catch (reactionError) {
      showToast(
        getApiErrorMessage(reactionError, "Não foi possível registrar a reação."),
        false,
      );
    }
  };

  const toggleReactors = () => {
    if (props.id === undefined) return;
    setShowReactors((value) => !value);
  };

  const isAuthor = user?.id !== undefined && user.id === props.author?.id;

  const handleDelete = async () => {
    if (props.id === undefined) {
      return;
    }
    try {
      const response = await deletePostMutation.mutateAsync(props.id);
      if (response.status === 204) {
        setDeleted(true);
        setShowDelete(false);
        showToast("Publicação removida.", true);
        toggleUpdated();
      }
    } catch (deleteError) {
      // 403 é falta de permissão (ex.: e-mail não confirmado) e não
      // derruba a sessão; 401 é tratado pelo cliente HTTP (#50).
      setError(
        getApiErrorMessage(deleteError, "Ops! Não foi possível excluir a publicação."),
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
      <Styled.Container id={props.id ? `post-${props.id}` : undefined}>
        {showUpdate && (
          <PostModal
            toggle={() => setShowUpdate(false)}
            isUpdate={true}
            postProps={props}
            toggleUpdated={toggleUpdated}
          />
        )}

        <Styled.Cover
          {...(!isDetail && props.id !== undefined
            ? {
                role: "button",
                tabIndex: 0,
                "aria-label": `Abrir publicação ${props.title ?? ""}`.trim(),
                onClick: openDetail,
                onKeyDown: (event: KeyboardEvent) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    openDetail();
                  }
                },
              }
            : {})}
        >
          {props.imageURL ? (
            <Styled.PostImage
              src={props.imageURL}
              srcSet={imageSrcSet(props.imageURL, [480, 800, 1200, 1600, 2048])}
              sizes={
                isDetail
                  ? "(max-width: 768px) 95vw, 900px"
                  : "(max-width: 768px) 95vw, 640px"
              }
              alt=""
            />
          ) : (
            <Styled.CoverFallback aria-hidden="true">
              {props.title?.charAt(0) ?? "M"}
            </Styled.CoverFallback>
          )}
          {props.categories && props.categories.length > 0 && (
            <Styled.CategoryChip>{props.categories[0].name}</Styled.CategoryChip>
          )}
          <Styled.PostOptionsDiv
            onClick={(event) => {
              event.stopPropagation();
              setShowOptions((value) => !value);
            }}
          >
            <BsThreeDotsVertical aria-hidden="true" />
            <Styled.PostOptionsWrapper $isOpen={showOptions} id="options">
              <Styled.DivOptions>
                <Styled.DivIcon>
                  <MdReport aria-hidden="true" />
                </Styled.DivIcon>
                <Styled.DivText>Denunciar</Styled.DivText>
              </Styled.DivOptions>

              {isAuthor && (
                <>
                  <Styled.DivOptions>
                    <Styled.DivIcon>
                      <MdEdit aria-hidden="true" />
                    </Styled.DivIcon>
                    <Styled.DivText onClick={() => setShowUpdate(true)}>
                      Editar
                    </Styled.DivText>
                  </Styled.DivOptions>

                  <Styled.DivOptions>
                    <Styled.DivIcon>
                      <BsTrashFill aria-hidden="true" />
                    </Styled.DivIcon>
                    <Styled.DivText onClick={() => setShowDelete(true)}>
                      Excluir
                    </Styled.DivText>
                  </Styled.DivOptions>
                </>
              )}
            </Styled.PostOptionsWrapper>
          </Styled.PostOptionsDiv>
        </Styled.Cover>

        <Styled.PostContent>
          {props.title &&
            (isDetail ? (
              <Styled.H2>{props.title}</Styled.H2>
            ) : (
              <Styled.TitleButton type="button" onClick={openDetail}>
                <Styled.H2>{props.title}</Styled.H2>
              </Styled.TitleButton>
            ))}

          <Styled.Texts>
            {showMore
              ? props.content
              : `${props.content.substring(0, 99)}...`}
            {props.content.length > 99 && (
              <Styled.ShowMore
                type="button"
                onClick={() => setShowMore((value) => !value)}
              >
                {!showMore ? "Ver mais" : "Ocultar"}
              </Styled.ShowMore>
            )}
          </Styled.Texts>
        </Styled.PostContent>

        <Styled.BottomDiv>
          <Styled.AuthorRow>
            <ProfileLink username={props.author?.username} ariaLabel={props.author ? `Ver perfil de ${props.author.fullName}` : undefined}>
              <Styled.AuthorImage
                src={resolveAvatarUrl(props.author)}
                alt=""
              />
            </ProfileLink>
            <Styled.AuthorContentDiv>
              <Styled.AuthorName>
                <ProfileLink username={props.author?.username}>
                  {props.author?.fullName}
                </ProfileLink>
                {isAuthor && " • Você"}
              </Styled.AuthorName>
              <Styled.Texts $fontSmall>
                <ProfileLink username={props.author?.username}>
                  @{props.author?.username}
                </ProfileLink>
                {props.updatedAt && " • Editado"}
              </Styled.Texts>
            </Styled.AuthorContentDiv>
          </Styled.AuthorRow>

          <Styled.MetaRow>
            <Styled.ReactionWrap>
              <Styled.BoostDiv
                role="button"
                tabIndex={0}
                aria-pressed={isLiked}
                aria-label={
                  isLiked
                    ? `Remover reação, ${reactionCount} reações`
                    : `Reagir à publicação, ${reactionCount} reações`
                }
                onClick={() => void toggleReaction(myReaction ?? "LIGHTNING")}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    void toggleReaction(myReaction ?? "LIGHTNING");
                  }
                }}
              >
                {myReaction && myReaction !== "LIGHTNING" ? (
                  <ReactionIcon type={myReaction} size={18} />
                ) : isLiked ? (
                  <Styled.LightningFill />
                ) : (
                  <Styled.Lightning />
                )}
              </Styled.BoostDiv>
              <Styled.PickerButton
                type="button"
                aria-label="Escolher tipo de reação"
                aria-expanded={showReactionPicker}
                onClick={() => {
                  if (!user) {
                    navigate("/signin");
                    return;
                  }
                  setShowReactionPicker((value) => !value);
                }}
              >
                <FaChevronDown aria-hidden="true" size={10} />
              </Styled.PickerButton>
              {reactionCount > 0 && (
                <Styled.CountButton
                  type="button"
                  aria-label={`Ver quem reagiu, ${reactionCount} reações`}
                  aria-expanded={showReactors}
                  onClick={toggleReactors}
                >
                  {reactionCount}
                </Styled.CountButton>
              )}
              {showReactionPicker && (
                <Styled.ReactionPicker role="menu" aria-label="Tipos de reação">
                  {REACTION_OPTIONS.map((option) => (
                    <Styled.ReactionOption
                      key={option.type}
                      type="button"
                      role="menuitem"
                      aria-pressed={myReaction === option.type}
                      onClick={() => void toggleReaction(option.type)}
                    >
                      <ReactionIcon type={option.type} /> {option.label}
                    </Styled.ReactionOption>
                  ))}
                </Styled.ReactionPicker>
              )}
              {showReactors && (
                <Styled.ReactorsList aria-label="Quem reagiu">
                  {reactors.length === 0 ? (
                    <Styled.ReactorItem>Carregando...</Styled.ReactorItem>
                  ) : (
                    reactors.map((reactor, index) => (
                      <Styled.ReactorItem key={`${reactor.user?.id ?? index}-${reactor.type}`}>
                        <ReactionIcon type={reactor.type} size={14} />{" "}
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
              <FaRegComment aria-hidden="true" size={18} />{commentCount > 0 && <Styled.Count>{commentCount}</Styled.Count>}
            </Styled.CommentButton>
            <Styled.Texts $fontSmall>
              {props.createdAt ? timeDifference(props.createdAt) : ""}
            </Styled.Texts>
          </Styled.MetaRow>
        </Styled.BottomDiv>
        {showComments && props.id !== undefined && (
          <PostComments
            postId={props.id}
            onCountChange={(delta) =>
              setCommentCount((value) => Math.max(0, value + delta))
            }
          />
        )}
      </Styled.Container>
    </>
  );
};
