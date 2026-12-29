import styled from 'styled-components';

import { Card, SecondaryButton } from '../account/styles';

/**
 * Cartão da seção com respiro acima do cabeçalho fixo: quando a
 * navegação com intenção rola até a seção (#1071), o cartão para
 * abaixo da barra superior em vez de ficar escondido atrás dela.
 */
export const SectionCard = styled(Card)`
  scroll-margin-top: 8rem;
`;

/**
 * Voltar com respiro acima: o Form compartilhado da conta é grid
 * sem gap e os formulários irmãos terminam num botão só, então o
 * espaçamento entre os dois botões desta seção é local dela
 * (#1071), sem mudar o ritmo dos outros formulários.
 */
export const BackButton = styled(SecondaryButton)`
  margin-top: 1.2rem;
`;
