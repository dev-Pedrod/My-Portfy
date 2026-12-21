import { FaCheck, FaUserPlus } from "react-icons/fa";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../../../auth";
import { getApiErrorMessage } from "../../../../shared/api/api-error";
import { useToast } from "../../../../shared/ui/toast";
import { useToggleFollow } from "../../hooks/useFollow";
import * as Styled from "./styles";

type FollowButtonProps = {
  username: string;
  followedByMe?: boolean;
  compact?: boolean;
  /** Nome exibido para o rótulo acessível (ex.: "Seguir Ana"). */
  displayName?: string;
  onToggled?: (followed: boolean) => void;
};

/**
 * Botão Seguir/Seguindo otimista com rollback. Não aparece para o
 * próprio usuário; anônimo vai ao login.
 */
export const FollowButton = ({
  username,
  followedByMe = false,
  compact = false,
  displayName,
  onToggled,
}: FollowButtonProps) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { followed, toggle, isPending } = useToggleFollow(
    username,
    followedByMe,
  );

  if (user?.username?.toLowerCase() === username.toLowerCase()) {
    return null;
  }

  const label = displayName ?? `@${username}`;
  const handleClick = async () => {
    if (!user) {
      navigate("/signin");
      return;
    }
    try {
      await toggle();
      onToggled?.(!followed);
    } catch (error) {
      showToast(
        getApiErrorMessage(
          error,
          followed
            ? "Não foi possível deixar de seguir."
            : "Não foi possível seguir.",
        ),
        false,
      );
    }
  };

  return (
    <Styled.Button
      type="button"
      $followed={followed}
      $compact={compact}
      aria-pressed={followed}
      aria-label={
        followed ? `Deixar de seguir ${label}` : `Seguir ${label}`
      }
      disabled={isPending}
      onClick={(event) => {
        event.stopPropagation();
        void handleClick();
      }}
    >
      {followed ? (
        <FaCheck aria-hidden="true" />
      ) : (
        <FaUserPlus aria-hidden="true" />
      )}
      {followed ? "Seguindo" : "Seguir"}
    </Styled.Button>
  );
};
