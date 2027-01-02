import { configure, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.setConfig({ testTimeout: 20000 });
configure({ asyncUtilTimeout: 10000 });
import { type AuthState } from '../../../auth/store';
import { ToastProvider } from '../../../../shared/ui/toast';
import { resendConfirmationEmail } from '../../../auth/api/auth';
import {
  deleteProfilePicture,
  getCurrentUser,
  updateCurrentUser,
  uploadProfilePicture,
} from '../../api/user';
import { renderWithProviders, seedAuth } from '../../../../test/render';
import { Gender, type User } from '../../../../shared/types/user';
import { ProfilePage } from '.';

vi.mock('../../api/user', () => ({
  getCurrentUser: vi.fn(),
  updateCurrentUser: vi.fn(),
  changePassword: vi.fn(),
  uploadProfilePicture: vi.fn(),
  deleteProfilePicture: vi.fn(),
}));
vi.mock('../../../auth/api/auth', () => ({
  resendConfirmationEmail: vi.fn(),
}));

const getCurrentUserMock = vi.mocked(getCurrentUser);
const updateCurrentUserMock = vi.mocked(updateCurrentUser);
const resendMock = vi.mocked(resendConfirmationEmail);
const uploadPhotoMock = vi.mocked(uploadProfilePicture);
const deletePhotoMock = vi.mocked(deleteProfilePicture);

const me: User = {
  publicId: 'user-1',
  username: 'joao',
  fullName: 'João Pedro',
  email: 'joao@example.com',
  birthDate: '1998-05-10',
  emailConfirmed: false,
};

function renderProfile(embedded = false) {
  const value: AuthState = {
    user: me,
    authenticated: true,
    loading: false,
    login: vi.fn(async () => undefined),
    logout: vi.fn(async () => undefined),
    setUser: vi.fn(),
    restore: vi.fn(),
  };
  return renderWithProviders(
    <ToastProvider>
      <>
        {seedAuth(value)}
        <ProfilePage embedded={embedded} />
      </>
    </ToastProvider>,
    embedded ? '/u/joao' : '/profile',
  );
}

describe('ProfilePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCurrentUserMock.mockResolvedValue(me);
  });

  it('carrega GET /users/me, mostra username/e-mail e status de confirmação', async () => {
    renderProfile();

    expect(
      await screen.findByRole('heading', { name: 'Perfil' }),
    ).toBeInTheDocument();
    expect(await screen.findByDisplayValue('João Pedro')).toBeInTheDocument();
    expect(screen.getByDisplayValue('joao@example.com')).toBeInTheDocument();
    expect(screen.getByLabelText(/biografia/i)).toBeInTheDocument();
    expect(screen.getByText(/e-mail não confirmado/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/data de nascimento/i)).toHaveValue(
      '1998-05-10',
    );
  });

  it('salva nome completo via PUT /users/me com feedback', async () => {
    updateCurrentUserMock.mockResolvedValue({
      ...me,
      fullName: 'João Pedro Silva',
    });
    renderProfile();

    const name = await screen.findByDisplayValue('João Pedro');
    await userEvent.clear(name);
    await userEvent.type(name, 'João Pedro Silva');
    await userEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );

    expect(updateCurrentUserMock).toHaveBeenCalledWith(
      expect.objectContaining({
        fullName: 'João Pedro Silva',
        birthDate: '1998-05-10',
      }),
    );
    expect(
      await screen.findByText(/perfil atualizado com sucesso/i),
    ).toBeInTheDocument();
  });

  it('salva outra edição com nome legado fora da régua sem mexer nele (#983)', async () => {
    // Conta do login social criada antes da #983: o nome gravado
    // (reserva = username) está fora da régua atual; sem alterá-lo,
    // o resto do perfil tem que salvar.
    const legado: User = {
      ...me,
      username: 'cecilia.xavier',
      fullName: 'cecilia.xavier',
    };
    getCurrentUserMock.mockResolvedValue(legado);
    updateCurrentUserMock.mockResolvedValue({
      ...legado,
      biography: 'Nova bio',
    });
    renderProfile();

    const bio = await screen.findByLabelText(/biografia/i);
    await userEvent.type(bio, 'Nova bio');
    await userEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );

    expect(updateCurrentUserMock).toHaveBeenCalledWith(
      expect.objectContaining({
        fullName: 'cecilia.xavier',
        biography: 'Nova bio',
      }),
    );
    expect(
      await screen.findByText(/perfil atualizado com sucesso/i),
    ).toBeInTheDocument();
  });

  it('nome alterado para fora da régua continua barrado no envio (#983)', async () => {
    renderProfile();

    const name = await screen.findByDisplayValue('João Pedro');
    await userEvent.clear(name);
    await userEvent.type(name, 'João123');
    await userEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );

    expect(updateCurrentUserMock).not.toHaveBeenCalled();
    expect(
      await screen.findByText(/use somente letras no nome/i),
    ).toBeInTheDocument();
  });

  it('biografia é textarea de 255 e salva com quebras e linha em branco (#1045)', async () => {
    updateCurrentUserMock.mockResolvedValue({
      ...me,
      biography: 'Linha um\n\nLinha dois\nLinha três',
    });
    renderProfile();

    const bio = await screen.findByLabelText(/biografia/i);
    expect(bio.tagName).toBe('TEXTAREA');
    expect(bio).toHaveAttribute('maxlength', '255');

    fireEvent.change(bio, {
      target: { value: 'Linha um\n\nLinha dois\nLinha três' },
    });
    await userEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );

    expect(updateCurrentUserMock).toHaveBeenCalledWith(
      expect.objectContaining({
        biography: 'Linha um\n\nLinha dois\nLinha três',
      }),
    );
  });

  it('biografia segura o último valor válido ao passar dos tetos (#1045)', async () => {
    renderProfile();

    const bio = (await screen.findByLabelText(
      /biografia/i,
    )) as HTMLTextAreaElement;
    const valida = 'um\n\ndois\ntrês';
    fireEvent.change(bio, { target: { value: valida } });
    expect(bio.value).toBe(valida);

    // Quarta quebra de linha: não entra.
    fireEvent.change(bio, { target: { value: `${valida}\nquatro` } });
    expect(bio.value).toBe(valida);

    // Segunda linha em branco seguida: não entra.
    fireEvent.change(bio, { target: { value: 'um\n\n\ndois' } });
    expect(bio.value).toBe(valida);

    // Acima de 255 caracteres: não entra.
    fireEvent.change(bio, { target: { value: 'a'.repeat(256) } });
    expect(bio.value).toBe(valida);
  });

  // Regressão #1128: o cadastro mostra o texto livre ao escolher
  // "Outro" (#589), mas a edição do perfil nunca renderizava o
  // campo — quem tinha gênero Outro não via nem editava a própria
  // descrição. Sem a correção o campo não existe na tela e estes
  // testes falham ao procurá-lo pelo rótulo.
  it('gênero Outro gravado abre a edição com o texto livre preenchido (#1128)', async () => {
    // A API devolve o nome do enum em maiúsculas, como no select.
    const outro: User = {
      ...me,
      gender: 'OTHER' as Gender,
      genderDescription: 'Não-binário',
    };
    getCurrentUserMock.mockResolvedValue(outro);
    updateCurrentUserMock.mockResolvedValue(outro);
    renderProfile();

    const description = await screen.findByLabelText(
      /como você se identifica/i,
    );
    expect(description).toHaveValue('Não-binário');

    await userEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );
    expect(updateCurrentUserMock).toHaveBeenCalledWith(
      expect.objectContaining({
        gender: 'OTHER',
        genderDescription: 'Não-binário',
      }),
    );
  });

  it('selecionar Outro mostra o texto livre e salvar o envia junto (#1128)', async () => {
    updateCurrentUserMock.mockResolvedValue({
      ...me,
      gender: 'OTHER' as Gender,
      genderDescription: 'Agênero',
    });
    renderProfile();
    await screen.findByDisplayValue('João Pedro');

    expect(
      screen.queryByLabelText(/como você se identifica/i),
    ).not.toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText(/gênero/i), 'OTHER');
    const description = await screen.findByLabelText(
      /como você se identifica/i,
    );
    await userEvent.type(description, 'Agênero');
    await userEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );

    expect(updateCurrentUserMock).toHaveBeenCalledWith(
      expect.objectContaining({
        gender: 'OTHER',
        genderDescription: 'Agênero',
      }),
    );
  });

  it('trocar de Outro para outro gênero esconde o texto livre e não o envia (#1128)', async () => {
    const outro: User = {
      ...me,
      gender: 'OTHER' as Gender,
      genderDescription: 'Não-binário',
    };
    getCurrentUserMock.mockResolvedValue(outro);
    updateCurrentUserMock.mockResolvedValue({
      ...outro,
      gender: 'FEMALE' as Gender,
      genderDescription: undefined,
    });
    renderProfile();

    expect(
      await screen.findByLabelText(/como você se identifica/i),
    ).toHaveValue('Não-binário');

    await userEvent.selectOptions(screen.getByLabelText(/gênero/i), 'FEMALE');
    expect(
      screen.queryByLabelText(/como você se identifica/i),
    ).not.toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );
    const calls = updateCurrentUserMock.mock.calls;
    const payload = calls[calls.length - 1][0];
    expect(payload).toMatchObject({ gender: 'FEMALE' });
    expect(payload).not.toHaveProperty('genderDescription');
  });

  it('texto livre acima de 60 caracteres barra o envio com o erro do cadastro (#1128)', async () => {
    const outro: User = {
      ...me,
      gender: 'OTHER' as Gender,
      genderDescription: '',
    };
    getCurrentUserMock.mockResolvedValue(outro);
    renderProfile();

    const description = await screen.findByLabelText(
      /como você se identifica/i,
    );
    // fireEvent.change monta o valor de uma vez, passando do
    // maxLength que só limita a digitação tecla a tecla.
    fireEvent.change(description, { target: { value: 'a'.repeat(61) } });
    await userEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );

    expect(updateCurrentUserMock).not.toHaveBeenCalled();
    expect(
      await screen.findByText('A descrição deve ter no máximo 60 caracteres.'),
    ).toBeInTheDocument();
  });

  it('reenvia o e-mail de confirmação', async () => {
    resendMock.mockResolvedValue({ status: 200 } as never);
    renderProfile();

    await userEvent.click(
      await screen.findByRole('button', {
        name: /reenviar e-mail de confirmação/i,
      }),
    );

    expect(resendMock).toHaveBeenCalled();
    expect(
      await screen.findByText(/novo e-mail de confirmação/i),
    ).toBeInTheDocument();
  });

  it('troca a foto de perfil com preview e confirmação', async () => {
    uploadPhotoMock.mockResolvedValue('https://cdn.example.com/nova.jpg');
    renderProfile();

    expect(
      await screen.findByRole('button', { name: /trocar foto de perfil/i }),
    ).toBeInTheDocument();
    const input = screen.getByLabelText(/escolher nova foto de perfil/i);
    const file = new File(['fake'], 'foto.png', { type: 'image/png' });
    await userEvent.upload(input, file);

    // A foto escolhida abre o editor antes do preview (#1041):
    // sem edição, o "Avançar" entrega o arquivo original.
    await userEvent.click(
      await screen.findByRole('button', { name: 'Avançar' }),
    );

    expect(
      await screen.findByAltText(/pré-visualização da nova foto/i),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: /usar esta foto/i }),
    );

    expect(uploadPhotoMock).toHaveBeenCalledWith(file);
    expect(
      await screen.findByText(/foto de perfil atualizada/i),
    ).toBeInTheDocument();
    expect(screen.getByAltText('Foto de perfil')).toHaveAttribute(
      'src',
      'https://cdn.example.com/nova.jpg',
    );
  });

  it('painel de avatar: escolher na biblioteca salva a escolha pelo PUT /users/me (#1166)', async () => {
    updateCurrentUserMock.mockResolvedValue({
      ...me,
      avatarChoice: '{"kind":"PERSONA","id":"f1"}',
    });
    renderProfile();

    await userEvent.click(
      await screen.findByRole('button', { name: /trocar foto de perfil/i }),
    );
    // O painel oferece o envio de foto de sempre e a biblioteca.
    expect(
      await screen.findByRole('dialog', { name: /trocar foto de perfil/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /enviar foto/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Avatares: Personas by Draftbit'),
    ).toBeInTheDocument();

    // Clicar só marca: sem confirmar, nada é salvo (#1166).
    await userEvent.click(screen.getByRole('radio', { name: 'Avatar 1' }));
    expect(updateCurrentUserMock).not.toHaveBeenCalled();

    await userEvent.click(
      screen.getByRole('button', { name: 'Usar este avatar' }),
    );
    expect(updateCurrentUserMock).toHaveBeenCalledWith(
      expect.objectContaining({
        avatarChoice: '{"kind":"PERSONA","id":"f1"}',
      }),
    );
    expect(await screen.findByText(/avatar atualizado/i)).toBeInTheDocument();
    // Confirmar fecha o painel.
    expect(
      screen.queryByRole('dialog', { name: /trocar foto de perfil/i }),
    ).not.toBeInTheDocument();
  });

  it('painel de avatar: com foto no perfil, confirmar o avatar remove a foto (#1166)', async () => {
    const comFoto: User = {
      ...me,
      profilePictureURL: 'https://cdn.example.com/foto-atual.jpg',
    };
    getCurrentUserMock.mockResolvedValue(comFoto);
    updateCurrentUserMock.mockResolvedValue({
      ...comFoto,
      avatarChoice: '{"kind":"PERSONA","id":"f1"}',
    });
    deletePhotoMock.mockResolvedValue(undefined);
    renderProfile();

    await userEvent.click(
      await screen.findByRole('button', { name: /trocar foto de perfil/i }),
    );
    await userEvent.click(
      await screen.findByRole('radio', { name: 'Avatar 1' }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Usar este avatar' }),
    );

    expect(updateCurrentUserMock).toHaveBeenCalledWith(
      expect.objectContaining({
        avatarChoice: '{"kind":"PERSONA","id":"f1"}',
      }),
    );
    // A foto sai na mesma ação: sem isso o avatar salvo não
    // aparecia em lugar nenhum, porque a foto vencia na exibição.
    expect(deletePhotoMock).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/avatar atualizado/i)).toBeInTheDocument();
  });

  it('painel de avatar: Enviar foto cai no seletor de arquivo de sempre (#1166)', async () => {
    renderProfile();

    await userEvent.click(
      await screen.findByRole('button', { name: /trocar foto de perfil/i }),
    );
    await userEvent.click(
      await screen.findByRole('button', { name: /enviar foto/i }),
    );
    expect(
      screen.queryByRole('dialog', { name: /trocar foto de perfil/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByLabelText(/escolher nova foto de perfil/i),
    ).toBeInTheDocument();
  });

  it('recusa arquivo inválido mantendo a foto atual', async () => {
    renderProfile();
    await screen.findByDisplayValue('João Pedro');

    const input = screen.getByLabelText(/escolher nova foto de perfil/i);
    const gif = new File(['fake'], 'foto.gif', { type: 'image/gif' });
    // applyAccept desligado: simula arquivo fora do accept do input.
    await userEvent.upload(input, gif, { applyAccept: false });

    expect(
      await screen.findByText(/somente imagens png, jpg e webp/i),
    ).toBeInTheDocument();
    expect(uploadPhotoMock).not.toHaveBeenCalled();
  });

  it('remove a foto e volta ao avatar padrão', async () => {
    getCurrentUserMock.mockResolvedValue({
      ...me,
      profilePictureURL: 'https://cdn.example.com/foto.jpg',
    });
    deletePhotoMock.mockResolvedValue(undefined);
    renderProfile();

    await userEvent.click(
      await screen.findByRole('button', { name: /remover foto/i }),
    );

    expect(deletePhotoMock).toHaveBeenCalled();
    expect(
      await screen.findByText(/voltamos ao avatar padrão/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /remover foto/i }),
    ).not.toBeInTheDocument();
  });

  it('mostra erro de carregamento com opção de tentar de novo', async () => {
    getCurrentUserMock.mockRejectedValueOnce(new Error('offline'));
    renderProfile();

    expect(
      await screen.findByText(/não foi possível carregar seu perfil/i),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: /tentar novamente/i }),
    );
    expect(await screen.findByDisplayValue('João Pedro')).toBeInTheDocument();
  });

  // Regressão da #1069: como aba do perfil (embutida), montar a
  // página rolava ao topo e a troca de aba perdia a posição de
  // quem estava no perfil. Solta, o abrir no topo da #841 fica.
  it('embutida como aba do perfil, montar não rola ao topo (#1069)', async () => {
    const scrollSpy = vi
      .spyOn(window, 'scrollTo')
      .mockImplementation(() => undefined);
    renderProfile(true);

    expect(await screen.findByDisplayValue('João Pedro')).toBeInTheDocument();
    expect(scrollSpy).not.toHaveBeenCalledWith(0, 0);
    scrollSpy.mockRestore();
  });

  it('solta, montar continua rolando ao topo (#1069)', async () => {
    const scrollSpy = vi
      .spyOn(window, 'scrollTo')
      .mockImplementation(() => undefined);
    renderProfile();

    expect(await screen.findByDisplayValue('João Pedro')).toBeInTheDocument();
    expect(scrollSpy).toHaveBeenCalledWith(0, 0);
    scrollSpy.mockRestore();
  });
});
