import { FaCheck, FaEnvelope, FaLock, FaUser } from 'react-icons/fa';

import type { SignupStep } from './signup-form';
import * as Wizard from './wizard-styles';

const STEPS = [
  { step: 1 as SignupStep, label: 'Sobre você', Icon: FaUser },
  { step: 2 as SignupStep, label: 'Sua conta', Icon: FaEnvelope },
  { step: 3 as SignupStep, label: 'Sua senha', Icon: FaLock },
];

/** Etapas nomeadas com ícones, ligadas pela linha que pinta de menta. */
export const StepIndicator = ({ current }: { current: SignupStep }) => (
  <>
    <Wizard.StepsBar aria-label="Progresso do cadastro">
      {STEPS.map(({ step, label, Icon }) => {
        const state =
          step < current ? 'done' : step === current ? 'current' : 'todo';
        return (
          <Wizard.StepItem
            key={step}
            $state={state}
            aria-current={state === 'current' ? 'step' : undefined}
          >
            <Wizard.StepIcon $state={state}>
              {state === 'done' ? (
                <FaCheck aria-hidden="true" />
              ) : (
                <Icon aria-hidden="true" />
              )}
            </Wizard.StepIcon>
            {label}
          </Wizard.StepItem>
        );
      })}
    </Wizard.StepsBar>
    <Wizard.StepCount>Etapa {current} de 3</Wizard.StepCount>
  </>
);
