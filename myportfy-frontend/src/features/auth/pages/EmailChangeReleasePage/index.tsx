import { releaseEmailChange } from '../../api/auth';
import { TokenLanding } from '../../components/TokenLanding';

/**
 * Página do link de liberação da troca de e-mail (#1057, Modelo
 * B): o link vai ao e-mail ATUAL e libera a troca; em seguida o
 * link de confirmação parte para o e-mail novo.
 */
export const EmailChangeReleasePage = () => (
  <TokenLanding
    pageTitle="Liberar troca de e-mail | MyPortfy"
    call={releaseEmailChange}
    loadingTitle="Liberando a troca…"
    successTitle="Troca liberada!"
    successText="Enviamos a confirmação para o e-mail novo."
    successLink={{ to: '/feed', label: 'Ir para o feed' }}
    failureTitle="Este link não vale mais"
    failureText="O link expirou ou já foi usado."
    failureLinks={[{ to: '/settings', label: 'Ir para as Configurações' }]}
  />
);
