import styled from 'styled-components';

import { Card } from '../account/styles';

/**
 * Cartão da seção com respiro acima do cabeçalho fixo: quando a
 * navegação com intenção rola até a seção (#1071), o cartão para
 * abaixo da barra superior em vez de ficar escondido atrás dela.
 */
export const SectionCard = styled(Card)`
  scroll-margin-top: 8rem;
`;
