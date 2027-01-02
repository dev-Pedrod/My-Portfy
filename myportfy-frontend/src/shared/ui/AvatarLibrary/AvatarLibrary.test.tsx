import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { AvatarSelection } from '../../lib/personas';
import { renderWithProviders } from '../../../test/render';
import { AvatarLibrary } from '.';

function renderLibrary(value: AvatarSelection = null) {
  const onSelect = vi.fn();
  renderWithProviders(<AvatarLibrary value={value} onSelect={onSelect} />);
  return { onSelect };
}

function renderLibraryWithConfirm(value: AvatarSelection = null) {
  const onSelect = vi.fn();
  renderWithProviders(
    <AvatarLibrary value={value} onSelect={onSelect} confirmBeforeApply />,
  );
  return { onSelect };
}

describe('AvatarLibrary (#1166)', () => {
  it('mostra a bolinha padrão primeiro, os 24 avatares e o crédito da licença', () => {
    renderLibrary();
    const options = screen.getAllByRole('radio');
    // 1 padrão + 24 da galeria.
    expect(options).toHaveLength(25);
    expect(options[0]).toHaveAccessibleName('Avatar padrão');
    expect(
      screen.getByText('Avatares: Personas by Draftbit'),
    ).toBeInTheDocument();
  });

  it('abas Todos, Feminino e Masculino filtram a grade, sem aba Neutro', async () => {
    renderLibrary();
    expect(
      screen.queryByRole('button', { name: 'Neutro' }),
    ).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Feminino' }));
    // Padrão + 8 femininos; os neutros só aparecem em Todos.
    expect(screen.getAllByRole('radio')).toHaveLength(9);

    await userEvent.click(screen.getByRole('button', { name: 'Masculino' }));
    expect(screen.getAllByRole('radio')).toHaveLength(9);

    await userEvent.click(screen.getByRole('button', { name: 'Todos' }));
    expect(screen.getAllByRole('radio')).toHaveLength(25);
  });

  it('selecionar um avatar chama onSelect com o id e o padrão com null', async () => {
    const { onSelect } = renderLibrary('f1');
    expect(screen.getByRole('radio', { name: 'Avatar 1' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await userEvent.click(screen.getByRole('radio', { name: 'Avatar 2' }));
    expect(onSelect).toHaveBeenCalledWith('m1');
    await userEvent.click(screen.getByRole('radio', { name: 'Avatar padrão' }));
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it('montador: navegar nas categorias e usar o avatar devolve a combinação', async () => {
    const { onSelect } = renderLibrary();
    await userEvent.click(
      screen.getByRole('button', { name: /montar meu avatar/i }),
    );
    expect(screen.getByAltText('Prévia do avatar montado')).toBeInTheDocument();
    // Cabelo padrão é o primeiro da lista; a seta avança para o segundo.
    await userEvent.click(
      screen.getByRole('button', { name: 'Cabelo: próximo' }),
    );
    expect(screen.getByText('Longo')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Pele: cor 6' }));
    await userEvent.click(
      screen.getByRole('button', { name: 'Usar este avatar' }),
    );
    expect(onSelect).toHaveBeenCalledWith({
      config: expect.objectContaining({ hair: 'Long', skinColor: '623D36' }),
    });
    // Usar volta para a galeria.
    expect(screen.getAllByRole('radio')).toHaveLength(25);
  });

  it('montador: voltar retorna à galeria sem escolher nada', async () => {
    const { onSelect } = renderLibrary();
    await userEvent.click(
      screen.getByRole('button', { name: /montar meu avatar/i }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Voltar' }));
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getAllByRole('radio')).toHaveLength(25);
  });
});

describe('AvatarLibrary com confirmação (#1166)', () => {
  it('clicar só marca; quem aplica é o botão Usar este avatar', async () => {
    const { onSelect } = renderLibraryWithConfirm();
    await userEvent.click(screen.getByRole('radio', { name: 'Avatar 1' }));
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByRole('radio', { name: 'Avatar 1' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Usar este avatar' }),
    );
    expect(onSelect).toHaveBeenCalledWith('f1');
  });

  it('sem mudar a escolha, o botão de aplicar fica desabilitado', () => {
    renderLibraryWithConfirm('f1');
    expect(
      screen.getByRole('button', { name: 'Usar este avatar' }),
    ).toBeDisabled();
  });

  it('com um avatar montado escolhido, a grade mostra a prévia dele', () => {
    renderLibrary({
      config: {
        skinColor: 'FFDFC4',
        hair: 'Buzzcut',
        hairColor: '362C47',
        eyes: 'Open',
        mouth: 'Smile',
        facialHair: 'None',
        body: 'Round',
        bodyColor: '54D7C7',
      },
    });
    const montado = screen.getByRole('radio', { name: 'Avatar montado' });
    expect(montado).toHaveAttribute('aria-checked', 'true');
    expect(montado.querySelector('img')).toHaveAttribute(
      'src',
      expect.stringContaining('data:image/svg+xml'),
    );
  });
});
