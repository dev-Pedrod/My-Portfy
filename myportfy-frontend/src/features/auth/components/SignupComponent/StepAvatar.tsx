import type { AvatarSelection } from '../../../../shared/lib/personas';
import { AvatarLibrary } from '../../../../shared/ui/AvatarLibrary';
import * as Styled from './styles';
import * as Wizard from './wizard-styles';

type StepAvatarProps = {
  value: AvatarSelection;
  onSelect: (selection: AvatarSelection) => void;
};

/**
 * Etapa 2, Escolha seu avatar: a biblioteca de avatares com a
 * bolinha padrão como primeira opção e o montador para quem quer
 * montar o próprio. Etapa opcional: pular mantém o padrão, e dá
 * para trocar depois no perfil.
 */
export const StepAvatar = ({ value, onSelect }: StepAvatarProps) => (
  <Wizard.StepSlide>
    <Styled.StepHeading id="signup-avatar-heading" tabIndex={-1}>
      Escolha seu avatar
    </Styled.StepHeading>
    <AvatarLibrary value={value} onSelect={onSelect} />
  </Wizard.StepSlide>
);
