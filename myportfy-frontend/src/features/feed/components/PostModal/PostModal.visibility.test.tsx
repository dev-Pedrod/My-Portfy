import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getCategories } from '../../api/categories';
import { createPost, updatePost } from '../../api/posts';
import { ToastProvider } from '../../../../shared/ui/toast';
import { renderWithProviders, seedAuth } from '../../../../test/render';
import { PostModal } from '.';
import { authValue, renderModal } from './PostModal.test-utils';
import composerStyles from './styles.ts?raw';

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

const visibilityRow = () =>
  screen.getByRole('button', { name: /Contador de visualizações/ });

const OPTION_LABELS = [
  'Padrão da conta',
  'Mostrar neste post',
  'Ocultar neste post',
];

const tipText = (label: string) => 'Contador de visualizações: ' + label;

// Chip só com ícone: o texto do estado não aparece no botão; o
// estado atual fica no nome acessível e no tooltip (aria-hidden,
// fora da árvore de acessibilidade).
const expectIconOnly = (label: string) => {
  const chip = visibilityRow();
  expect(chip).toHaveAccessibleName(tipText(label));
  // O único texto do botão é o do tooltip: o rótulo visível saiu.
  expect(chip.textContent?.trim()).toBe(tipText(label));
  for (const option of OPTION_LABELS) {
    expect(
      within(chip).queryByText(option, { selector: 'span:not([aria-hidden])' }),
    ).toBeNull();
  }
};

const tipOf = (chip: HTMLElement) =>
  chip.querySelector<HTMLElement>('[aria-hidden="true"]:not(svg)');

const renderEdit = (override: string | null) =>
  renderWithProviders(
    <>
      {seedAuth(authValue)}
      <ToastProvider>
        <PostModal
          toggle={vi.fn()}
          isUpdate
          postProps={
            {
              publicId: 'post-7',
              title: 'Título antigo',
              content: 'Conteúdo antigo',
              categories: [],
              viewCountVisibilityOverride: override,
            } as never
          }
        />
      </ToastProvider>
    </>,
    '/feed',
  );

const chooseOption = async (name: RegExp) => {
  await userEvent.click(visibilityRow());
  await userEvent.click(await screen.findByRole('radio', { name }));
};

