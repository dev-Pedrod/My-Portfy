import { FaCheck, FaEnvelope, FaLock, FaSmile, FaUser } from 'react-icons/fa';

import type { SignupStep } from './signup-form';
import * as Wizard from './wizard-styles';

const STEPS = [
  { step: 1 as SignupStep, label: 'Sobre você', Icon: FaUser },
  { step: 2 as SignupStep, label: 'Seu avatar', Icon: FaSmile },
  { step: 3 as SignupStep, label: 'Sua conta', Icon: FaEnvelope },
  { step: 4 as SignupStep, label: 'Sua senha', Icon: FaLock },
];

/**
 * Só os ícones das etapas, ligados pela linha que pinta de
 * menta ao avançar: sem rótulo sob o ícone e sem contador de
 * etapa (o nome de cada etapa fica só no rótulo acessível).
 */
export const StepIndicator = ({ current }: { current: SignupStep }) => (
  <Wizard.StepsBar aria-label="Progresso do cadastro">
    {STEPS.map(({ step, label, Icon }) => {
      const state =
        step < current ? 'done' : step === current ? 'current' : 'todo';
      return (
        <Wizard.StepItem
          key={step}
          $state={state}
          aria-label={label}
          aria-current={state === 'current' ? 'step' : undefined}
        >
          <Wizard.StepIcon $state={state}>
            {state === 'done' ? (
              <FaCheck aria-hidden="true" />
            ) : (
              <Icon aria-hidden="true" />
            )}
          </Wizard.StepIcon>
        </Wizard.StepItem>
      );
    })}
  </Wizard.StepsBar>
);
