import { useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '../../../../shared/api/query-keys';
import { confirmAccount } from '../../api/auth';
import { TokenLanding } from '../../components/TokenLanding';

/**
 * Página do link de confirmação de conta (#1057): o e-mail aponta
 * para cá e a página chama o endpoint existente por baixo, em vez
 * da resposta crua da API. Se a sessão do próprio usuário estiver
 * aberta, o back renova o cookie e o "me" é invalidado para o
 * aviso de confirmação sumir sem novo login.
 */
export const ConfirmEmailPage = () => {
  const queryClient = useQueryClient();
  return (
    <TokenLanding
      pageTitle="Confirmar e-mail | MyPortfy"
      call={confirmAccount}
      onSuccess={() => {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.currentUser,
        });
      }}
      loadingTitle="Confirmando seu e-mail…"
      successTitle="E-mail confirmado!"
      successText="Sua conta está pronta: agora você publica, comenta e interage na comunidade."
      successLink={{ to: '/feed', label: 'Ir para o feed' }}
      failureTitle="Este link não vale mais"
      failureText="Ele pode ter expirado, já ter sido usado ou não ser o link mais recente. Entre na sua conta e reenvie o e-mail de confirmação pelo aviso no feed."
      failureLinks={[{ to: '/feed', label: 'Ir para o feed' }]}
    />
  );
};
