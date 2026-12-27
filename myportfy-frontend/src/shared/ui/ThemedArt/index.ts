import { useThemeMode } from '../styles/theme-mode';

/**
 * As ilustrações (unDraw) têm as cores gravadas no SVG — não leem o
 * tema. Cada arte tem uma cópia `*-dark.svg` com a mesma geometria e a
 * paleta remapeada para o escuro. Este hook é o ponto único de escolha
 * pelo modo resolvido, no mesmo espírito do BrandLogo.
 */
export function useThemedArt(light: string, dark: string): string {
  const { resolved } = useThemeMode();
  return resolved === 'dark' ? dark : light;
}
