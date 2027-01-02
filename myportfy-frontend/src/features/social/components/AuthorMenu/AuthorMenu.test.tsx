import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AuthState } from '../../../auth/store';
import { renderWithProviders, seedAuth } from '../../../../test/render';
import { ToastProvider } from '../../../../shared/ui/toast';
import {
  blockUser,
  muteUser,
  unblockUser,
  unmuteUser,
} from '../../api/block-mute';
import { useBlockMuteUiStore } from '../../store';
import { AuthorMenu } from '.';

vi.mock('../../api/block-mute', () => ({
  muteUser: vi.fn(),
  unmuteUser: vi.fn(),
  blockUser: vi.fn(),
  unblockUser: vi.fn(),
  getBlockMuteList: vi.fn(),
}));

const authValue: AuthState = {
  user: { publicId: 'user-1', username: 'maria' } as AuthState['user'],
  authenticated: true,
  loading: false,
  login: vi.fn(async () => undefined),
  logout: vi.fn(async () => undefined),
  setUser: vi.fn(),
  restore: vi.fn(),
};

/** Regras de CSS geradas (styled-components) das classes do elemento. */
function regrasGeradas(element: Element): string {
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

function renderMenu(mutedByMe = false, blockedByMe = false) {
  return renderWithProviders(
    <>
      {seedAuth(authValue)}
      <ToastProvider>
        <AuthorMenu
          username="joao"
          displayName="João"
          mutedByMe={mutedByMe}
          blockedByMe={blockedByMe}
        />
      </ToastProvider>
    </>,
    '/joao',
  );
}

async function openMenu() {
  await userEvent.click(screen.getByRole('button', { name: 'Opções de João' }));
  return screen.getByRole('menu', { name: 'Opções de João' });
}

describe('AuthorMenu (bloquear/silenciar)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useBlockMuteUiStore.setState({ overrides: {} });
  });

  it('silencia por 7 dias pelo diálogo de duração', async () => {
    vi.mocked(muteUser).mockResolvedValue({
      mutedByMe: true,
    });
    renderMenu();

    const menu = await openMenu();
    await userEvent.click(
      within(menu).getByRole('menuitem', { name: 'Silenciar João' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Silenciar João' });
    expect(within(dialog).getByText(/não é avisada/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByLabelText('Por 7 dias'));
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Silenciar' }),
    );

    expect(muteUser).toHaveBeenCalledWith('joao', 'SEVEN_DAYS');
    const reopened = await openMenu();
    expect(
      within(reopened).getByRole('menuitem', { name: 'Dessilenciar João' }),
    ).toBeInTheDocument();
    // Sem toast de sucesso (#790): a troca do item do menu é o aviso.
    expect(screen.queryByText(/você silenciou/i)).not.toBeInTheDocument();
  });

  it('bloqueia só depois de confirmar as consequências', async () => {
    vi.mocked(blockUser).mockResolvedValue({
      blockedByMe: true,
    });
    renderMenu();

    const menu = await openMenu();
    await userEvent.click(
      within(menu).getByRole('menuitem', { name: 'Bloquear João' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Bloquear João' });
    expect(
      within(dialog).getByText(/portfólio público de @joao continua visível/),
    ).toBeInTheDocument();
    expect(blockUser).not.toHaveBeenCalled();

    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Bloquear' }),
    );
    expect(blockUser).toHaveBeenCalledWith('joao');
    const reopened = await openMenu();
    expect(
      within(reopened).getByRole('menuitem', { name: 'Desbloquear João' }),
    ).toBeInTheDocument();
  });

  it('dessilencia e desbloqueia direto pelo menu', async () => {
    vi.mocked(unmuteUser).mockResolvedValue({
      mutedByMe: false,
    });
    vi.mocked(unblockUser).mockResolvedValue({
      blockedByMe: false,
    });
    renderMenu(true, true);

    const menu = await openMenu();
    await userEvent.click(
      within(menu).getByRole('menuitem', { name: 'Dessilenciar João' }),
    );
    expect(unmuteUser).toHaveBeenCalledWith('joao');

    const reopened = await openMenu();
    await userEvent.click(
      within(reopened).getByRole('menuitem', { name: 'Desbloquear João' }),
    );
    expect(unblockUser).toHaveBeenCalledWith('joao');
  });

  it('estilo único (#1140): botão sem círculo, itens em peso normal e menu para baixo', async () => {
    // Uso padrão, o mesmo dos cards de busca: sem nenhuma variante,
    // o botão já nasce sem o círculo (regressão da #1140: a busca
    // renderizava o botão dentro de um círculo com borda).
    renderMenu();

    const button = screen.getByRole('button', { name: 'Opções de João' });
    const buttonRules = regrasGeradas(button);
    expect(buttonRules).toContain('border:none');
    expect(buttonRules).toContain('background:transparent');

    await userEvent.click(button);
    const menu = screen.getByRole('menu', { name: 'Opções de João' });
    const item = within(menu).getByRole('menuitem', {
      name: 'Silenciar João',
    });
    expect(regrasGeradas(item)).toContain('font-weight:400');
    // O menu abre para baixo do botão em todos os usos.
    expect(regrasGeradas(menu)).toContain('top:calc(100% + 0.8rem)');
  });

  it('não aparece para o próprio usuário', () => {
    renderWithProviders(
      <>
        {seedAuth(authValue)}
        <ToastProvider>
          <AuthorMenu username="maria" displayName="Maria" />
        </ToastProvider>
      </>,
      '/maria',
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
