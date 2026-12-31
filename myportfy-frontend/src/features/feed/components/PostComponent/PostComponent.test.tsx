import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type AuthState } from '../../../auth/store';
import { ToastProvider } from '../../../../shared/ui/toast';
import { getPostReactions } from '../../../engagement/api/interactions';
import {
  getPendingReaction,
  resetReactionQueue,
} from '../../../engagement/reactions/queue';
import { renderWithProviders, seedAuth } from '../../../../test/render';
import type { Post as PostType } from '../../types/post';
import { deletePost, updatePost } from '../../api/posts';
import { Post } from '.';

vi.mock('../../../engagement/api/interactions', () => ({
  getPostReactions: vi.fn(),
  getComments: vi.fn(async () => ({ items: [], nextCursor: null })),
  getReplies: vi.fn(),
  createComment: vi.fn(),
  updateComment: vi.fn(),
  deleteComment: vi.fn(),
}));

vi.mock('../../api/posts', () => ({
  getPostById: vi.fn(),
  deletePost: vi.fn(),
  updatePost: vi.fn(),
}));

const navigateMock = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const original = await importOriginal<typeof import('react-router-dom')>();
  return { ...original, useNavigate: () => navigateMock };
});

const post: PostType = {
  publicId: 'pub-uuid-7',
  title: 'Meu projeto',
  content: 'Conteúdo do post',
  author: {
    publicId: 'user-2',
    username: 'joao',
    fullName: 'João',
  } as PostType['author'],
  categories: [],
  reactionCount: 0,
  reactedByMe: false,
  commentCount: 0,
};

function auth(user: AuthState['user']): AuthState {
  return {
    user,
    authenticated: user !== null,
    loading: false,
    login: vi.fn(async () => undefined),
    logout: vi.fn(async () => undefined),
    setUser: vi.fn(),
    restore: vi.fn(),
  };
}

/** Fixa a viewport do useMobileViewport (#1109): narrow = celular. */
function stubViewport(narrow: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: narrow,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));
}

function renderPost(
  user: AuthState['user'],
  overrides: Partial<PostType> = {},
  variant?: 'card' | 'detail' | 'detailWide',
) {
  return renderWithProviders(
    <>
      {seedAuth(auth(user))}
      <ToastProvider>
        <Post
          props={{ ...post, ...overrides }}
          toggleUpdated={vi.fn()}
          variant={variant}
        />
      </ToastProvider>
    </>,
  );
}

