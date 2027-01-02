import { useEffect } from 'react';

/**
 * Trocar de página abre a página nova no topo (#841).
 *
 * A chave é a página de fundo — a que as rotas principais
 * renderizam — derivada do pathname por `pageScrollKey` (o grupo
 * do perfil conta como uma página só, #1069). Abrir ou fechar o
 * modal da publicação (/post/:id) não muda a página de fundo,
 * então a rolagem dela se preserva; trocar de aba ou de
 * ordenação dentro da mesma página muda só a query (?aba=,
 * ?scope=, ?sort=), também sem salto.
 *
 * A restauração automática do navegador fica em manual: sem isso,
 * no voltar/avançar do histórico ele recoloca a rolagem antiga por
 * cima do efeito e a página nova não abre no topo.
 *
 * A ida ao topo espera o próximo frame e é instantânea, por dois
 * motivos: o CSS global rola suave (`scroll-behavior: smooth`), e
 * animação aqui seria interrompida no meio; e a página que sai
 * ainda reajusta a própria rolagem durante a substituição (a
 * lista virtualizada do feed reafirma o deslocamento dela ao
 * desmontar) — o reset precisa ser a última escrita, senão a
 * página nova abre na rolagem herdada mesmo com o efeito.
 */
export function useScrollToTopOnPageChange(pageKey: string): void {
  useEffect(() => {
    window.history.scrollRestoration = 'manual';
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'instant' });
    });
    return () => cancelAnimationFrame(frame);
  }, [pageKey]);
}

/**
 * Chave de página para a rolagem: o pathname, exceto pelo grupo do
 * perfil, que é UMA página só (#1069). As abas do perfil moram em
 * `/u/:username` (só muda a query), e as rotas `/profile` e
 * `/settings` são atalhos que redirecionam para a aba do próprio
 * perfil — navegar entre elas e qualquer aba não é troca de página
 * e não reseta a rolagem. Perfil de OUTRA pessoa é outra página:
 * a chave carrega o username, então ir de um perfil a outro (ou
 * chegar ao próprio vindo de outro) continua abrindo no topo.
 * Sem o username da sessão (ainda carregando), os atalhos valem
 * por si mesmos: a entrada direta neles abre no topo, como hoje.
 */
export function pageScrollKey(
  pathname: string,
  ownUsername?: string | null,
): string {
  const profile = /^\/u\/([^/]+)$/.exec(pathname);
  if (profile) return `profile:${profile[1]}`;
  if ((pathname === '/profile' || pathname === '/settings') && ownUsername) {
    return `profile:${ownUsername}`;
  }
  return pathname;
}
