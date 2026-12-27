// styles
import * as Styled from './styles';

// components
import { BrandLogoMark } from '../../../../shared/ui/BrandLogo';

/**
 * Assinatura da plataforma no fim da página pública do portfólio:
 * faixa sutil e a faixa inteira é um link para a página inicial.
 * A faixa acompanha o TOM do template (prop `dark`, decidida pela
 * luminância do fundo do portfólio): sobre template escuro usa a
 * paleta escura do produto, senão a clara. O glifo segue o mesmo
 * tom (prop `tone` da marca), nunca o tema do app de quem visita —
 * o selo é conteúdo do portfólio (regra da #936). Só entra no modo
 * público — nunca no editor nem na prévia. Ordem: a marca primeiro
 * e a frase "Feito com MyPortfy" depois, numa fonte só.
 */
export const MadeWithBadge = ({ dark = false }: { dark?: boolean }) => (
  <Styled.MadeWithBar $dark={dark} data-tone={dark ? 'dark' : 'light'}>
    <Styled.MadeWithLink
      $dark={dark}
      to="/"
      aria-label="Feito com MyPortfy — ir para a página inicial"
    >
      <Styled.MadeWithMark aria-hidden="true">
        <BrandLogoMark tone={dark ? 'dark' : 'light'} />
      </Styled.MadeWithMark>
      <span>Feito com MyPortfy</span>
    </Styled.MadeWithLink>
  </Styled.MadeWithBar>
);
