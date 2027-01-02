import { useTheme } from 'styled-components';

import * as Wizard from './wizard-styles';

/**
 * Chuva de confetes da tela de sucesso (#586), nas cores da casa
 * (menta/navy) do tema vigente (#909): no escuro o `navy` é a cor
 * de texto clara — o navy do tema claro sumia sobre o fundo.
 * Peças geradas por índice — sem aleatoriedade a cada render — e
 * desligadas com prefers-reduced-motion (no estilo).
 */
export const Confetti = () => {
  const theme = useTheme();
  const colors = [
    theme.colors.mint,
    theme.colors.mintStrong,
    theme.colors.navy,
    theme.colors.mintDark,
  ];

  return (
    <div aria-hidden="true">
      {Array.from({ length: 28 }, (_, index) => (
        <Wizard.ConfettiPiece
          key={index}
          $left={4 + ((index * 37) % 92)}
          $delay={(index % 7) * 0.18}
          $color={colors[index % colors.length]}
          $round={index % 3 === 0}
        />
      ))}
    </div>
  );
};
