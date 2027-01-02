import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders, seedAuth } from '../../../../test/render';
import serverDownArt from '../../../../assets/images/server-down.svg';
import type { AuthState } from '../../../auth/store';
import { getCurrentUser } from '../../../profile/api/user';
import type { User } from '../../../../shared/types/user';
import { getFollowList } from '../../api/follow';
import {
  getProfileActivity,
  getProfilePosts,
  getUserProfile,
} from '../../api/profile';
import type { UserProfile } from '../../types';
import { PublicProfilePage } from '.';

vi.mock('../../api/profile', () => ({
  getUserProfile: vi.fn(),
  getProfilePosts: vi.fn(),
  getProfileActivity: vi.fn(),
}));

vi.mock('../../api/follow', () => ({
  getFollowList: vi.fn(),
}));

// O aviso de e-mail não confirmado (#1057) lê o "me" de quem
// visita: dublê controlável.
vi.mock('../../../profile/api/user', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('../../../profile/api/user')>();
  return { ...original, getCurrentUser: vi.fn() };
});

const authValue: AuthState = {
  user: { publicId: 'user-1', username: 'visitante' } as AuthState['user'],
  authenticated: true,
  loading: false,
  login: vi.fn(async () => undefined),
  logout: vi.fn(async () => undefined),
  setUser: vi.fn(),
  restore: vi.fn(),
};

const profile: UserProfile = {
  publicId: 'user-2',
  username: 'ana',
  fullName: 'Ana Souza',
  headline: 'Desenvolvedora front-end',
  followerCount: 3,
  followingCount: 2,
  postCount: 1,
  followedByMe: false,
  mutedByMe: false,
  blockedByMe: false,
  postsVisible: true,
  showInteractions: true,
  isMe: false,
  portfolioSlug: 'ana',
  recentPosts: [
    {
      publicId: 'post-10',
      title: 'Post da Ana',
      content: 'Conteúdo',
      author: {
        publicId: 'user-2',
        username: 'ana',
        fullName: 'Ana Souza',
        email: '',
      },
      reactionCount: 0,
      commentCount: 0,
      categories: [],
    },
  ],
  hasMorePosts: false,
};

const ownProfile: UserProfile = {
  ...profile,
  publicId: 'user-1',
  username: 'visitante',
  fullName: 'Visitante',
  isMe: true,
  portfolioSlug: 'visitante',
  recentPosts: [
    {
      publicId: 'post-11',
      title: 'Meu post recente',
      content: 'Conteúdo',
      author: {
        publicId: 'user-1',
        username: 'visitante',
        fullName: 'Visitante',
        email: '',
      },
      reactionCount: 0,
      commentCount: 0,
      categories: [],
    },
  ],
};

/** Regras de CSS geradas (styled-components) das classes do elemento. */
function regrasDaMoldura(element: Element): string {
  const estilos = [...document.querySelectorAll('style')]
    .map((style) => style.textContent ?? '')
    .join('\n');
  return [...element.classList]
    .flatMap(
      (classe) =>
        estilos.match(new RegExp(`\\.${classe}[^{]*\\{[^}]*\\}`, 'g')) ?? [],
    )
    .join('\n');
}

function renderOwnPage(route: string) {
  return renderWithProviders(
    <>
      {seedAuth(authValue)}
      <Routes>
        <Route path="/u/:username" element={<PublicProfilePage />} />
      </Routes>
    </>,
    route,
  );
}

function renderPage() {
  return renderWithProviders(
    <>
      {seedAuth(authValue)}
      <Routes>
        <Route path="/u/:username" element={<PublicProfilePage />} />
      </Routes>
    </>,
    '/u/ana',
  );
}

