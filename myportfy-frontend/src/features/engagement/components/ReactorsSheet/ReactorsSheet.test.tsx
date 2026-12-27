import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../../../test/render';
import { getPostReactions } from '../../api/interactions';
import type {
  ReactionListResponse,
  ReactionSummaryGroup,
  ReactionUser,
} from '../../types';
import { ReactorsSheet } from '.';

vi.mock('../../api/interactions', () => ({
  getPostReactions: vi.fn(),
}));

const HEART = '\u2764\uFE0F';
const FIRE = '\u{1F525}';
const CLAP = '\u{1F44F}';
const IDEA = '\u{1F4A1}';
const FUNNY = '\u{1F602}';

const mockedGet = vi.mocked(getPostReactions);

function person(fullName: string, emoji: string): ReactionUser {
  return {
    user: {
      publicId: `public-${fullName}`,
      username: fullName.toLowerCase(),
      fullName,
      email: '',
    },
    emoji,
    createdAt: '2026-12-27T10:00:00.000Z',
  };
}

function pageOf(
  items: ReactionUser[],
  groups: ReactionSummaryGroup[],
  total: number,
  nextCursor: string | null = null,
): ReactionListResponse {
  return { items, nextCursor, groups, total };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function chipButton(emoji: string): HTMLElement {
  const button = screen
    .getAllByRole('button')
    .find((candidate) => candidate.textContent?.includes(emoji));
  if (!button) throw new Error(`chip não encontrado: ${emoji}`);
  return button;
}

/** Chamadas ao servidor com filtro de grupo (terceiro argumento). */
function callsWithType(emoji: string) {
  return mockedGet.mock.calls.filter(([, , type]) => type === emoji);
}

describe('ReactorsSheet (#894)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('primeira abertura mostra o skeleton da lista, sem o texto seco', async () => {
    const pending = deferred<ReactionListResponse>();
    mockedGet.mockImplementation(() => pending.promise);

    renderWithProviders(<ReactorsSheet postId="post-1" onClose={() => {}} />);

    expect(screen.getByRole('status')).toHaveTextContent('Carregando reações');
    expect(screen.queryByText('Carregando...')).not.toBeInTheDocument();

    pending.resolve(
      pageOf([person('Ana', HEART)], [{ emoji: HEART, count: 1 }], 1),
    );
    expect(await screen.findByText('Ana')).toBeInTheDocument();
  });

  it('trocar de chip mantém a lista anterior visível enquanto o grupo carrega', async () => {
    const groups = [
      { emoji: HEART, count: 1 },
      { emoji: FIRE, count: 1 },
    ];
    const firePending = deferred<ReactionListResponse>();
    mockedGet.mockImplementation((_postId, _cursor, type) => {
      if (type === FIRE) return firePending.promise;
      if (type) {
        return Promise.resolve(pageOf([person('Ana', HEART)], groups, 2));
      }
      return Promise.resolve(
        pageOf(
          [person('Ana', HEART), person('Bia', FIRE)],
          groups,
          2,
          'proxima',
        ),
      );
    });
    const user = userEvent.setup();
    renderWithProviders(<ReactorsSheet postId="post-1" onClose={() => {}} />);
    expect(await screen.findByText('Ana')).toBeInTheDocument();
    expect(screen.getByText('Bia')).toBeInTheDocument();
    // A lista rolável é a mãe das linhas (a linha é filha direta).
    const list = screen.getByText('Ana').closest('div')!
      .parentElement as HTMLElement;
    expect(getComputedStyle(list).opacity).toBe('1');

    await user.click(chipButton(FIRE));

    // A página do grupo ainda não chegou: a lista anterior continua
    // na tela (placeholder), esmaecida, sem o carregamento vazio.
    expect(screen.getByText('Ana')).toBeInTheDocument();
    expect(screen.getByText('Bia')).toBeInTheDocument();
    expect(screen.queryByText('Carregando...')).not.toBeInTheDocument();
    expect(chipButton(FIRE)).toHaveAttribute('aria-pressed', 'true');
    expect(getComputedStyle(list).opacity).toBe('0.55');

    firePending.resolve(pageOf([person('Bia', FIRE)], groups, 2));
    await waitFor(() => {
      expect(screen.queryByText('Ana')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Bia')).toBeInTheDocument();
    expect(getComputedStyle(list).opacity).toBe('1');
  });

  it('ao abrir, pré-busca só os 3 grupos mais reagidos', async () => {
    const groups = [
      { emoji: HEART, count: 5 },
      { emoji: FIRE, count: 4 },
      { emoji: CLAP, count: 3 },
      { emoji: IDEA, count: 2 },
      { emoji: FUNNY, count: 1 },
    ];
    mockedGet.mockImplementation((_postId, _cursor, type) =>
      Promise.resolve(
        pageOf([person('Ana', HEART)], groups, 15, type ? null : 'proxima'),
      ),
    );

    renderWithProviders(<ReactorsSheet postId="post-1" onClose={() => {}} />);
    expect(await screen.findByText('Ana')).toBeInTheDocument();

    await waitFor(() => {
      expect(callsWithType(CLAP)).toHaveLength(1);
    });
    expect(callsWithType(HEART)).toHaveLength(1);
    expect(callsWithType(FIRE)).toHaveLength(1);
    // 4º e 5º grupos ficam sob demanda: nenhuma requisição por eles.
    expect(callsWithType(IDEA)).toHaveLength(0);
    expect(callsWithType(FUNNY)).toHaveLength(0);
  });

  it('com a lista "Todos" completa, o chip filtra em memória, sem rede', async () => {
    const groups = [
      { emoji: FIRE, count: 2 },
      { emoji: HEART, count: 1 },
    ];
    mockedGet.mockImplementation(() =>
      Promise.resolve(
        pageOf(
          [person('Ana', HEART), person('Bia', FIRE), person('Caio', FIRE)],
          groups,
          3,
        ),
      ),
    );
    const user = userEvent.setup();
    renderWithProviders(<ReactorsSheet postId="post-1" onClose={() => {}} />);
    expect(await screen.findByText('Ana')).toBeInTheDocument();
    // Lista completa (sem próximo cursor): nem a pré-busca dispara.
    expect(mockedGet).toHaveBeenCalledTimes(1);

    await user.click(chipButton(FIRE));

    expect(screen.queryByText('Ana')).not.toBeInTheDocument();
    expect(screen.getByText('Bia')).toBeInTheDocument();
    expect(screen.getByText('Caio')).toBeInTheDocument();
    expect(mockedGet).toHaveBeenCalledTimes(1);
    expect(callsWithType(FIRE)).toHaveLength(0);
  });

  it('com a lista incompleta, chip fora dos pré-buscados filtra no servidor', async () => {
    const groups = [
      { emoji: HEART, count: 9 },
      { emoji: FIRE, count: 8 },
      { emoji: CLAP, count: 7 },
      { emoji: IDEA, count: 6 },
    ];
    mockedGet.mockImplementation((_postId, _cursor, type) => {
      if (type === IDEA) {
        return Promise.resolve(pageOf([person('Duda', IDEA)], groups, 30));
      }
      if (type) return Promise.resolve(pageOf([], groups, 30));
      return Promise.resolve(
        pageOf([person('Ana', HEART)], groups, 30, 'proxima'),
      );
    });
    const user = userEvent.setup();
    renderWithProviders(<ReactorsSheet postId="post-1" onClose={() => {}} />);
    expect(await screen.findByText('Ana')).toBeInTheDocument();
    await waitFor(() => {
      expect(callsWithType(CLAP)).toHaveLength(1);
    });
    // IDEA é o 4º grupo: fora da pré-busca, nenhuma chamada com ele.
    expect(callsWithType(IDEA)).toHaveLength(0);

    await user.click(chipButton(IDEA));

    await waitFor(() => {
      expect(callsWithType(IDEA)).toHaveLength(1);
    });
    expect(await screen.findByText('Duda')).toBeInTheDocument();
    expect(screen.queryByText('Ana')).not.toBeInTheDocument();
  });
});

describe('ReactorsSheet (#907)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('placeholder da troca de chip: lista sem clique e cada linha com o glifo do próprio emoji', async () => {
    const groups = [
      { emoji: HEART, count: 1 },
      { emoji: FIRE, count: 1 },
    ];
    const firePending = deferred<ReactionListResponse>();
    mockedGet.mockImplementation((_postId, _cursor, type) => {
      if (type === FIRE) return firePending.promise;
      if (type) {
        return Promise.resolve(pageOf([person('Ana', HEART)], groups, 2));
      }
      return Promise.resolve(
        pageOf(
          [person('Ana', HEART), person('Bia', FIRE)],
          groups,
          2,
          'proxima',
        ),
      );
    });
    const user = userEvent.setup();
    renderWithProviders(<ReactorsSheet postId="post-1" onClose={() => {}} />);
    expect(await screen.findByText('Ana')).toBeInTheDocument();
    const list = screen.getByText('Ana').closest('div')!
      .parentElement as HTMLElement;
    expect(getComputedStyle(list).pointerEvents).toBe('auto');

    await user.click(chipButton(FIRE));

    // Placeholder ativo: as linhas em tela são as do grupo anterior
    // (a Ana, de coração, sob o chip de fogo). A lista esmaecida
    // não aceita clique — tocar nela não pode abrir o perfil de
    // quem não reagiu com o emoji selecionado.
    expect(getComputedStyle(list).opacity).toBe('0.55');
    expect(getComputedStyle(list).pointerEvents).toBe('none');
    // E cada linha mostra o emoji daquela pessoa, não o do chip:
    // a linha da Ana exibe o coração; a da Bia, o fogo.
    const anaRow = screen.getByText('Ana').closest('div') as HTMLElement;
    const biaRow = screen.getByText('Bia').closest('div') as HTMLElement;
    expect(within(anaRow).getByRole('img')).toHaveTextContent(HEART);
    expect(within(biaRow).getByRole('img')).toHaveTextContent(FIRE);

    firePending.resolve(pageOf([person('Bia', FIRE)], groups, 2));
    await waitFor(() => {
      expect(screen.queryByText('Ana')).not.toBeInTheDocument();
    });
    // Com os dados reais do grupo, a lista volta a ser clicável e
    // a linha segue com o glifo do próprio emoji.
    expect(getComputedStyle(list).pointerEvents).toBe('auto');
    const biaRowReal = screen.getByText('Bia').closest('div') as HTMLElement;
    expect(within(biaRowReal).getByRole('img')).toHaveTextContent(FIRE);
  });
});