describe('PostModal - visibilidade do contador (#853, chip da #1042)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCategories).mockResolvedValue([
      { id: 1, name: 'Geral' },
    ] as never);
    vi.mocked(createPost).mockResolvedValue({
      status: 201,
      data: 'post-9',
    } as never);
    vi.mocked(updatePost).mockResolvedValue({ status: 200 } as never);
  });

  it('criação: nasce no padrão da conta e a escolha do painel salva junto do post', async () => {
    renderModal();
    // Chip só com ícone na linha do autor: o nome acessível
    // carrega o rótulo completo; visível, só o olho.
    expectIconOnly('Padrão da conta');

    await chooseOption(/Mostrar neste post/);
    expectIconOnly('Mostrar neste post');

    await userEvent.type(
      await screen.findByLabelText(/conteúdo da publicação/i),
      'Post com contador liberado',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    await waitFor(() =>
      expect(createPost).toHaveBeenCalledWith(
        expect.objectContaining({ viewCountVisibilityOverride: 'PUBLIC' }),
      ),
    );
  });

  it('criação sem tocar no controle não manda o campo (nasce seguindo a conta)', async () => {
    renderModal();
    await userEvent.type(
      await screen.findByLabelText(/conteúdo da publicação/i),
      'Post comum',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    await waitFor(() => expect(createPost).toHaveBeenCalled());
    const payload = vi.mocked(createPost).mock.calls[0][0] as Record<
      string,
      unknown
    >;
    expect(payload.viewCountVisibilityOverride).toBeUndefined();
  });

  it('edição: a linha reflete o override atual e voltar ao padrão manda null explícito', async () => {
    renderEdit('ONLY_AUTHOR');

    expect(
      await screen.findByRole('dialog', { name: 'Editar publicação' }),
    ).toBeInTheDocument();
    expectIconOnly('Ocultar neste post');

    await chooseOption(/Seguir o padrão da conta/);
    expectIconOnly('Padrão da conta');

    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() =>
      expect(updatePost).toHaveBeenCalledWith(
        'post-7',
        expect.objectContaining({ viewCountVisibilityOverride: null }),
      ),
    );
  });

  it('CHIP-01 EYE-01 opening create post shows the selector with only the eye', () => {
    renderModal();
    const chip = visibilityRow();
    expectIconOnly('Padrão da conta');
    // Só o ícone do estado efetivo: um svg, nenhum texto visível.
    expect(chip.querySelectorAll('svg')).toHaveLength(1);
  });

  it('CHIP-02 every option leaves the selector without the option text', async () => {
    renderModal();
    expectIconOnly('Padrão da conta');
    await chooseOption(/Mostrar neste post/);
    expectIconOnly('Mostrar neste post');
    await chooseOption(/Ocultar neste post/);
    expectIconOnly('Ocultar neste post');
    await chooseOption(/Seguir o padrão da conta/);
    expectIconOnly('Padrão da conta');
  });

  it('CHIP-03 EYE-02 the closed selector does not show the chevron', async () => {
    renderModal();
    const chevrons = () =>
      visibilityRow().querySelectorAll(
        'svg.fi-chevron-down, svg[class*="chevron"], svg polyline[points="6 9 12 15 18 9"]',
      );
    expect(visibilityRow().querySelectorAll('svg')).toHaveLength(1);
    expect(chevrons()).toHaveLength(0);
    await chooseOption(/Ocultar neste post/);
    expect(visibilityRow().querySelectorAll('svg')).toHaveLength(1);
    expect(chevrons()).toHaveLength(0);
  });

  it('CHIP-04 opening the selector shows the three options with their texts', async () => {
    renderModal();
    await userEvent.click(visibilityRow());
    const panel = await screen.findByRole('dialog', {
      name: 'Visibilidade das visualizações',
    });
    expect(within(panel).getByText('Seguir o padrão da conta')).toBeVisible();
    expect(within(panel).getByText('Mostrar neste post')).toBeVisible();
    expect(within(panel).getByText('Ocultar neste post')).toBeVisible();
  });

  it('CHIP-05 the other controls of the create post modal stay in place', () => {
    renderModal();
    const dialog = screen.getByRole('dialog', { name: 'Criar publicação' });
    expect(
      within(dialog).getByRole('button', { name: 'Fechar' }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('textbox', { name: 'Título' }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText('0/50')).toBeInTheDocument();
    expect(
      within(dialog).getByLabelText(/conteúdo da publicação/i),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: 'Publicar' }),
    ).toBeInTheDocument();
    expect(dialog.querySelector('img')).not.toBeNull();
  });

  it('CHIP-07 the selector names the current option in its accessible name and tooltip', async () => {
    renderModal();
    const expectNamed = (label: string) => {
      const chip = visibilityRow();
      expect(chip).toHaveAccessibleName(tipText(label));
      const tip = tipOf(chip);
      expect(tip).not.toBeNull();
      expect(tip).toHaveAttribute('aria-hidden', 'true');
      expect(tip?.textContent?.trim()).toBe(tipText(label));
    };
    expectNamed('Padrão da conta');
    await chooseOption(/Mostrar neste post/);
    expectNamed('Mostrar neste post');
    await chooseOption(/Ocultar neste post/);
    expectNamed('Ocultar neste post');
  });

  it('CHIP-08 the selector keeps a touch area of at least 44px by 44px', () => {
    const block =
      composerStyles.match(
        /export const ViewChip = styled\.button\x60([\s\S]*?)\x60;/,
      )?.[1] ?? '';
    expect(block).toMatch(/min-width: 4\.4rem;/);
    expect(block).toMatch(/min-height: 4\.4rem;/);
  });

  it('CHIP-09 choosing an option and publishing saves the post with that option', async () => {
    renderModal();
    await chooseOption(/Ocultar neste post/);
    expectIconOnly('Ocultar neste post');
    await userEvent.type(
      await screen.findByLabelText(/conteúdo da publicação/i),
      'Post com contador oculto',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));
    await waitFor(() =>
      expect(createPost).toHaveBeenCalledWith(
        expect.objectContaining({ viewCountVisibilityOverride: 'ONLY_AUTHOR' }),
      ),
    );
  });

  it('CHIP-10 EYE-10 opening edit post shows the same eye-only selector with the current option', async () => {
    renderEdit('PUBLIC');
    expect(
      await screen.findByRole('dialog', { name: 'Editar publicação' }),
    ).toBeInTheDocument();
    expectIconOnly('Mostrar neste post');
    expect(visibilityRow().querySelectorAll('svg')).toHaveLength(1);
  });

  const viewChipBlock = () =>
    composerStyles.match(
      /export const ViewChip = styled\.button\x60([\s\S]*?)\x60;/,
    )?.[1] ?? '';

  it('EYE-01 the closed selector has no border and no background at rest', () => {
    renderModal();
    const block = viewChipBlock();
    expect(block).toMatch(/\n\s*border: none;/);
    expect(block).not.toMatch(/border: [^n][^o]/);
    expect(block).toMatch(/\n\s*background: transparent;/);
  });

  it('EYE-03 hovering the selector shows the surfaceMuted background', () => {
    const block = viewChipBlock();
    expect(block).toContain(
      '&:hover {\n        background: ${theme.colors.surfaceMuted};',
    );
  });

  it('EYE-04 keyboard focus shows the focusRing outline on the selector', () => {
    const block = viewChipBlock();
    expect(block).toContain(
      '&:focus-visible {\n      outline: 0.3rem solid ${theme.colors.focusRing};',
    );
  });

  it('EYE-05 opening the selector shows the three options with their texts', async () => {
    renderModal();
    await userEvent.click(visibilityRow());
    const panel = await screen.findByRole('dialog', {
      name: 'Visibilidade das visualizações',
    });
    expect(within(panel).getByText('Seguir o padrão da conta')).toBeVisible();
    expect(within(panel).getByText('Mostrar neste post')).toBeVisible();
    expect(within(panel).getByText('Ocultar neste post')).toBeVisible();
  });

  it('EYE-06 the selector names the current option in its accessible name and tooltip', async () => {
    renderModal();
    const chip = visibilityRow();
    expect(chip).toHaveAccessibleName(tipText('Padrão da conta'));
    expect(tipOf(chip)?.textContent?.trim()).toBe(tipText('Padrão da conta'));
    await chooseOption(/Ocultar neste post/);
    expect(visibilityRow()).toHaveAccessibleName(tipText('Ocultar neste post'));
    expect(tipOf(visibilityRow())?.textContent?.trim()).toBe(
      tipText('Ocultar neste post'),
    );
  });

  it('EYE-07 the other controls of the create post modal stay in place', () => {
    renderModal();
    const dialog = screen.getByRole('dialog', { name: 'Criar publicação' });
    expect(
      within(dialog).getByRole('button', { name: 'Fechar' }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('textbox', { name: 'Título' }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText('0/50')).toBeInTheDocument();
    expect(
      within(dialog).getByLabelText(/conteúdo da publicação/i),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: 'Publicar' }),
    ).toBeInTheDocument();
    expect(dialog.querySelector('img')).not.toBeNull();
  });

  it('EYE-08 the selector keeps a touch area of at least 44px by 44px', () => {
    const block = viewChipBlock();
    expect(block).toMatch(/min-width: 4\.4rem;/);
    expect(block).toMatch(/min-height: 4\.4rem;/);
  });

  it('EYE-11 choosing an option and publishing saves the post with that option', async () => {
    renderModal();
    await chooseOption(/Ocultar neste post/);
    expectIconOnly('Ocultar neste post');
    await userEvent.type(
      await screen.findByLabelText(/conteúdo da publicação/i),
      'Post com contador oculto e seletor só com o olho',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));
    await waitFor(() =>
      expect(createPost).toHaveBeenCalledWith(
        expect.objectContaining({ viewCountVisibilityOverride: 'ONLY_AUTHOR' }),
      ),
    );
  });
});
