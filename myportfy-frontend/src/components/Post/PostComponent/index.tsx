import { useContext, useEffect, useState } from "react";
import { BsThreeDotsVertical, BsTrashFill } from "react-icons/bs";
import { MdEdit, MdReport } from "react-icons/md";

import { AuthContext } from "../../../contexts/auth";
import { useToast } from "../../../contexts/toast";
import { deletePost } from "../../../service/post.service";
import type { Post as PostType } from "../../../types/post";
import { getApiErrorMessage, getApiStatus } from "../../../utils/api-error";
import { resolveAvatarUrl } from "../../../utils/avatar";
import { timeDifference } from "../../../utils/time-difference";
import { ConfirmAction } from "../../ConfirmAction";
import { PostModal } from "../PostModal";
import * as Styled from "./styles";

type PostProps = {
  props: PostType;
  toggleUpdated: () => void;
};

export const Post = ({ props, toggleUpdated }: PostProps) => {
  const { logout, user } = useContext(AuthContext);
  const { showToast } = useToast();
  const [error, setError] = useState<string | null>(null);
  const [showOptions, setShowOptions] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [showUpdate, setShowUpdate] = useState(false);
  const [showMore, setShowMore] = useState(props.content.length < 100);
  const [isLiked, setLike] = useState(false);
  const [isDeleted, setDeleted] = useState(false);

  const isAuthor = user?.id !== undefined && user.id === props.author?.id;

  useEffect(() => {
    if (!showOptions) {
      return;
    }
    const closeOnOutsideClick = (event: MouseEvent) => {
      const options = document.getElementById("options");
      if (
        event.target instanceof HTMLElement &&
        options !== null &&
        !options.contains(event.target)
      ) {
        setShowOptions(false);
      }
    };
    document.addEventListener("mouseup", closeOnOutsideClick);
    return () => document.removeEventListener("mouseup", closeOnOutsideClick);
  }, [showOptions]);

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
      <Styled.Container>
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
            <Styled.BoostDiv
              role="button"
              tabIndex={0}
              aria-pressed={isLiked}
              aria-label="Impulsionar publicação"
              onClick={() => setLike((value) => !value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setLike((value) => !value);
                }
              }}
            >
              {isLiked ? <Styled.LightningFill /> : <Styled.Lightning />}
            </Styled.BoostDiv>
            <Styled.Texts $fontSmall>
              {props.createdAt ? timeDifference(props.createdAt) : ""}
            </Styled.Texts>
          </Styled.MetaRow>
        </Styled.BottomDiv>
      </Styled.Container>
    </>
  );
};
