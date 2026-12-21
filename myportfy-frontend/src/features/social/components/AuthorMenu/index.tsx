import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BsThreeDotsVertical } from "react-icons/bs";
import { FaBan, FaVolumeMute, FaVolumeUp } from "react-icons/fa";
import { MdBlock } from "react-icons/md";

import { getApiErrorMessage } from "../../../../shared/api/api-error";
import { useToast } from "../../../../shared/ui/toast";
import { useAuth } from "../../../auth";
import { useBlockMute } from "../../hooks/useBlockMute";
import type { MuteDuration } from "../../types";
import * as Styled from "./styles";

type AuthorMenuProps = {
  username: string;
  displayName?: string | null;
  mutedByMe?: boolean | null;
  blockedByMe?: boolean | null;
  /** Chamado após bloquear/desbloquear/silenciar/dessilenciar. */
  onChanged?: () => void;
};

const DURATIONS: Array<{ value: MuteDuration; label: string }> = [
  { value: "SEVEN_DAYS", label: "Por 7 dias" },
  { value: "THIRTY_DAYS", label: "Por 30 dias" },
  { value: "PERMANENT", label: "Até eu dessilenciar" },
];

/**
 * Itens Silenciar/Bloquear (e desfazer) com confirmação, para reusar
 * no menu do card e no menu próprio do autor. Silenciar é invisível
 * para o outro lado; bloquear explica as consequências antes.
 */
