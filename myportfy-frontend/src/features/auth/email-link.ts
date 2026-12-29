/**
 * Destinos dos links de e-mail (#1082): páginas públicas em que o
 * token da URL é a credencial e a página mostra o próprio desfecho
 * (confirmar a conta, liberar e confirmar a troca de e-mail,
 * reativar a conta). Nelas a sessão local vencida encerra em
 * silêncio no AuthProvider: arrastar a pessoa ao login no meio do
 * clique esconderia o resultado da ação, porque o token é de uso
 * único e a chamada pública já o consumiu.
 */
const EMAIL_LINK_PATH_PREFIXES = [
  '/confirmar-email/',
  '/confirmar-troca-email/',
  '/confirmar-novo-email/',
] as const;

export function isEmailLinkPath(pathname: string): boolean {
  return (
    pathname === '/reativar-conta/confirmar' ||
    EMAIL_LINK_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  );
}