describe('Post reactions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    resetReactionQueue();
    vi.mocked(getPostReactions).mockResolvedValue({
      items: [
        {
          user: {
            publicId: 'user-3',
            username: 'maria',
            fullName: 'Maria',
          } as never,
          emoji: '⚡',
        },
      ],
      nextCursor: null,
      groups: [{ emoji: '⚡', count: 1 }],
      total: 1,
    });
  });

  it('esconde contador zero e visitante vai para o login', async () => {
    renderPost(null);
    expect(screen.queryByLabelText(/Ver quem reagiu/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByLabelText(/Reagir à publicação/));
    expect(navigateMock).toHaveBeenCalledWith('/signin');
    // Visitante não enfileira reação nenhuma (#788).
    expect(
      getPendingReaction({ kind: 'POST', id: 'pub-uuid-7' }),
    ).toBeUndefined();
  });

  it('hover abre as reações, sem setinha, e mostra quem reagiu', async () => {
    renderPost({ publicId: 'user-1', username: 'eu' } as AuthState['user'], {
      reactionCount: 1,
    });
    expect(
      screen.queryByLabelText('Escolher tipo de reação'),
    ).not.toBeInTheDocument();
    await userEvent.hover(screen.getByLabelText(/Reagir à publicação/));
    await userEvent.click(
      await screen.findByRole('menuitem', { name: /Impulsionar/ }),
    );
    // O clique só registra o estado desejado na fila (#788).
    await waitFor(() =>
      expect(
        getPendingReaction({ kind: 'POST', id: 'pub-uuid-7' })?.desired,
      ).toBe('⚡'),
    );

    await userEvent.click(screen.getByLabelText(/Ver quem reagiu/));
    expect(await screen.findByText('Maria')).toBeInTheDocument();
    expect(screen.getByText('@maria')).toBeInTheDocument();
  });

  it('erro ao listar quem reagiu não mostra toast (#790)', async () => {
    vi.mocked(getPostReactions).mockRejectedValue(new Error('falhou'));
    renderPost(null, { reactionCount: 2 });
    await userEvent.click(screen.getByLabelText(/Ver quem reagiu/));
    await waitFor(() =>
      expect(getPostReactions).toHaveBeenCalledWith(
        'pub-uuid-7',
        undefined,
        undefined,
      ),
    );
    // O popup abre sem a lista e sem aviso: fechar e reabrir é a
    // nova tentativa.
    expect(
      screen.queryByText(/não foi possível listar quem reagiu/i),
    ).not.toBeInTheDocument();
  });

  it('lista de quem reagiu carrega a próxima página ao rolar (#575, #854)', async () => {
    // jsdom não tem IntersectionObserver: o dublê dispara
    // "visível" ao observar a sentinela, como a rolagem faria.
    class ImmediateObserver {
      constructor(private callback: IntersectionObserverCallback) {}
      observe(target: Element) {
        this.callback(
          [{ isIntersecting: true, target } as IntersectionObserverEntry],
          this as unknown as IntersectionObserver,
        );
      }
      unobserve() {}
      disconnect() {}
    }
    const original = globalThis.IntersectionObserver;
    globalThis.IntersectionObserver =
      ImmediateObserver as unknown as typeof IntersectionObserver;
    try {
      vi.mocked(getPostReactions)
        .mockResolvedValueOnce({
          items: [
            {
              user: {
                publicId: 'user-3',
                username: 'maria',
                fullName: 'Maria',
              } as never,
              emoji: '⚡',
            },
          ],
          nextCursor: 'cursor-2',
          groups: [
            { emoji: '⚡', count: 1 },
            { emoji: '❤️', count: 1 },
          ],
          total: 2,
        })
        .mockResolvedValue({
          items: [
            {
              user: {
                publicId: 'user-4',
                username: 'joao',
                fullName: 'João',
              } as never,
              emoji: '❤️',
            },
          ],
          nextCursor: null,
          groups: [
            { emoji: '⚡', count: 1 },
            { emoji: '❤️', count: 1 },
          ],
          total: 2,
        });
      renderPost(null, { reactionCount: 51 });
      await userEvent.click(screen.getByLabelText(/Ver quem reagiu/));
      const sheet = within(screen.getByRole('dialog', { name: 'Reações' }));
      expect(await sheet.findByText('Maria')).toBeInTheDocument();
      expect(sheet.getByText('@maria')).toBeInTheDocument();
      // Sem clique em "Ver mais": a sentinela visível pagina sozinha.
      expect(await sheet.findByText('@joao')).toBeInTheDocument();
      expect(getPostReactions).toHaveBeenLastCalledWith(
        'pub-uuid-7',
        'cursor-2',
        undefined,
      );
    } finally {
      globalThis.IntersectionObserver = original;
    }
  });

  it('popup de quem reagiu fecha ao clicar fora e com Esc (#574)', async () => {
    renderPost(null, { reactionCount: 3 });
    await userEvent.click(screen.getByLabelText(/Ver quem reagiu/));
    expect(await screen.findByText('Maria')).toBeInTheDocument();
    expect(screen.getByText('@maria')).toBeInTheDocument();

    const backdrop = screen.getByRole('dialog', {
      name: 'Reações',
    }).parentElement as HTMLElement;
    fireEvent.click(backdrop);
    await waitFor(() =>
      expect(screen.queryByText('Maria')).not.toBeInTheDocument(),
    );

    await userEvent.click(screen.getByLabelText(/Ver quem reagiu/));
    expect(await screen.findByText('Maria')).toBeInTheDocument();
    expect(screen.getByText('@maria')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByText('Maria')).not.toBeInTheDocument(),
    );
  });
});

