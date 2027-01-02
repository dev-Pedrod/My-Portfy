import { createPortal } from 'react-dom';

import type { MuteDuration } from '../../types';
import * as Styled from './styles';

const DURATIONS: Array<{ value: MuteDuration; label: string }> = [
  { value: 'SEVEN_DAYS', label: 'Por 7 dias' },
  { value: 'THIRTY_DAYS', label: 'Por 30 dias' },
  { value: 'PERMANENT', label: 'Até eu dessilenciar' },
];

type BlockMuteDialogProps = {
  kind: 'mute' | 'block';
  username: string;
  label: string;
  duration: MuteDuration;
  isPending: boolean;
  onDurationChange: (duration: MuteDuration) => void;
  onCancel: () => void;
  onConfirmMute: () => void;
  onConfirmBlock: () => void;
};

/** Confirmação de silenciar (com duração) ou bloquear, em portal. */
export const BlockMuteDialog = ({
  kind,
  username,
  label,
  duration,
  isPending,
  onDurationChange,
  onCancel,
  onConfirmMute,
  onConfirmBlock,
}: BlockMuteDialogProps) =>
  createPortal(
    <>
      <Styled.Overlay onClick={onCancel} />
      <Styled.Dialog
        role="dialog"
        aria-modal="true"
        aria-label={
          kind === 'mute' ? `Silenciar ${label}` : `Bloquear ${label}`
        }
      >
        {kind === 'mute' ? (
          <>
            <Styled.DialogTitle>Silenciar @{username}?</Styled.DialogTitle>
            <Styled.DialogText>
              As publicações e os comentários de @{username} somem do seu feed,
              da busca e das suas notificações. A pessoa não é avisada, você
              continua seguindo se já seguia e o portfólio dela continua
              acessível.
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
                    onChange={() => onDurationChange(option.value)}
                  />
                  {option.label}
                </Styled.DurationOption>
              ))}
            </Styled.DurationList>
            <Styled.DialogActions>
              <Styled.CancelButton
                type="button"
                disabled={isPending}
                onClick={onCancel}
              >
                Cancelar
              </Styled.CancelButton>
              <Styled.ConfirmButton
                type="button"
                disabled={isPending}
                onClick={onConfirmMute}
              >
                Silenciar
              </Styled.ConfirmButton>
            </Styled.DialogActions>
          </>
        ) : (
          <>
            <Styled.DialogTitle>Bloquear @{username}?</Styled.DialogTitle>
            <Styled.DialogText>
              Vocês deixam de se seguir e o conteúdo um do outro some do feed,
              da busca e das conversas. Nenhum dos dois poderá seguir, comentar
              ou reagir no conteúdo do outro, e menções não geram notificação.
            </Styled.DialogText>
            <Styled.DialogText>
              O portfólio público de @{username} continua visível para você, e o
              seu para essa pessoa. Desbloquear depois não restaura quem seguia
              quem.
            </Styled.DialogText>
            <Styled.DialogActions>
              <Styled.CancelButton
                type="button"
                disabled={isPending}
                onClick={onCancel}
              >
                Cancelar
              </Styled.CancelButton>
              <Styled.ConfirmButton
                type="button"
                disabled={isPending}
                onClick={onConfirmBlock}
              >
                Bloquear
              </Styled.ConfirmButton>
            </Styled.DialogActions>
          </>
        )}
      </Styled.Dialog>
    </>,
    document.body,
  );
