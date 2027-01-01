import { useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '../../../../shared/api/query-keys';
import { confirmEmailChange } from '../../api/auth';
import { TokenLanding } from '../../components/TokenLanding';

/**
 * Página do link de confirmação da troca de e-mail (#1057): o
 * link vai ao e-mail NOVO e é este clique que faz a troca valer
 * (e confirma a conta, se ela ainda não era confirmada). O "me" é
 * invalidado para as telas mostrarem o e-mail novo sem relogar.
 */
export const ConfirmNewEmailPage = () => {
  const queryClient = useQueryClient();
  return (
    <TokenLanding
      pageTitle="Confirmar novo e-mail | MyPortfy"
      call={confirmEmailChange}
      onSuccess={() => {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.currentUser,
        });
      }}
      confirmTitle="Confirmar novo e-mail"
      confirmText="Toque no botão para concluir a troca para este e-mail."
      confirmLabel="Confirmar novo e-mail"
      loadingTitle="Confirmando seu novo e-mail…"
      successTitle="Novo e-mail confirmado!"
      successText="Seu login já usa o e-mail novo."
      successLink={{ to: '/feed', label: 'Ir para o feed' }}
      failureTitle="Este link não vale mais"
      failureText="O link expirou ou já foi usado."
      failureLinks={[{ to: '/settings', label: 'Ir para as Configurações' }]}
    />
  );
};
