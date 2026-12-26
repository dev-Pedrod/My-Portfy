import * as Wizard from './wizard-styles';

const COLORS = ['#A0F3D0', '#5CEBAE', '#101522', '#0E7A4F'];

/**
 * Chuva de confetes da tela de sucesso (#586), nas cores da casa
 * (menta/navy). Peças geradas por índice — sem aleatoriedade a cada
 * render — e desligadas com prefers-reduced-motion (no estilo).
 */
export const Confetti = () => (
  <div aria-hidden="true">
    {Array.from({ length: 28 }, (_, index) => (
      <Wizard.ConfettiPiece
        key={index}
        $left={(index * 37) % 100}
        $delay={(index % 7) * 0.18}
        $color={COLORS[index % COLORS.length]}
        $round={index % 3 === 0}
      />
    ))}
  </div>
);
