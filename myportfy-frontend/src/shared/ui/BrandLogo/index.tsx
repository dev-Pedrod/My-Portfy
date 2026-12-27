import Logo from '../../../assets/images/logo.svg';
import LogoDark from '../../../assets/images/logo-dark.svg';
import LogoMark from '../../../assets/images/logo-m.svg';
import LogoMarkDark from '../../../assets/images/logo-m-dark.svg';
import { useThemeMode } from '../styles/theme-mode';

type BrandLogoProps = {
  className?: string;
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

export const BrandLogoMark = ({ className }: BrandLogoProps) => {
  const { resolved } = useThemeMode();

  return (
    <img
      className={className}
      src={resolved === 'dark' ? LogoMarkDark : LogoMark}
      alt=""
    />
  );
};
