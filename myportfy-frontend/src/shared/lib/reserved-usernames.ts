/**
 * Nomes que nunca podem ser um nome de usuário — espelho da lista do
 * back-end (`ReservedUsernames`, #588), que é a fonte da verdade: o
 * cadastro, a troca de username e a disponibilidade consultam aquela
 * lista, então nenhum destes segmentos pode ser dono de um portfólio.
 *
 * Aqui o espelho serve à rota legada `/:username`: um segmento
 * reservado nunca foi um link de portfólio válido, então em vez de
 * redirecionar para `/p/:username` ele cai na página 404 padrão.
 *
 * Diferença deliberada: o espelho inclui "p" e "u", os prefixos das
 * rotas com nome (`/p/:username` e `/u/:username`) — `/p` e `/u`
 * sozinhos são a rota sem nome, não o link antigo de um usuário. No
 * back os dois não precisam entrar na lista: o nome de usuário exige
 * no mínimo 3 caracteres (#944), então `@p` e `@u` nunca podem ser
 * registrados.
 *
 * Toda rota de primeiro segmento do front pertence à lista: a
 * varredura da #962 achou `forgot`, `test`, `reativar-conta` e
 * `reset-password` fora dela — rota nova fora da lista é dívida,
 * porque o nome igual à rota é registrável e sombreia o link legado.
 */
const RESERVED_USERNAMES = new Set([
  'about',
  'account',
  'admin',
  'ajuda',
  'api',
  'busca',
  'configuracoes',
  'confirmar-email',
  'confirmar-novo-email',
  'confirmar-troca-email',
  'conta',
  'criar',
  'editar',
  'editor',
  'eu',
  'explorar',
  'explore',
  'favorites',
  'favoritos',
  'feed',
  'forgot',
  'health',
  'help',
  'home',
  'inicio',
  'login',
  'logout',
  'me',
  'moderacao',
  'moderation',
  'new',
  'notifications',
  'notificacoes',
  'novo',
  'p',
  'perfil',
  'post',
  'posts',
  'privacy',
  'privacidade',
  'profile',
  'reativar-conta',
  'reset-password',
  'salvos',
  'saved',
  'search',
  'settings',
  'signin',
  'signup',
  'sobre',
  'support',
  'suporte',
  'template',
  'templates',
  'termos',
  'terms',
  'test',
  'u',
  'user',
  'users',
]);

export function isReservedUsername(segment: string): boolean {
  return RESERVED_USERNAMES.has(segment.trim().toLowerCase());
}