describe('PublicProfilePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getProfileActivity).mockResolvedValue({
      items: [],
      nextCursor: null,
    });
    vi.mocked(getProfilePosts).mockResolvedValue({
      items: [],
      nextCursor: null,
    });
    vi.mocked(getFollowList).mockResolvedValue({
      items: [],
      nextCursor: null,
    });
  });

  it('mostra cabeçalho, contadores, Ver portfólio e posts recentes', async () => {
    vi.mocked(getUserProfile).mockResolvedValue(profile);
    renderPage();

    expect(
      await screen.findByRole('heading', { name: 'Ana Souza' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('@ana').length).toBeGreaterThan(0);
    expect(screen.getByText('Desenvolvedora front-end')).toBeInTheDocument();
    expect(screen.getByText('seguidores')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver portfólio' })).toHaveAttribute(
      'href',
      '/p/ana',
    );
    expect(screen.getByText('Post da Ana')).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: /seguir ana souza/i }).length,
    ).toBeGreaterThan(0);
  });

  it('próprio perfil: cabeçalho sem a linha de ações duplicada (#1045)', async () => {
    vi.mocked(getUserProfile).mockResolvedValue(ownProfile);
    vi.mocked(getCurrentUser).mockResolvedValue({
      publicId: 'user-1',
      username: 'visitante',
      emailConfirmed: true,
    } as User);
    renderOwnPage('/u/visitante');

    const header = await screen.findByRole('region', {
      name: 'Perfil de Visitante',
    });
    // Os contadores seguem no cabeçalho, ao lado da foto.
    expect(
      within(header).getByRole('button', { name: /ver seguidores/i }),
    ).toBeInTheDocument();
    expect(
      within(header).getByRole('button', { name: /ver publicações/i }),
    ).toBeInTheDocument();
    // Nada de Editar perfil/Configurações/Editar portfólio no
    // cabeçalho: são as abas logo abaixo (e o cartão do feed).
    expect(
      within(header).queryByRole('link', { name: 'Editar perfil' }),
    ).not.toBeInTheDocument();
    expect(
      within(header).queryByRole('link', { name: 'Configurações' }),
    ).not.toBeInTheDocument();
    expect(
      within(header).queryByRole('link', { name: 'Editar portfólio' }),
    ).not.toBeInTheDocument();
    // As abas continuam existindo fora do cabeçalho.
    expect(
      screen.getByRole('tab', { name: 'Editar perfil' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('tab', { name: 'Configurações' }),
    ).toBeInTheDocument();
  });

  it('perfil de terceiro: opções sem círculo no canto e itens em peso normal (#1107, #1140)', async () => {
    vi.mocked(getUserProfile).mockResolvedValue(profile);
    renderPage();

    const header = await screen.findByRole('region', {
      name: 'Perfil de Ana Souza',
    });
    expect(
      within(header).getByRole('link', { name: 'Ver portfólio' }),
    ).toBeInTheDocument();

    // Estilo único do menu do autor (#1140): as regras geradas do
    // botão tiram a borda do círculo e o fundo do botão.
    const optionsButton = within(header).getByRole('button', {
      name: 'Opções de Ana Souza',
    });
    const buttonRules = regrasDaMoldura(optionsButton);
    expect(buttonRules).toContain('border:none');
    expect(buttonRules).toContain('background:transparent');

    // Os itens Silenciar/Bloquear vão em peso normal (400).
    await userEvent.click(optionsButton);
    const menu = await screen.findByRole('menu', {
      name: 'Opções de Ana Souza',
    });
    const muteItem = within(menu).getByRole('menuitem', {
      name: 'Silenciar Ana Souza',
    });
    expect(regrasDaMoldura(muteItem)).toContain('font-weight:400');
    expect(
      within(menu).getByRole('menuitem', { name: 'Bloquear Ana Souza' }),
    ).toBeInTheDocument();
  });

  it('bio com quebras é exibida com as quebras no cabeçalho (#1045)', async () => {
    const bio = 'Desenvolvedora front-end\nApaixonada por acessibilidade';
    vi.mocked(getUserProfile).mockResolvedValue({
      ...profile,
      headline: bio,
    });
    renderPage();

    expect(
      await screen.findByText(
        (_content, element) =>
          element?.tagName === 'P' && element?.textContent === bio,
      ),
    ).toBeInTheDocument();
  });

  it('lista aberta não vaza para o perfil aberto a partir dela (#1046)', async () => {
    // jsdom não tem IntersectionObserver (a lista do diálogo observa a
    // sentinela); dublê passivo basta — a lista de teste tem página única.
    class PassiveObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    const originalObserver = globalThis.IntersectionObserver;
    globalThis.IntersectionObserver =
      PassiveObserver as unknown as typeof IntersectionObserver;
    try {
      await assertFollowDialogDoesNotLeak();
    } finally {
      globalThis.IntersectionObserver = originalObserver;
    }
  });

  async function assertFollowDialogDoesNotLeak() {
    const brunoProfile: UserProfile = {
      ...profile,
      publicId: 'user-3',
      username: 'bruno',
      fullName: 'Bruno Lima',
      portfolioSlug: 'bruno',
      recentPosts: [],
    };
    vi.mocked(getUserProfile).mockImplementation(async (username) =>
      username === 'bruno' ? brunoProfile : profile,
    );
    vi.mocked(getFollowList).mockResolvedValue({
      items: [
        {
          publicId: 'user-3',
          username: 'bruno',
          fullName: 'Bruno Lima',
          followedByMe: false,
        },
      ],
      nextCursor: null,
    });
    renderPage();

    await screen.findByRole('heading', { name: 'Ana Souza' });
    await userEvent.click(
      screen.getByRole('button', { name: /ver quem ana souza segue/i }),
    );
    expect(
      await screen.findByRole('dialog', { name: 'Seguindo de @ana' }),
    ).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('link', { name: 'Ver perfil de Bruno Lima' }),
    );

    expect(
      await screen.findByRole('heading', { name: 'Bruno Lima' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  }

  it('contador de publicações leva à aba de publicações vindo de outra aba (#576)', async () => {
    vi.mocked(getUserProfile).mockResolvedValue(ownProfile);
    vi.mocked(getProfilePosts).mockResolvedValue({
      items: ownProfile.recentPosts,
      nextCursor: null,
    });
    renderOwnPage('/u/visitante?aba=editar');

    const counter = await screen.findByRole('button', {
      name: /ver publicações de visitante/i,
    });
    expect(screen.queryByText('Meu post recente')).not.toBeInTheDocument();

    await userEvent.click(counter);

    expect(await screen.findByText('Meu post recente')).toBeInTheDocument();
  });

  // Regressão da #298 — coberto por este teste (auditoria #734).
  it('seção Interações na mesma página lista atividade pública', async () => {
    vi.mocked(getUserProfile).mockResolvedValue(profile);
    vi.mocked(getProfileActivity).mockResolvedValue({
      items: [
        {
          type: 'FOLLOW',
          createdAt: new Date().toISOString(),
          targetUsername: 'bruno',
          targetFullName: 'Bruno Lima',
        },
        {
          type: 'REACTION',
          createdAt: new Date().toISOString(),
          postPublicId: 'pub-post-10',
          postTitle: 'Post da Ana',
        },
      ],
      nextCursor: null,
    });
    renderPage();

    await screen.findByRole('heading', { name: 'Ana Souza' });
    expect(screen.getByRole('heading', { name: 'Posts' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Interações' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Voltar/ }),
    ).not.toBeInTheDocument();

    // #369: a prévia de interações é só em publicações; seguir fica fora.
    expect(screen.queryByText(/começou a seguir/i)).not.toBeInTheDocument();
    expect(await screen.findByText(/reagiu a/i)).toBeInTheDocument();
  });

  // #1065: a foto do post embutido nas Interações usa a variante
  // embedded (no celular, a moldura alinha com a coluna do texto);
  // o post da seção Posts, na mesma página, segue como no feed.
  // A variante aparece no CSS gerado da moldura (margem de 1.6rem
  // dos dois lados no celular).
  it('foto do post nas Interações é embutida; a dos Posts, não (#1065)', async () => {
    const fotoPost = {
      imageURL: 'https://exemplo.com/foto.png',
      images: [
        {
          publicId: 'img-1',
          url: 'https://exemplo.com/foto.png',
          position: 0,
        },
      ],
    };
    const autorPost = {
      publicId: 'user-2',
      username: 'ana',
      fullName: 'Ana Souza',
      email: '',
    };
    vi.mocked(getUserProfile).mockResolvedValue({
      ...profile,
      recentPosts: [
        {
          publicId: 'post-10',
          title: 'Post da Ana',
          content: 'Conteúdo',
          author: autorPost,
          reactionCount: 0,
          commentCount: 0,
          categories: [],
          ...fotoPost,
        },
      ],
    });
    vi.mocked(getProfileActivity).mockResolvedValue({
      items: [
        {
          type: 'REACTION',
          createdAt: new Date().toISOString(),
          postPublicId: 'post-20',
          postTitle: 'Post interagido',
          post: {
            publicId: 'post-20',
            title: 'Post interagido',
            content: 'Conteúdo',
            author: autorPost,
            reactionCount: 1,
            commentCount: 0,
            categories: [],
            ...fotoPost,
          },
        },
      ],
      nextCursor: null,
    });
    renderPage();

    const lista = await screen.findByRole('list', {
      name: 'Interações de Ana Souza',
    });
    const capaInteracao = lista.querySelector(
      'img[src="https://exemplo.com/foto.png"]',
    )?.parentElement;
    expect(capaInteracao).not.toBeNull();
    expect(regrasDaMoldura(capaInteracao!)).toContain('margin:1.6rem 1.6rem 0');

    const artigoPosts = screen.getByText('Post da Ana').closest('article');
    const capaPosts = artigoPosts?.querySelector(
      'img[src="https://exemplo.com/foto.png"]',
    )?.parentElement;
    expect(capaPosts).not.toBeNull();
    expect(regrasDaMoldura(capaPosts!)).not.toContain('margin:1.6rem 1.6rem');
  });

  it('interações desligadas escondem a seção de terceiros', async () => {
    vi.mocked(getUserProfile).mockResolvedValue({
      ...profile,
      showInteractions: false,
    });
    renderPage();

    await screen.findByRole('heading', { name: 'Ana Souza' });
    expect(
      screen.queryByRole('heading', { name: 'Interações' }),
    ).not.toBeInTheDocument();
    expect(getProfilePosts).not.toHaveBeenCalled();
  });

  it('bloqueado vê cabeçalho e portfólio, sem posts', async () => {
    vi.mocked(getUserProfile).mockResolvedValue({
      ...profile,
      postsVisible: false,
      recentPosts: [],
    });
    renderPage();

    await screen.findByRole('heading', { name: 'Ana Souza' });
    expect(
      screen.getByRole('link', { name: 'Ver portfólio' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Post da Ana')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Posts' }),
    ).not.toBeInTheDocument();
  });

  // Regressão da #323 — coberto por este teste (auditoria #734).
  it('404 mostra perfil inexistente; 5xx mostra erro com retry', async () => {
    vi.mocked(getUserProfile).mockRejectedValueOnce(
      new AxiosError('404', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 404,
      } as never),
    );
    const first = renderPage();
    expect(
      await screen.findByText(/não existe um perfil público/i),
    ).toBeInTheDocument();
    first.unmount();

    vi.mocked(getUserProfile)
      .mockRejectedValueOnce(
        new AxiosError('503', 'ERR_BAD_RESPONSE', undefined, undefined, {
          status: 503,
        } as never),
      )
      .mockResolvedValue(profile);
    const { container } = renderPage();
    expect(
      await screen.findByText(/não foi possível carregar o perfil/i),
    ).toBeInTheDocument();
    // Erro amigável (#1054): ilustração "Server down" do ErrorState
    // no lugar da mensagem pelada com o botão sem estilo.
    const illustrations = Array.from(container.querySelectorAll('img')).map(
      (img) => img.getAttribute('src'),
    );
    expect(illustrations).toContain(serverDownArt);
    expect(screen.queryByText(/não existe um perfil público/i)).toBeNull();
    await userEvent.click(
      screen.getByRole('button', { name: 'Tentar novamente' }),
    );
    expect(
      await screen.findByRole('heading', { name: 'Ana Souza' }),
    ).toBeInTheDocument();
  });
});

describe('PublicProfilePage - e-mail não confirmado (#1057)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getProfileActivity).mockResolvedValue({
      items: [],
      nextCursor: null,
    });
    vi.mocked(getProfilePosts).mockResolvedValue({
      items: [],
      nextCursor: null,
    });
    vi.mocked(getFollowList).mockResolvedValue({
      items: [],
      nextCursor: null,
    });
  });

  it('visitante sem confirmação lê o perfil e vê o aviso por cima', async () => {
    vi.mocked(getUserProfile).mockResolvedValue(profile);
    vi.mocked(getCurrentUser).mockResolvedValue({
      username: 'visitante',
      fullName: 'Visitante',
      email: 'visitante@example.com',
      emailConfirmed: false,
    } as User);
    renderPage();
    // O perfil carrega normalmente (a leitura é livre)...
    expect(
      await screen.findByRole('heading', { name: 'Ana Souza' }),
    ).toBeInTheDocument();
    // ...e o aviso amigável aparece por cima do conteúdo.
    expect(
      await screen.findByText(/enviamos o link para/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /reenviar e-mail/i }),
    ).toBeInTheDocument();
  });

  it('erro de carregamento segue com a mensagem genérica e o tentar novamente', async () => {
    vi.mocked(getUserProfile).mockRejectedValueOnce(
      new AxiosError('Forbidden', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 403,
        statusText: 'Forbidden',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {
          code: 'EMAIL_NOT_CONFIRMED',
          message: 'Você precisa confirmar seu e-mail para continuar.',
        },
      } as never),
    );
    renderPage();
    expect(
      await screen.findByText(/não foi possível carregar o perfil/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/enviamos o link para/i)).not.toBeInTheDocument();
  });
});
