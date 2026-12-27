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
 * Diferença deliberada: o espelho inclui "p", o prefixo da rota nova
 * do portfólio (`/p/:username`) — `/p` sozinho é a rota nova sem nome,
 * não o link antigo de um usuário. No back o "p" não precisa entrar
 * na lista: o nome de usuário exige no mínimo 3 caracteres (#944),
 * então um `@p` nunca pode ser registrado.
 */
const RESERVED_USERNAMES = new Set([
  'about',
  'account',
  'admin',
  'ajuda',
  'api',
  'busca',
  'configuracoes',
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
  'user',
  'users',
]);

export function isReservedUsername(segment: string): boolean {
  return RESERVED_USERNAMES.has(segment.trim().toLowerCase());
}
