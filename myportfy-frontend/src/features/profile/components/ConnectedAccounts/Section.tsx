import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';

import { useToast } from '../../../../shared/ui/toast';
import * as AccountStyled from '../account/styles';
import { ConnectedAccounts } from '.';

/**
 * Card de contas conectadas das Configurações, com o aviso do
 * retorno do fluxo de vínculo (o back redireciona para cá com
 * `?external=linked|conflict`): toast uma única vez e o parâmetro
 * sai da URL.
 */
export const ConnectedAccountsSection = () => {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const notified = useRef(false);

  useEffect(() => {
    const external = searchParams.get('external');
    if (!external || notified.current) return;
    notified.current = true;
    if (external === 'linked') {
      showToast('Conta conectada com sucesso.', true);
    } else if (external === 'conflict') {
      showToast(
        'Essa conta do provedor já está vinculada a outro usuário.',
        false,
      );
    }
    const next = new URLSearchParams(searchParams);
    next.delete('external');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, showToast]);

  return (
    <AccountStyled.Card>
      <AccountStyled.CardTitle>Contas conectadas</AccountStyled.CardTitle>
      <AccountStyled.CardText>
        Entre também com um provedor externo, sem senha nova. Conectar não
        mistura contas: o vínculo só acontece aqui, com você já logado, e
        desconectar o seu único meio de entrada não é permitido.
      </AccountStyled.CardText>
      <ConnectedAccounts />
    </AccountStyled.Card>
  );
};