describe('Post (reação padrão)', () => {
  beforeEach(() => {
    localStorage.clear();
    resetReactionQueue();
  });

  it('mostra ícones dos tipos de reação presentes ao lado do contador', () => {
    renderPost(null, {
      reactionCount: 3,
      reactionSummary: [
        { emoji: '⚡', count: 1 },
        { emoji: '❤️', count: 1 },
        { emoji: '💡', count: 1 },
      ],
    });
    expect(
      screen.getByRole('img', {
        name: 'Reações: Impulsionar 1, Curtir 1, Ideia 1',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(/Ver quem reagiu, 3 reações/),
    ).toBeInTheDocument();
  });

  it('clique direto curte com coração', async () => {
    renderPost({ publicId: 'user-1', username: 'eu' } as AuthState['user']);
    await userEvent.click(screen.getByLabelText(/Reagir à publicação/));
    await waitFor(() =>
      expect(
        getPendingReaction({ kind: 'POST', id: 'pub-uuid-7' })?.desired,
      ).toBe('❤️'),
    );
  });
});

describe('Post (abrir detalhe)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('clicar no título navega para /post/:publicId com fundo', async () => {
    // No celular o post sem foto abre como sempre (#1109 só muda
    // o PC); sem o stub, o jsdom cai no comportamento de desktop.
    stubViewport(true);
    const user = userEvent.setup();
    navigateMock.mockClear();
    renderPost(null);
    await user.click(screen.getByRole('button', { name: 'Meu projeto' }));
    expect(navigateMock).toHaveBeenCalledWith(
      '/post/pub-uuid-7',
      expect.objectContaining({ state: expect.anything() }),
    );
  });

  it('no PC, post sem foto não abre: o título não é botão e nada navega (#1109)', async () => {
    stubViewport(false);
    navigateMock.mockClear();
    renderPost(null);
    expect(screen.getByText('Meu projeto')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Meu projeto' }),
    ).not.toBeInTheDocument();
    expect(navigateMock).not.toHaveBeenCalledWith(
      '/post/pub-uuid-7',
      expect.anything(),
    );
  });

  it('no PC, post com foto abre pelo título (#1109)', async () => {
    stubViewport(false);
    const user = userEvent.setup();
    navigateMock.mockClear();
    renderPost(null, { imageURL: 'https://exemplo.com/foto.png' });
    await user.click(screen.getByRole('button', { name: 'Meu projeto' }));
    expect(navigateMock).toHaveBeenCalledWith(
      '/post/pub-uuid-7',
      expect.objectContaining({ state: expect.anything() }),
    );
  });
});

