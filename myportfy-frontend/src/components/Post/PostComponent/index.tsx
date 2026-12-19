import { useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BsThreeDotsVertical, BsTrashFill } from "react-icons/bs";
import { MdEdit, MdReport } from "react-icons/md";
import { FaChevronDown, FaRegComment } from "react-icons/fa";

import { AuthContext } from "../../../contexts/auth";
import { useToast } from "../../../shared/ui/toast";
import { deletePost } from "../../../service/post.service";
import {
  getPostReactions,
  reactToPost,
  unreactToPost,
} from "../../../service/interaction.service";
import {
  REACTION_OPTIONS,
  type ReactionType,
  type ReactionUser,
} from "../../../types/interaction";
import { PostComments } from "../PostComments";
import type { Post as PostType } from "../../../types/post";
import { getApiErrorMessage, getApiStatus } from "../../../shared/api/api-error";
import { resolveAvatarUrl } from "../../../shared/lib/avatar";
import { timeDifference } from "../../../shared/lib/time-difference";
import { ConfirmAction } from "../../ConfirmAction";
import { PostModal } from "../PostModal";
import * as Styled from "./styles";

type PostProps = {
  props: PostType;
  toggleUpdated: () => void;
};

export const Post = ({ props, toggleUpdated }: PostProps) => {
  const { logout, user } = useContext(AuthContext);
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [error, setError] = useState<string | null>(null);
  const [showOptions, setShowOptions] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [showUpdate, setShowUpdate] = useState(false);
  const [showMore, setShowMore] = useState(props.content.length < 100);
  const [isLiked, setLike] = useState(Boolean(props.reactedByMe));
  const [reactionCount, setReactionCount] = useState(props.reactionCount ?? 0);
  const [commentCount, setCommentCount] = useState(props.commentCount ?? 0);
  const [showComments, setShowComments] = useState(false);
  const [reacting, setReacting] = useState(false);
  const [isDeleted, setDeleted] = useState(false);
  const [myReaction, setMyReaction] = useState<ReactionType | null>(
    props.myReactionType ?? (props.reactedByMe ? "LIGHTNING" : null),
  );
  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const [showReactors, setShowReactors] = useState(false);
  const [reactors, setReactors] = useState<ReactionUser[]>([]);

  useEffect(() => {
    setLike(Boolean(props.reactedByMe));
    setMyReaction(
      props.myReactionType ?? (props.reactedByMe ? "LIGHTNING" : null),
    );
    setReactionCount(props.reactionCount ?? 0);
    setCommentCount(props.commentCount ?? 0);
  }, [
    props.reactedByMe,
    props.myReactionType,
    props.reactionCount,
    props.commentCount,
  ]);

  const toggleReaction = async (type: ReactionType = "LIGHTNING") => {
    if (props.id === undefined || reacting) return;
    if (!user) {
      navigate("/signin");
      return;
    }
    const previous = { liked: isLiked, count: reactionCount, mine: myReaction };
    const removing = previous.mine === type;
    // Otimista: acende na hora e reconcilia com a resposta da API.
    setLike(!removing);
    setMyReaction(removing ? null : type);
    setReactionCount(
      Math.max(
        0,
        previous.count + (removing ? -1 : previous.mine ? 0 : 1),
      ),
    );
    setShowReactionPicker(false);
    setReacting(true);
    try {
      const result = removing
        ? await unreactToPost(props.id)
        : await reactToPost(props.id, type);
      setLike(result.reactedByMe);
      setMyReaction(result.reactedByMe ? result.type : null);
      setReactionCount(result.reactionCount);
    } catch (reactionError) {
      setLike(previous.liked);
      setMyReaction(previous.mine);
      setReactionCount(previous.count);
      showToast(
        getApiErrorMessage(reactionError, "Não foi possível registrar a reação."),
        false,
      );
    } finally {
      setReacting(false);
    }
  };

  const toggleReactors = async () => {
    if (props.id === undefined) return;
    const next = !showReactors;
    setShowReactors(next);
    if (!next) return;
    try {
      const page = await getPostReactions(props.id);
      setReactors(page.items);
    } catch (reactorsError) {
      showToast(
        getApiErrorMessage(reactorsError, "Não foi possível listar quem reagiu."),
        false,
      );
    }
  };

  const isAuthor = user?.id !== undefined && user.id === props.author?.id;

  const handleDelete = async () => {
    if (props.id === undefined) {
      return;
    }
    try {
      const response = await deletePost(props.id);
      if (response.status === 204) {
        setDeleted(true);
        setShowDelete(false);
        showToast("Publicação removida.", true);
      }
    } catch (deleteError) {
      setError(
        getApiErrorMessage(deleteError, "Ops! Não foi possível excluir a publicação."),
      );
      // 403 é falta de permissão (ex.: e-mail não confirmado), não
      // sessão inválida: só 401 encerra a sessão (#50).
      if (getApiStatus(deleteError) === 401) {
        showToast("Você foi desconectado por motivos de segurança.", false);
        void logout();
      }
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

        <Styled.Cover>
          {props.imageURL ? (
            <Styled.PostImage src={props.imageURL} alt="" />
          ) : (
            <Styled.CoverFallback aria-hidden="true">
              {props.title?.charAt(0) ?? "M"}
            </Styled.CoverFallback>
          )}
          {props.categories && props.categories.length > 0 && (
            <Styled.CategoryChip>{props.categories[0].name}</Styled.CategoryChip>
          )}
          <Styled.PostOptionsDiv
            onClick={() => setShowOptions((value) => !value)}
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
          {props.title && <Styled.H2>{props.title}</Styled.H2>}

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
            <Styled.AuthorImage
              src={resolveAvatarUrl(props.author)}
              alt={props.author ? `Foto de ${props.author.fullName}` : ""}
            />
            <Styled.AuthorContentDiv>
              <Styled.AuthorName>
                {props.author?.fullName}
                {isAuthor && " • Você"}
              </Styled.AuthorName>
              <Styled.Texts $fontSmall>
                @{props.author?.username}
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
                  <span aria-hidden="true">
                    {REACTION_OPTIONS.find((o) => o.type === myReaction)?.emoji}
                  </span>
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
                  onClick={() => void toggleReactors()}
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
                      <span aria-hidden="true">{option.emoji}</span> {option.label}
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
                        <span aria-hidden="true">
                          {REACTION_OPTIONS.find((o) => o.type === reactor.type)?.emoji}
                        </span>{" "}
                        {reactor.user?.fullName} (@{reactor.user?.username})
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
