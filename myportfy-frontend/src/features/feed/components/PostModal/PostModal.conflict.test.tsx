import { act, configure, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.setConfig({ testTimeout: 20000 });
configure({ asyncUtilTimeout: 10000 });

import { resendConfirmationEmail } from '../../../auth/api/auth';
import { getCategories } from '../../api/categories';
import { getPostById, updatePost } from '../../api/posts';
import { ToastProvider } from '../../../../shared/ui/toast';
import { renderWithProviders, seedAuth } from '../../../../test/render';
import { PostModal } from '.';
import { authValue } from './PostModal.test-utils';

vi.mock('../../api/categories', () => ({
  getCategories: vi.fn(),
}));

vi.mock('../../../auth/api/auth', () => ({
  resendConfirmationEmail: vi.fn(),
}));

vi.mock('../../api/posts', () => ({
  getPostById: vi.fn(),
  createPost: vi.fn(),
  updatePost: vi.fn(),
  deletePostImage: vi.fn(),
  addPostImage: vi.fn(),
  removePostImage: vi.fn(),
  reorderPostImages: vi.fn(),
}));

const basePost = {
  publicId: 'post-7',
  title: 'Título antigo',
  content: 'Conteúdo antigo',
  categories: [{ id: 2, name: 'Tecnologia' }],
};

const conflictError = {
  isAxiosError: true,
  response: {
    status: 409,
    data: {
      code: 'EDIT_CONFLICT',
      message:
        'Este conteúdo foi alterado em outro lugar. Recarregue para ver a versão atual.',
    },
  },
};

describe('PostModal - conflito de edição (#665)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCategories).mockResolvedValue([
      { id: 1, name: 'Geral' },
      { id: 2, name: 'Tecnologia' },
    ] as never);
    vi.mocked(resendConfirmationEmail).mockResolvedValue({} as never);
    // Detalhe ao abrir: versão 3. No refetch do conflito: versão 4.
    vi.mocked(getPostById)
      .mockResolvedValueOnce({ ...basePost, version: 3 } as never)
      .mockResolvedValue({ ...basePost, version: 4 } as never);
    vi.mocked(updatePost)
      .mockRejectedValueOnce(conflictError)
      .mockResolvedValue({
        status: 200,
        data: { ...basePost, version: 5 },
      } as never);
  });

  it('409 mantém o modal aberto com o texto digitado e o próximo salvar usa a versão recarregada', async () => {
    const toggle = vi.fn();
    renderWithProviders(
      <>
        {seedAuth(authValue)}
        <ToastProvider>
          <PostModal toggle={toggle} isUpdate postProps={basePost as never} />
        </ToastProvider>
      </>,
      '/feed',
    );

    const content = await screen.findByLabelText(/conteúdo da publicação/i);
    await waitFor(() => expect(getPostById).toHaveBeenCalledWith('post-7'));
    await userEvent.clear(content);
    await userEvent.type(content, 'Conteúdo digitado por mim');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    // Conflito: aviso inline, modal aberto e texto preservado.
    expect(
      await screen.findByText(/foi alterada em outro lugar/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(toggle).not.toHaveBeenCalled();
    expect(content).toHaveTextContent('Conteúdo digitado por mim');
    // A versão foi recarregada do detalhe.
    await waitFor(() => expect(getPostById).toHaveBeenCalledTimes(2));

    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(updatePost).toHaveBeenCalledTimes(2);
    expect(updatePost).toHaveBeenNthCalledWith(
      1,
      'post-7',
      expect.objectContaining({ version: 3 }),
    );
    expect(updatePost).toHaveBeenNthCalledWith(
      2,
      'post-7',
      expect.objectContaining({ version: 4 }),
    );
    await waitFor(() => expect(toggle).toHaveBeenCalled());
  });

  it('cartão sem versão (o feed não a carrega) não marca conflito falso quando o detalhe chega no meio da digitação (#1193)', async () => {
    const toggle = vi.fn();
    // O cartão do feed não traz a versão: a API só a devolve no
    // detalhe do autor e na resposta do update (#665). O post é o
    // recém-criado do relato: versão 0 no detalhe.
    let resolveDetail: ((value: unknown) => void) | undefined;
    vi.mocked(getPostById).mockReset();
    vi.mocked(getPostById).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveDetail = resolve;
        }) as never,
    );
    vi.mocked(updatePost).mockReset();
    vi.mocked(updatePost).mockResolvedValue({
      status: 200,
      data: { ...basePost, version: 1 },
    } as never);
    renderWithProviders(
      <>
        {seedAuth(authValue)}
        <ToastProvider>
          <PostModal toggle={toggle} isUpdate postProps={basePost as never} />
        </ToastProvider>
      </>,
      '/feed',
    );

    const content = await screen.findByLabelText(/conteúdo da publicação/i);
    await userEvent.clear(content);
    await userEvent.type(content, 'Texto digitado por mim');

    // O detalhe fresco chega no meio da digitação com a versão
    // real do post. Sem versão de partida, ele É a partida: nada
    // de aviso de conflito. A espera dá tempo de o efeito do
    // detalhe rodar: sem a correção, o aviso aparece nela.
    await act(async () => {
      resolveDetail?.({ ...basePost, version: 0 });
    });
    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 300);
      });
    });

    expect(
      screen.queryByText(/foi alterada em outro lugar/i),
    ).not.toBeInTheDocument();
    expect(content).toHaveTextContent('Texto digitado por mim');

    // Salvar usa a versão do detalhe (0), não fica sem locking.
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(updatePost).toHaveBeenCalledWith(
      'post-7',
      expect.objectContaining({ version: 0 }),
    );
    await waitFor(() => expect(toggle).toHaveBeenCalled());
  });

  it('detalhe tardio com versão maior que a do cartão avisa o conflito sem apagar a digitação (#1029)', async () => {
    const toggle = vi.fn();
    // O detalhe fresco fica pendente: o autor digita antes de ele
    // resolver (o cenário do celular lento da #1020).
    let resolveDetail: ((value: unknown) => void) | undefined;
    vi.mocked(getPostById).mockReset();
    vi.mocked(getPostById).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveDetail = resolve;
        }) as never,
    );
    vi.mocked(updatePost).mockReset();
    vi.mocked(updatePost).mockResolvedValue({
      status: 200,
      data: { ...basePost, version: 5 },
    } as never);
    renderWithProviders(
      <>
        {seedAuth(authValue)}
        <ToastProvider>
          <PostModal
            toggle={toggle}
            isUpdate
            postProps={{ ...basePost, version: 3 } as never}
          />
        </ToastProvider>
      </>,
      '/feed',
    );

    const content = await screen.findByLabelText(/conteúdo da publicação/i);
    await userEvent.clear(content);
    await userEvent.type(content, 'Texto digitado por mim');
    expect(content).toHaveTextContent('Texto digitado por mim');

    // O detalhe chega no meio da edição com versão maior e conteúdo
    // diferente: o post mudou em outro lugar durante a abertura.
    // Antes da correção, a guarda da #1020 promovia a versão em
    // silêncio e o salvar sobrescrevia a edição mais nova sem o
    // aviso da #665.
    await act(async () => {
      resolveDetail?.({
        ...basePost,
        content: 'Conteúdo mais novo de outra sessão',
        version: 4,
      });
    });

    // O mesmo aviso do caminho do 409: inline, modal aberto e o
    // texto digitado mantido (o conteúdo do detalhe NÃO entra).
    expect(
      await screen.findByText(/foi alterada em outro lugar/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(toggle).not.toHaveBeenCalled();
    expect(content).toHaveTextContent('Texto digitado por mim');
    expect(content).not.toHaveTextContent('outra sessão');

    // A versão promovida continua utilizável: salvar grava por
    // cima da versão atual (4), como o aviso promete.
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(updatePost).toHaveBeenCalledWith(
      'post-7',
      expect.objectContaining({ version: 4 }),
    );
    await waitFor(() => expect(toggle).toHaveBeenCalled());
  });

  it('500 ao salvar mantém o modal aberto com erro inline, sem toast (#790)', async () => {
    const toggle = vi.fn();
    vi.mocked(updatePost).mockReset();
    vi.mocked(updatePost).mockRejectedValue({
      isAxiosError: true,
      response: { status: 500, data: { message: 'Erro interno.' } },
    });
    renderWithProviders(
      <>
        {seedAuth(authValue)}
        <ToastProvider>
          <PostModal toggle={toggle} isUpdate postProps={basePost as never} />
        </ToastProvider>
      </>,
      '/feed',
    );

    const content = await screen.findByLabelText(/conteúdo da publicação/i);
    await userEvent.type(content, ' mais texto');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    // Antes o 500 fechava o modal com toast; agora o erro é
    // inline e o texto continua no editor.
    expect(await screen.findByText('Erro interno.')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(toggle).not.toHaveBeenCalled();
  });
});
