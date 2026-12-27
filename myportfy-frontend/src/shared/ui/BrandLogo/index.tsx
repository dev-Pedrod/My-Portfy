import Logo from '../../../assets/images/logo.svg';
import LogoDark from '../../../assets/images/logo-dark.svg';
import LogoMark from '../../../assets/images/logo-m.svg';
import LogoMarkDark from '../../../assets/images/logo-m-dark.svg';
import { useThemeMode, type ResolvedTheme } from '../styles/theme-mode';

type BrandLogoProps = {
  className?: string;
};

type BrandLogoMarkProps = BrandLogoProps & {
  /**
   * Tom forçado do arquivo da marca. Sem ele, a variante segue o
   * tema do app; com ele, quem manda é o tom passado — é o caso do
   * selo do portfólio público, cujo tom é o do template (#916).
   */
  tone?: ResolvedTheme;
};

/**
 * A arte da logo tem as cores gravadas no SVG (não lê o tema), então
 * cada variante é um arquivo com a mesma geometria: o modo resolvido
 * escolhe o arquivo, sem redesenhar a marca.
 */
export const BrandLogo = ({ className }: BrandLogoProps) => {
  const { resolved } = useThemeMode();

  return (
    <img
      className={className}
      src={resolved === 'dark' ? LogoDark : Logo}
      alt=""
    />
  );
};

export const BrandLogoMark = ({ className, tone }: BrandLogoMarkProps) => {
  const { resolved } = useThemeMode();
  const effectiveTone = tone ?? resolved;

  return (
    <img
      className={className}
      src={effectiveTone === 'dark' ? LogoMarkDark : LogoMark}
      alt=""
    />
  );
};