export const BlockMuteMenuItems = ({
  username,
  displayName,
  mutedByMe,
  blockedByMe,
  onChanged,
  onCloseMenu,
}: AuthorMenuProps & { onCloseMenu?: () => void }) => {
  const { showToast } = useToast();
  const { muted, blocked, mute, unmute, block, unblock, isPending } =
    useBlockMute(username, Boolean(mutedByMe), Boolean(blockedByMe));
  const [dialog, setDialog] = useState<"mute" | "block" | null>(null);
  const [duration, setDuration] = useState<MuteDuration>("PERMANENT");
  const label = displayName ?? `@${username}`;

  useEffect(() => {
    if (!dialog) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDialog(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [dialog]);

  const run = async (
    action: () => Promise<unknown>,
    success: string,
    failure: string,
  ) => {
    try {
      await action();
      setDialog(null);
      onCloseMenu?.();
      onChanged?.();
      showToast(success, true);
    } catch (error) {
      showToast(getApiErrorMessage(error, failure), false);
    }
  };

  return (
    <>
      {muted ? (
        <Styled.MenuItem
          type="button"
          role="menuitem"
          disabled={isPending}
          aria-label={`Dessilenciar ${label}`}
          onClick={(event) => {
            event.stopPropagation();
            void run(
              unmute,
              `Você dessilenciou @${username}.`,
              "Não foi possível dessilenciar.",
            );
          }}
        >
          <FaVolumeUp aria-hidden="true" />
          Dessilenciar @{username}
        </Styled.MenuItem>
      ) : (
        <Styled.MenuItem
          type="button"
          role="menuitem"
          disabled={isPending}
          aria-label={`Silenciar ${label}`}
          onClick={(event) => {
            event.stopPropagation();
            setDialog("mute");
          }}
        >
          <FaVolumeMute aria-hidden="true" />
          Silenciar @{username}
        </Styled.MenuItem>
      )}
      {blocked ? (
        <Styled.MenuItem
          type="button"
          role="menuitem"
          disabled={isPending}
          aria-label={`Desbloquear ${label}`}
          onClick={(event) => {
            event.stopPropagation();
            void run(
              unblock,
              `Você desbloqueou @${username}.`,
              "Não foi possível desbloquear.",
            );
          }}
        >
          <FaBan aria-hidden="true" />
          Desbloquear @{username}
        </Styled.MenuItem>
      ) : (
        <Styled.MenuItem
          type="button"
          role="menuitem"
          disabled={isPending}
          aria-label={`Bloquear ${label}`}
          onClick={(event) => {
            event.stopPropagation();
            setDialog("block");
          }}
        >
          <MdBlock aria-hidden="true" />
          Bloquear @{username}
        </Styled.MenuItem>
      )}

      {dialog &&
        createPortal(
          <>
            <Styled.Overlay onClick={() => setDialog(null)} />
            <Styled.Dialog
              role="dialog"
              aria-modal="true"
              aria-label={
                dialog === "mute"
                  ? `Silenciar ${label}`
                  : `Bloquear ${label}`
              }
            >
              {dialog === "mute" ? (
                <>
                  <Styled.DialogTitle>
                    Silenciar @{username}?
                  </Styled.DialogTitle>
                  <Styled.DialogText>
                    As publicações e os comentários de @{username} somem
                    do seu feed, da busca e das suas notificações. A
                    pessoa não é avisada, você continua seguindo se já
                    seguia e o portfólio dela continua acessível.
                  </Styled.DialogText>
                  <Styled.DurationList
                    role="radiogroup"
                    aria-label="Duração do silêncio"
                  >
                    {DURATIONS.map((option) => (
                      <Styled.DurationOption
                        key={option.value}
                        $selected={duration === option.value}
                      >
                        <input
                          type="radio"
                          name={`mute-duration-${username}`}
                          value={option.value}
                          checked={duration === option.value}
                          onChange={() => setDuration(option.value)}
                        />
                        {option.label}
                      </Styled.DurationOption>
                    ))}
                  </Styled.DurationList>
                  <Styled.DialogActions>
                    <Styled.CancelButton
                      type="button"
                      disabled={isPending}
                      onClick={() => setDialog(null)}
                    >
                      Cancelar
                    </Styled.CancelButton>
                    <Styled.ConfirmButton
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        void run(
                          () => mute(duration),
                          `Você silenciou @${username}.`,
                          "Não foi possível silenciar.",
                        )
                      }
                    >
                      Silenciar
                    </Styled.ConfirmButton>
                  </Styled.DialogActions>
                </>
              ) : (
                <>
                  <Styled.DialogTitle>
                    Bloquear @{username}?
                  </Styled.DialogTitle>
                  <Styled.DialogText>
                    Vocês deixam de se seguir e o conteúdo um do outro
                    some do feed, da busca e das conversas. Nenhum dos
                    dois poderá seguir, comentar ou reagir no conteúdo
                    do outro, e menções não geram notificação.
                  </Styled.DialogText>
                  <Styled.DialogText>
                    O portfólio público de @{username} continua visível
                    para você, e o seu para essa pessoa. Desbloquear
                    depois não restaura quem seguia quem.
                  </Styled.DialogText>
                  <Styled.DialogActions>
                    <Styled.CancelButton
                      type="button"
                      disabled={isPending}
                      onClick={() => setDialog(null)}
                    >
                      Cancelar
                    </Styled.CancelButton>
                    <Styled.ConfirmButton
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        void run(
                          block,
                          `Você bloqueou @${username}.`,
                          "Não foi possível bloquear.",
                        )
                      }
                    >
                      Bloquear
                    </Styled.ConfirmButton>
                  </Styled.DialogActions>
                </>
              )}
            </Styled.Dialog>
          </>,
          document.body,
        )}
    </>
  );
};

/**
 * Menu próprio do autor (três pontos) para portfólio e busca.
 * Não aparece para o próprio usuário nem para anônimo.
 */
export const AuthorMenu = (props: AuthorMenuProps) => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const label = props.displayName ?? `@${props.username}`;

  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      // O diálogo de confirmação vive em portal fora do menu:
      // clicar nele não fecha (senão desmonta os itens no meio).
      if (
        event.target instanceof Element &&
        event.target.closest('[role="dialog"]')
      ) {
        return;
      }
      if (
        event.target instanceof Node &&
        wrapRef.current &&
        !wrapRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user || user.username?.toLowerCase() === props.username.toLowerCase()) {
    return null;
  }

  return (
    <Styled.Wrap ref={wrapRef}>
      <Styled.MenuButton
        type="button"
        aria-label={`Opções de ${label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((value) => !value);
        }}
      >
        <BsThreeDotsVertical aria-hidden="true" />
      </Styled.MenuButton>
      {open && (
        <Styled.Menu role="menu" aria-label={`Opções de ${label}`}>
          <BlockMuteMenuItems
            {...props}
            onCloseMenu={() => setOpen(false)}
          />
        </Styled.Menu>
      )}
    </Styled.Wrap>
  );
};