describe('Post detalhe em duas colunas (#1109)', () => {
  const imaged = { imageURL: 'https://exemplo.com/foto.png' };

  it('autor vê olho, lápis e lixeira, e nunca a bandeira no próprio post', () => {
    renderPost(
      { publicId: 'user-2', username: 'joao' } as AuthState['user'],
      imaged,
      'detailWide',
    );
    expect(
      screen.getByRole('button', {
        name: 'Visibilidade do contador de visualizações',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Editar publicação' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Excluir publicação' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Denunciar publicação' }),
    ).not.toBeInTheDocument();
  });

  it('visitante vê a bandeira e não vê as ações do autor', () => {
    renderPost(
      { publicId: 'user-9', username: 'leitor' } as AuthState['user'],
      imaged,
      'detailWide',
    );
    expect(
      screen.getByRole('button', { name: 'Denunciar publicação' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Editar publicação' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Excluir publicação' }),
    ).not.toBeInTheDocument();
  });

  it('o palco (foto) vem antes do cabeçalho do autor no DOM', () => {
    const { container } = renderPost(null, imaged, 'detailWide');
    const coverImg = [...container.querySelectorAll('img')].find((img) =>
      (img.getAttribute('src') ?? '').includes('foto.png'),
    );
    expect(coverImg).toBeDefined();
    const authorName = screen.getByText('João');
    expect(
      coverImg!.compareDocumentPosition(authorName) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});

describe('Post sem foto (#137)', () => {
  it('card e detalhe mostram só texto, sem capa nem imagem da publicação', () => {
    const { container } = renderPost(null, {
      categories: [{ id: 1, name: 'Geral' }] as PostType['categories'],
    });
    // Categoria oculta na exibição (#300): sem badge.
    expect(screen.queryByText('Geral')).not.toBeInTheDocument();
    expect(screen.getByText('Conteúdo do post')).toBeInTheDocument();
    // Só o avatar do autor é imagem; nenhuma capa/fallback é renderizada.
    expect(container.querySelectorAll('img')).toHaveLength(1);
    expect(screen.queryByText('M')).not.toBeInTheDocument();
    cleanup();
    const detail = renderPost(null, {}, 'detail');
    expect(detail.container.querySelectorAll('img')).toHaveLength(1);
  });

  it('com foto mantém a capa', () => {
    const { container } = renderPost(null, {
      imageURL: 'https://exemplo.com/foto.png',
    });
    expect(
      container.querySelector('img[src="https://exemplo.com/foto.png"]'),
    ).not.toBeNull();
  });
});

describe('Post (ações na linha de ações, #546)', () => {
  it('post alheio mostra a bandeira e abre o diálogo de denúncia, sem editar/excluir nem pontinhos', async () => {
    renderPost({ publicId: 'user-1', username: 'eu' } as AuthState['user']);
    expect(
      screen.queryByRole('button', { name: 'Opções da publicação' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Editar publicação' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Excluir publicação' }),
    ).not.toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', { name: 'Denunciar publicação' }),
    );
    expect(
      await screen.findByRole('dialog', { name: 'Denunciar publicação' }),
    ).toBeInTheDocument();
  });

  // Regressão da #445 — coberto por este teste (auditoria #734).
  it('post próprio mostra editar e excluir, sem bandeira; excluir pede confirmação', async () => {
    renderPost({ publicId: 'user-2', username: 'joao' } as AuthState['user'], {
      imageURL: 'https://exemplo.com/foto.png',
    });
    expect(
      screen.queryByRole('button', { name: 'Opções da publicação' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Denunciar publicação' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Editar publicação' }),
    ).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', { name: 'Excluir publicação' }),
    );
    expect(
      await screen.findByText('Você está prestes a deletar essa publicação'),
    ).toBeInTheDocument();
  });

  it('excluir confirmado vira o card "Publicação removida", sem toast (#790)', async () => {
    vi.mocked(deletePost).mockResolvedValue({ status: 204 } as never);
    renderPost({ publicId: 'user-2', username: 'joao' } as AuthState['user']);

    await userEvent.click(
      screen.getByRole('button', { name: 'Excluir publicação' }),
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Confirmar' }),
    );

    expect(
      await screen.findByRole('heading', { name: 'Publicação removida' }),
    ).toBeInTheDocument();
    // O toast de sucesso tinha o mesmo texto com ponto final; o
    // que aparece é só o título do card.
    expect(screen.queryByText('Publicação removida.')).not.toBeInTheDocument();
  });

  it('visitante vê a bandeira e clicar nela leva ao login', async () => {
    navigateMock.mockClear();
    renderPost(null);
    await userEvent.click(
      screen.getByRole('button', { name: 'Denunciar publicação' }),
    );
    expect(navigateMock).toHaveBeenCalledWith('/signin');
    expect(
      screen.queryByRole('dialog', { name: 'Denunciar publicação' }),
    ).not.toBeInTheDocument();
  });
});

describe('Post (barra de ações: grupo da direita e tooltips, #1066)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    resetReactionQueue();
  });

  it('salvar e denunciar ficam no grupo da direita, depois de reações e comentários', () => {
    renderPost({ publicId: 'user-1', username: 'eu' } as AuthState['user'], {
      reactionCount: 1,
    });
    const commentButton = screen.getByLabelText(/Comentários/);
    const saveButton = screen.getByRole('button', { name: 'Salvar post' });
    const reportButton = screen.getByRole('button', {
      name: 'Denunciar publicação',
    });
    // Salvar e denunciar moram no mesmo grupo; comentários, não.
    expect(saveButton.parentElement).toBe(reportButton.parentElement);
    expect(saveButton.parentElement?.contains(commentButton)).toBe(false);
    // E o grupo vem depois dos comentários no documento: é o
    // margin-left: auto dele que o cola no canto direito.
    expect(
      commentButton.compareDocumentPosition(saveButton) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('post próprio: as ações do autor acompanham o grupo da direita', () => {
    renderPost({ publicId: 'user-2', username: 'joao' } as AuthState['user']);
    const saveButton = screen.getByRole('button', { name: 'Salvar post' });
    const editButton = screen.getByRole('button', {
      name: 'Editar publicação',
    });
    const deleteButton = screen.getByRole('button', {
      name: 'Excluir publicação',
    });
    expect(editButton.parentElement).toBe(saveButton.parentElement);
    expect(deleteButton.parentElement).toBe(saveButton.parentElement);
  });

  it('tooltips novos da barra: Reagir, Ver quem reagiu e Comentários', () => {
    renderPost({ publicId: 'user-1', username: 'eu' } as AuthState['user'], {
      reactionCount: 1,
    });
    expect(screen.getByLabelText(/Reagir à publicação/)).toHaveAttribute(
      'title',
      'Reagir à publicação',
    );
    expect(screen.getByLabelText(/Ver quem reagiu/)).toHaveAttribute(
      'title',
      'Ver quem reagiu',
    );
    expect(screen.getByLabelText(/Comentários/)).toHaveAttribute(
      'title',
      'Comentários',
    );
  });

  it('com a reação posta, o tooltip do botão vira "Remover reação"', async () => {
    renderPost({ publicId: 'user-1', username: 'eu' } as AuthState['user']);
    const reactionButton = screen.getByLabelText(/Reagir à publicação/);
    await userEvent.click(reactionButton);
    await waitFor(() =>
      expect(reactionButton).toHaveAttribute('title', 'Remover reação'),
    );
  });
});

describe('Post view counter placement (#737)', () => {
  it('com foto, o contador é selo dentro da moldura, fora da barrinha', () => {
    const { container } = renderPost(
      { publicId: 'user-1', username: 'eu' } as AuthState['user'],
      { viewCount: 42, imageURL: 'https://exemplo.com/foto.png' },
    );
    const counter = screen.getByLabelText(/Visualizações: 42/);
    const coverImg = container.querySelector('img[src*="foto.png"]');
    expect(coverImg).not.toBeNull();
    // Dentro da moldura da foto (a div da capa é o pai da imagem).
    expect(coverImg?.parentElement?.contains(counter)).toBe(true);
    // E antes das ações no documento: não está na barrinha.
    const commentButton = screen.getByLabelText(/Comentários/);
    expect(
      counter.compareDocumentPosition(commentButton) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  // Regressão da #745: sem foto, o contador vai para a linha
  // própria ACIMA da barrinha (a #737 o deixava abaixo, abrindo um
  // vão grande até os comentários).
  it('sem foto, o contador vai para a linha própria acima da barrinha', () => {
    renderPost({ publicId: 'user-1', username: 'eu' } as AuthState['user'], {
      viewCount: 42,
    });
    const counter = screen.getByLabelText(/Visualizações: 42/);
    const commentButton = screen.getByLabelText(/Comentários/);
    // Antes das ações no documento: linha própria, fora da barrinha.
    expect(
      counter.compareDocumentPosition(commentButton) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});

describe('Visibilidade do contador no post do autor (#853)', () => {
  const authorUser = {
    publicId: 'user-2',
    username: 'joao',
  } as AuthState['user'];

  beforeEach(() => {
    vi.mocked(updatePost).mockResolvedValue({ status: 200 } as never);
  });

  it('olhinho abre o painel e "Mostrar neste post" salva na hora pelo PUT', async () => {
    renderPost(authorUser, { viewCount: 5 });
    const eyeButton = screen.getByRole('button', {
      name: 'Visibilidade do contador de visualizações',
    });
    // Padrão da conta novo (só o autor): o título anuncia o estado.
    expect(eyeButton).toHaveAttribute('title', 'Contador visível só para você');

    await userEvent.click(eyeButton);
    const dialog = await screen.findByRole('dialog', {
      name: 'Visibilidade das visualizações',
    });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText('Visualizações: só você')).toBeInTheDocument();
    expect(
      screen.getByRole('radio', { name: /Seguir o padrão da conta/ }),
    ).toHaveAttribute('aria-checked', 'true');

    await userEvent.click(
      screen.getByRole('radio', { name: /Mostrar neste post/ }),
    );

    await waitFor(() =>
      expect(updatePost).toHaveBeenCalledWith(
        'pub-uuid-7',
        expect.objectContaining({ viewCountVisibilityOverride: 'PUBLIC' }),
      ),
    );
    // Aplicou: o painel fecha e o olhinho passa a anunciar "todos".
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', {
          name: 'Visibilidade das visualizações',
        }),
      ).not.toBeInTheDocument(),
    );
    expect(eyeButton).toHaveAttribute('title', 'Contador visível para todos');
  });

  it('"Seguir o padrão da conta" manda o null explícito no PUT', async () => {
    renderPost(authorUser, {
      viewCount: 5,
      viewCountVisibilityOverride: 'PUBLIC',
    });
    await userEvent.click(
      screen.getByRole('button', {
        name: 'Visibilidade do contador de visualizações',
      }),
    );
    expect(await screen.findByText('Visualizações: todos')).toBeInTheDocument();
    expect(
      screen.getByRole('radio', { name: /Mostrar neste post/ }),
    ).toHaveAttribute('aria-checked', 'true');

    await userEvent.click(
      screen.getByRole('radio', { name: /Seguir o padrão da conta/ }),
    );

    await waitFor(() =>
      expect(updatePost).toHaveBeenCalledWith(
        'pub-uuid-7',
        expect.objectContaining({ viewCountVisibilityOverride: null }),
      ),
    );
  });

  it('erro ao salvar mantém o painel aberto com o erro dentro dele', async () => {
    vi.mocked(updatePost).mockRejectedValue(new Error('falhou'));
    renderPost(authorUser, { viewCount: 5 });
    await userEvent.click(
      screen.getByRole('button', {
        name: 'Visibilidade do contador de visualizações',
      }),
    );
    await userEvent.click(
      await screen.findByRole('radio', { name: /Ocultar neste post/ }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível salvar a visibilidade do contador.',
    );
    expect(
      screen.getByRole('dialog', { name: 'Visibilidade das visualizações' }),
    ).toBeInTheDocument();
  });

  it('post de outro com viewCount null: sem contador, sem linha e sem olhinho', () => {
    const { container } = renderPost(
      { publicId: 'user-1', username: 'eu' } as AuthState['user'],
      { viewCount: null, imageURL: 'https://exemplo.com/foto.png' },
    );
    expect(screen.queryByLabelText(/Visualizações:/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', {
        name: 'Visibilidade do contador de visualizações',
      }),
    ).not.toBeInTheDocument();
    // Sem buraco: a moldura da foto não carrega selo nenhum.
    const coverImg = container.querySelector('img[src*="foto.png"]');
    expect(coverImg?.parentElement?.textContent ?? '').not.toMatch(
      /Visualizações/,
    );
  });

  it('post de outro sem foto e com viewCount null não ganha a linha do contador', () => {
    renderPost({ publicId: 'user-1', username: 'eu' } as AuthState['user'], {
      viewCount: null,
    });
    expect(screen.queryByLabelText(/Visualizações:/)).not.toBeInTheDocument();
  });
});

/**
 * Regressão da #857: o cover universal da #829 cortava as
 * laterais das fotos largas (texto de screenshot ilegível). A
 * regra híbrida mostra a foto inteira (contain) de 4:5 para cima
 * e mantém o cover no retrato extremo; a proporção é a das
 * dimensões naturais, medida no carregamento.
 */
describe('Post cover fit híbrido (#857)', () => {
  const cloudinaryURL =
    'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto:best/v1/foto.jpg';

  /** Simula o carregamento da imagem com as dimensões dadas. */
  function loadWithSize(img: HTMLImageElement, width: number, height: number) {
    Object.defineProperty(img, 'naturalWidth', {
      value: width,
      configurable: true,
    });
    Object.defineProperty(img, 'naturalHeight', {
      value: height,
      configurable: true,
    });
    fireEvent.load(img);
  }

  /** A foto da publicação (o primeiro img do card é o avatar). */
  function coverImage(container: HTMLElement): HTMLImageElement {
    const img = container.querySelector<HTMLImageElement>(
      'img[src*="foto.jpg"]',
    );
    expect(img).not.toBeNull();
    return img!;
  }

  it('foto única: feed pede a variante normal (c_limit), não a quadrada cortada', () => {
    const { container } = renderPost(null, { imageURL: cloudinaryURL });
    const img = coverImage(container);
    expect(img.getAttribute('src')).toContain('w_1080,c_limit');
    expect(img.getAttribute('src')).not.toContain('c_fill');
    expect(img.getAttribute('srcset')).not.toContain('c_fill');
  });

  it('foto larga (16:9) sai inteira: contain depois de carregar', () => {
    const { container } = renderPost(null, { imageURL: cloudinaryURL });
    const img = coverImage(container);
    // Antes da medida, vale o cover de hoje.
    expect(getComputedStyle(img).objectFit).toBe('cover');
    loadWithSize(img, 1600, 900);
    expect(getComputedStyle(img).objectFit).toBe('contain');
  });

  it('foto 4:5 sai inteira: contain depois de carregar', () => {
    const { container } = renderPost(null, { imageURL: cloudinaryURL });
    const img = coverImage(container);
    loadWithSize(img, 800, 1000);
    expect(getComputedStyle(img).objectFit).toBe('contain');
  });

  it('foto quadrada (1:1) preenche a moldura: contain que ocupa tudo', () => {
    const { container } = renderPost(null, { imageURL: cloudinaryURL });
    const img = coverImage(container);
    loadWithSize(img, 1000, 1000);
    expect(getComputedStyle(img).objectFit).toBe('contain');
  });

  it('retrato extremo (9:16) continua cortado: cover depois de carregar', () => {
    const { container } = renderPost(null, { imageURL: cloudinaryURL });
    const img = coverImage(container);
    loadWithSize(img, 900, 1600);
    expect(getComputedStyle(img).objectFit).toBe('cover');
  });

  it('carrossel: cada slide segue a própria proporção', () => {
    const { container } = renderPost(null, {
      images: [
        { publicId: 'img-1', url: cloudinaryURL, position: 0 },
        {
          publicId: 'img-2',
          url: 'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto:best/v1/retrato.jpg',
          position: 1,
        },
      ],
    });
    const [wide, tall] = container.querySelectorAll<HTMLImageElement>(
      'img[src*="res.cloudinary.com"]',
    );
    expect(wide?.getAttribute('src')).not.toContain('c_fill');
    loadWithSize(wide!, 1600, 900);
    loadWithSize(tall!, 900, 1600);
    expect(getComputedStyle(wide!).objectFit).toBe('contain');
    expect(getComputedStyle(tall!).objectFit).toBe('cover');
  });

  it('detalhe não muda: foto inteira (contain) sem esperar medida', () => {
    const { container } = renderPost(
      null,
      { imageURL: cloudinaryURL },
      'detail',
    );
    const img = coverImage(container);
    expect(getComputedStyle(img).objectFit).toBe('contain');
    expect(img.getAttribute('src')).toContain('w_2048,c_limit');
  });
});

/**
 * Regressão da #924, generalizada pela #1040: a foto que cabe
 * inteira no quadrado define a moldura. Na #924 o abraço era só
 * do desktop (regra numa media de 821px sobre a imagem); na
 * #1040 ele vale em TODAS as telas e a regra mora na moldura
 * (Cover) — a imagem só preenche a moldura. Sem abraço — foto
 * quadrada, retrato em cover, detalhe — a moldura segue o
 * quadrado de hoje. Os testes leem o CSS gerado e o estilo
 * computado da moldura.
 *
 * Emenda da #1176: o ESTREITAMENTO do retrato que cabe
 * (largura pela proporção + margens automáticas) voltou a ser
 * só do desktop (media de 821px). No celular ele estreitava a
 * moldura e a centragem se perdia: a media do full-bleed
 * (#673) sai depois da regra base no CSS gerado e o shorthand
 * de margem dela zerava as margens automáticas — a moldura
 * colava na esquerda, com a faixa toda à direita (print do
 * João). No celular a moldura é full-bleed na largura toda,
 * com a altura pela proporção do abraço.
 */
describe('Post cover: moldura que abraça a foto (#924/#1040)', () => {
  const cloudinaryURL =
    'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto:best/v1/foto.jpg';

  function loadWithSize(img: HTMLImageElement, width: number, height: number) {
    Object.defineProperty(img, 'naturalWidth', {
      value: width,
      configurable: true,
    });
    Object.defineProperty(img, 'naturalHeight', {
      value: height,
      configurable: true,
    });
    fireEvent.load(img);
  }

  function coverImage(container: HTMLElement): HTMLImageElement {
    const img = container.querySelector<HTMLImageElement>(
      'img[src*="foto.jpg"]',
    );
    expect(img).not.toBeNull();
    return img!;
  }

  function coverOf(container: HTMLElement): HTMLElement {
    return coverImage(container).parentElement!;
  }

  /** Regra de abraço (sem media, com o teto de 85vh) do elemento. */
  function hugRuleOf(element: HTMLElement): string | null {
    const css = Array.from(document.querySelectorAll('style'))
      .map((tag) => tag.textContent ?? '')
      .join('\n');
    for (const cls of Array.from(element.classList)) {
      const match = new RegExp(`\\.${cls}\\{([^}]*)\\}`).exec(css);
      if (match && match[1].includes('max-height:85vh')) return match[1];
    }
    return null;
  }

  it('foto larga (16:9): a moldura abraça a proporção, com teto de 85vh', () => {
    const { container } = renderPost(null, { imageURL: cloudinaryURL });
    const img = coverImage(container);
    // Antes da medida não há abraço: moldura quadrada.
    expect(hugRuleOf(coverOf(container))).toBeNull();
    loadWithSize(img, 1600, 900);
    const rule = hugRuleOf(coverOf(container));
    expect(rule).not.toBeNull();
    expect(rule).toContain(`aspect-ratio:${1600 / 900}/1`);
    expect(rule).toContain('max-height:85vh');
    const [computedRatio] = getComputedStyle(coverOf(container))
      .aspectRatio.split('/')
      .map((part) => Number(part.trim()));
    expect(computedRatio).toBeCloseTo(1600 / 900, 3);
  });

  it('foto 4:5: a moldura abraça pela altura do quadrado; o estreitamento é só do PC (#1176)', () => {
    const { container } = renderPost(null, { imageURL: cloudinaryURL });
    const img = coverImage(container);
    loadWithSize(img, 800, 1000);
    const cover = coverOf(container);
    const rule = hugRuleOf(cover);
    expect(rule).not.toBeNull();
    expect(rule).toContain(`aspect-ratio:${800 / 1000}/1`);
    // A regra base NÃO estreita: no celular a moldura é
    // full-bleed na largura toda (a altura segue a proporção).
    expect(rule).not.toContain('width:80%');
    // O estreitamento centrado mora na media de desktop, sobre
    // a mesma classe da moldura.
    const css = Array.from(document.querySelectorAll('style'))
      .map((tag) => tag.textContent ?? '')
      .join('\n');
    const narrowing = Array.from(cover.classList).some((cls) =>
      new RegExp(
        `@media \\(min-width: ?821px\\)\\{\\.${cls}\\{[^}]*width:80%;margin-left:auto;margin-right:auto`,
      ).test(css),
    );
    expect(narrowing).toBe(true);
  });

  it('foto quadrada (1:1): sem abraço — a moldura é o quadrado em qualquer largura', () => {
    const { container } = renderPost(null, { imageURL: cloudinaryURL });
    const img = coverImage(container);
    loadWithSize(img, 1000, 1000);
    expect(hugRuleOf(coverOf(container))).toBeNull();
    expect(getComputedStyle(img).aspectRatio).toBe('1 / 1');
  });

  it('retrato extremo (9:16): sem abraço — cover no quadrado, como hoje', () => {
    const { container } = renderPost(null, { imageURL: cloudinaryURL });
    const img = coverImage(container);
    loadWithSize(img, 900, 1600);
    expect(hugRuleOf(coverOf(container))).toBeNull();
    expect(getComputedStyle(img).objectFit).toBe('cover');
  });

  it('detalhe: foto larga não ganha a moldura do feed', () => {
    const { container } = renderPost(
      null,
      { imageURL: cloudinaryURL },
      'detail',
    );
    const img = coverImage(container);
    loadWithSize(img, 1600, 900);
    expect(hugRuleOf(coverOf(container))).toBeNull();
  });
});

describe('Post "Ver mais" do texto (#1064)', () => {
  // O jsdom não faz layout (scrollHeight/clientHeight são 0): os
  // testes da regra medida simulam as métricas do bloco cortado
  // no protótipo do Element e restauram os descritores ao fim.
  const scrollDescriptor = Object.getOwnPropertyDescriptor(
    Element.prototype,
    'scrollHeight',
  );
  const clientDescriptor = Object.getOwnPropertyDescriptor(
    Element.prototype,
    'clientHeight',
  );

  function stubBlockMetrics(scrollHeight: number, clientHeight: number) {
    Object.defineProperty(Element.prototype, 'scrollHeight', {
      configurable: true,
      get: () => scrollHeight,
    });
    Object.defineProperty(Element.prototype, 'clientHeight', {
      configurable: true,
      get: () => clientHeight,
    });
  }

  afterEach(() => {
    const restore: Array<[string, PropertyDescriptor | undefined]> = [
      ['scrollHeight', scrollDescriptor],
      ['clientHeight', clientDescriptor],
    ];
    for (const [name, descriptor] of restore) {
      if (descriptor) {
        Object.defineProperty(Element.prototype, name, descriptor);
      } else {
        Reflect.deleteProperty(Element.prototype, name);
      }
    }
  });

  // 108 caracteres: pela regra antiga (mais de 99) ganhava o botão
  // mesmo cabendo inteiro na prévia — o relato da #1064.
  const fitsText =
    'Publicação de texto corrido que, na largura do computador, cabe inteira nas três linhas da prévia do cartão.';
  // 68 caracteres: faixa nova de candidato (60+).
  const midText =
    'Texto de tamanho médio, candidato da regra nova, que cabe na prévia.';

  it('texto curto (menos de 60 caracteres) não mostra o botão', () => {
    renderPost(null, { content: 'Texto curto.' });
    expect(
      screen.queryByRole('button', { name: 'Ver mais' }),
    ).not.toBeInTheDocument();
  });

  it('texto candidato que cabe nas 3 linhas não mostra o botão', () => {
    stubBlockMetrics(72, 72);
    renderPost(null, { content: midText });
    expect(screen.getByText(midText)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Ver mais' }),
    ).not.toBeInTheDocument();
  });

  it('regressão: texto de 100+ caracteres que cabe inteiro não mostra o botão', () => {
    stubBlockMetrics(72, 72);
    renderPost(null, { content: fitsText });
    expect(screen.getByText(fitsText)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Ver mais' }),
    ).not.toBeInTheDocument();
  });

  it('texto cortado de verdade mostra o botão, expande e recolhe', async () => {
    stubBlockMetrics(240, 72);
    renderPost(null, { content: `${fitsText} ${fitsText} ${fitsText}` });
    const showMore = screen.getByRole('button', { name: 'Ver mais' });
    await userEvent.click(showMore);
    expect(screen.getByRole('button', { name: 'Ocultar' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ocultar' }));
    expect(
      screen.getByRole('button', { name: 'Ver mais' }),
    ).toBeInTheDocument();
  });
});
