import { Link } from 'react-router-dom';

import pageNotFoundArt from '../../assets/images/page-not-found.svg';
import pageNotFoundArtDark from '../../assets/images/page-not-found-dark.svg';
import { useThemedArt } from '../../shared/ui/ThemedArt';

import * as Styled from './styles';

/**
 * Página 404 padrão do produto: qualquer endereço que não casa com
 * nenhuma rota cai aqui — nunca mais na tela de "portfólio não
 * encontrado", que é só do portfólio (`/p/:username` inexistente).
 * A linguagem visual é a mesma das telas de estado do portfólio:
 * título grande navy, texto discreto e um botão de volta.
 *
 * A ilustração é a "Page not found" do unDraw, escolhida pelo João
 * entre três candidatas. Cada tema tem a sua cópia: na escura
 * (`page-not-found-dark.svg`), além do verde no sálvia da paleta, os
 * traços dos numerais são clareados — na arte original eles são de
 * ardósia escura e sumiam sobre o fundo escuro.
 */
export const NotFoundPage = () => {
  const art = useThemedArt(pageNotFoundArt, pageNotFoundArtDark);

  return (
    <Styled.Wrap>
      <Styled.Art src={art} alt="" />
      <h1>Página não encontrada</h1>
      <p>
        O endereço que você acessou não existe ou pode ter sido movido. Confira
        o endereço ou volte para o início.
      </p>
      <Link to="/">Voltar para o MyPortfy</Link>
    </Styled.Wrap>
  );
};
