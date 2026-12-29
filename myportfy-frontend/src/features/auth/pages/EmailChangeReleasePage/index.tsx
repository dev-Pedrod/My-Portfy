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
    successText="Enviamos o link de confirmação para o seu e-mail novo. É esse clique que faz a troca valer."
    successLink={{ to: '/feed', label: 'Ir para o feed' }}
    failureTitle="Este link não vale mais"
    failureText="Ele pode ter expirado (vale 1 hora), já ter sido usado ou a troca ter sido cancelada. Se ainda quiser trocar, comece de novo nas Configurações."
    failureLinks={[{ to: '/settings', label: 'Ir para as Configurações' }]}
  />
);
