import {
  useContext,
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { FaEye, FaEyeSlash } from 'react-icons/fa';
import { FiMoon, FiSun } from 'react-icons/fi';

import { useAuth } from '../../../auth';
import { useToast } from '../../../../shared/ui/toast';
import {
  useChangePassword,
  useCurrentUser,
  useUpdateCurrentUser,
} from '../../hooks/useProfile';
import type { User } from '../../../../shared/types/user';
import {
  getApiErrorCode,
  getApiErrorMessage,
} from '../../../../shared/api/api-error';
import { getCurrentUser, deleteAccount } from '../../api/user';
import {
  validatePassword,
  validatePasswordConfirmation,
} from '../../../../shared/lib/validation';
import { BlockMuteSettings } from '../../../social';
import { EmailChangeSection } from '../../components/EmailChange';
import { ConfirmAction } from '../../../../shared/ui/ConfirmAction';
import { useThemeMode } from '../../../../shared/ui/styles/theme-mode';
import { MyReportsSection } from '../../components/MyReports';
import { AccountShell } from '../../components/account/AccountShell';
import { ConnectedAccountsSection } from '../../components/ConnectedAccounts/Section';
import * as Styled from '../../components/account/styles';

type PasswordForm = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

type PasswordErrors = Partial<Record<keyof PasswordForm, string>>;

const emptyForm: PasswordForm = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
};

function formatMemberSince(createdAt?: string): string | null {
  if (!createdAt) {
    return null;
  }
  const date = new Date(createdAt);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString('pt-BR');
}

export const SettingsPage = ({ embedded = false }: { embedded?: boolean }) => {
  const { user: contextUser, logout } = useAuth();
  const { showToast } = useToast();
  const { mode: themeMode, setMode: setThemeMode } = useThemeMode();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [account, setAccount] = useState<User | null>(contextUser);
  const [form, setForm] = useState<PasswordForm>(emptyForm);
  const [errors, setErrors] = useState<PasswordErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [visible, setVisible] = useState<Record<keyof PasswordForm, boolean>>({
    currentPassword: false,
    newPassword: false,
    confirmPassword: false,
  });

  const { data: currentUser } = useCurrentUser();
  const changePasswordMutation = useChangePassword();
  const updateUserMutation = useUpdateCurrentUser();
  const showInteractions = account?.showInteractions !== false;
  // Padrão novo (#853): sem a preferência carregada, vale "Só eu" —
  // é o padrão que o back aplica às contas.
  const viewCountVisibility = account?.viewCountVisibility ?? 'ONLY_AUTHOR';

  async function onSelectViewCountVisibility(next: 'PUBLIC' | 'ONLY_AUTHOR') {
    if (!account?.fullName || next === viewCountVisibility) return;
    // Otimista: a opção responde na hora; erro desfaz.
    setAccount({ ...account, viewCountVisibility: next });
    try {
      const updated = await updateUserMutation.mutateAsync({
        fullName: account.fullName,
        viewCountVisibility: next,
        // Locking otimista (#665): devolve a versão carregada.
        ...(account.version !== undefined ? { version: account.version } : {}),
      });
      setAccount(updated);
      showToast(
        next === 'PUBLIC'
          ? 'Contador de visualizações visível para todos.'
          : 'Contador de visualizações visível só para você.',
        true,
      );
    } catch (error) {
      if (getApiErrorCode(error) === 'EDIT_CONFLICT') {
        try {
          setAccount(await getCurrentUser());
        } catch {
          setAccount({ ...account, viewCountVisibility });
        }
      } else {
        setAccount({ ...account, viewCountVisibility });
      }
      showToast(
        getApiErrorMessage(
          error,
          'Não foi possível salvar a preferência do contador.',
        ),
        false,
      );
    }
  }

  async function onToggleInteractions(event: ChangeEvent<HTMLInputElement>) {
    const next = event.target.checked;
    if (!account?.fullName) return;
    // Otimista: o interruptor responde na hora; erro desfaz.
    setAccount({ ...account, showInteractions: next });
    try {
      const updated = await updateUserMutation.mutateAsync({
        fullName: account.fullName,
        showInteractions: next,
        // Locking otimista (#665): devolve a versão carregada.
        ...(account.version !== undefined ? { version: account.version } : {}),
      });
      setAccount(updated);
      showToast(
        next
          ? 'Interações visíveis no seu perfil.'
          : 'Interações escondidas no seu perfil.',
        true,
      );
    } catch (error) {
      if (getApiErrorCode(error) === 'EDIT_CONFLICT') {
        // A conta mudou em outro lugar: recarrega o "me" (versão e
        // preferência atuais) em vez de só desfazer no escuro.
        try {
          setAccount(await getCurrentUser());
        } catch {
          setAccount({ ...account, showInteractions: !next });
        }
      } else {
        setAccount({ ...account, showInteractions: !next });
      }
      showToast(
        getApiErrorMessage(
          error,
          'Não foi possível salvar a preferência de interações.',
        ),
        false,
      );
    }
  }
  const saving = changePasswordMutation.isPending;

  useEffect(() => {
    document.title = 'Configurações | MyPortfy';
    // Embutida, esta página é uma aba do perfil: montar a aba não é
    // troca de página e a rolagem de quem trocou se preserva (#1069).
    // Solta (página própria), abrir no topo é o comportamento da #841.
    if (!embedded) {
      window.scrollTo(0, 0);
    }
  }, [embedded]);

  useEffect(() => {
    if (currentUser) {
      setAccount(currentUser);
    }
    // Erro ao buscar mantém os dados da sessão; a troca de senha
    // segue disponível e qualquer erro dela aparece no formulário.
  }, [currentUser]);

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setFormError(null);
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const validation: PasswordErrors = {};
    if (!form.currentPassword) {
      validation.currentPassword = 'Informe sua senha atual.';
    }
    const newPasswordError = validatePassword(form.newPassword);
    if (newPasswordError) {
      validation.newPassword = newPasswordError;
    } else if (form.newPassword === form.currentPassword) {
      validation.newPassword = 'A nova senha deve ser diferente da atual.';
    }
    const confirmError = validatePasswordConfirmation(
      form.newPassword,
      form.confirmPassword,
    );
    if (confirmError) {
      validation.confirmPassword = confirmError;
    }
    setErrors(validation);
    if (Object.keys(validation).length > 0) {
      return;
    }

    setFormError(null);
    try {
      await changePasswordMutation.mutateAsync(form);
      setForm(emptyForm);
      showToast('Senha alterada com sucesso!', true);
    } catch (error) {
      setFormError(
        getApiErrorMessage(
          error,
          'Não foi possível trocar a senha. Confira a senha atual e tente novamente.',
        ),
      );
    }
  };

  const memberSince = formatMemberSince(account?.createdAt);

  // Exclusão de conta (#754): a rota DELETE /users/{publicId} já
  // apaga as publicações, desativa e revoga as sessões no back;
  // aqui é confirmar, chamar e encerrar a sessão local (o logout
  // limpa o estado e volta para o login).
  async function onConfirmDeleteAccount() {
    if (!account?.publicId) return;
    setDeleteError(null);
    try {
      await deleteAccount(account.publicId);
      setDeleteOpen(false);
      await logout();
    } catch (error) {
      setDeleteError(
        getApiErrorMessage(error, 'Não foi possível excluir a conta.'),
      );
    }
  }

  const passwordField = (
    name: keyof PasswordForm,
    label: string,
    autoComplete: string,
  ) => (
    <>
      <Styled.FormLabel htmlFor={name}>{label}</Styled.FormLabel>
      <Styled.DivInput $hasError={Boolean(errors[name])}>
        <Styled.FormInput
          id={name}
          name={name}
          type={visible[name] ? 'text' : 'password'}
          autoComplete={autoComplete}
          value={form[name]}
          aria-invalid={Boolean(errors[name]) || undefined}
          aria-describedby={errors[name] ? `${name}-error` : undefined}
          onChange={onChange}
        />
        <Styled.TogglePassword
          type="button"
          onClick={() =>
            setVisible((current) => ({ ...current, [name]: !current[name] }))
          }
          aria-label={
            visible[name]
              ? `Ocultar ${label.toLowerCase()}`
              : `Mostrar ${label.toLowerCase()}`
          }
          aria-pressed={visible[name]}
        >
          {visible[name] ? (
            <FaEyeSlash aria-hidden="true" />
          ) : (
            <FaEye aria-hidden="true" />
          )}
        </Styled.TogglePassword>
      </Styled.DivInput>
      <Styled.ErrorMessage
        id={`${name}-error`}
        role={errors[name] ? 'alert' : undefined}
      >
        {errors[name]}
      </Styled.ErrorMessage>
    </>
  );

  const content = (
    <>
      <Styled.Card>
        <Styled.CardTitle>Conta</Styled.CardTitle>
        <Styled.CardText>
          Dados básicos da sua conta. Para editar nome, nascimento e foto,
          acesse a aba Editar perfil .
        </Styled.CardText>
        <Styled.ReadOnlyGrid>
          <Styled.ReadOnlyItem>
            <dt>Nome completo</dt>
            <dd>{account?.fullName ?? 'Não informado'}</dd>
          </Styled.ReadOnlyItem>
          <Styled.ReadOnlyItem>
            <dt>Nome de usuário</dt>
            <dd>{account?.username ?? 'Não informado'}</dd>
          </Styled.ReadOnlyItem>
          <Styled.ReadOnlyItem>
            <dt>E-mail</dt>
            <dd>{account?.email ?? 'Não informado'}</dd>
          </Styled.ReadOnlyItem>
          {memberSince && (
            <Styled.ReadOnlyItem>
              <dt>Membro desde</dt>
              <dd>{memberSince}</dd>
            </Styled.ReadOnlyItem>
          )}
        </Styled.ReadOnlyGrid>
      </Styled.Card>

      <EmailChangeSection account={account} />

      <Styled.Card>
        <Styled.CardTitle>Perfil público</Styled.CardTitle>
        <Styled.CardText>
          As interações (reagiu, comentou, começou a seguir) aparecem na aba
          Interações do seu perfil público. Desligue para esconder de outras
          pessoas; você continua vendo as suas.
        </Styled.CardText>
        <label>
          <input
            type="checkbox"
            checked={showInteractions}
            disabled={updateUserMutation.isPending || !account?.fullName}
            onChange={(event) => void onToggleInteractions(event)}
          />{' '}
          Mostrar minhas interações no perfil
        </label>
        <Styled.OptionLabel>Contador de visualizações</Styled.OptionLabel>
        <Styled.CardText>
          Quem pode ver quantas pessoas visualizaram suas publicações. É o
          padrão de todas elas; em uma publicação específica, você pode mudar só
          a dela.
        </Styled.CardText>
        <Styled.OptionRow role="group" aria-label="Contador de visualizações">
          <Styled.TextOption
            type="button"
            $active={viewCountVisibility === 'PUBLIC'}
            aria-pressed={viewCountVisibility === 'PUBLIC'}
            disabled={updateUserMutation.isPending || !account?.fullName}
            onClick={() => void onSelectViewCountVisibility('PUBLIC')}
          >
            Todos
          </Styled.TextOption>
          <Styled.TextOption
            type="button"
            $active={viewCountVisibility === 'ONLY_AUTHOR'}
            aria-pressed={viewCountVisibility === 'ONLY_AUTHOR'}
            disabled={updateUserMutation.isPending || !account?.fullName}
            onClick={() => void onSelectViewCountVisibility('ONLY_AUTHOR')}
          >
            Só eu
          </Styled.TextOption>
        </Styled.OptionRow>
      </Styled.Card>

      <Styled.Card>
        <Styled.CardTitle>Aparência</Styled.CardTitle>
        <Styled.CardText>
          O tema do site neste aparelho. “Sistema” acompanha o modo claro ou
          escuro do seu dispositivo.
        </Styled.CardText>
        <Styled.OptionRow role="group" aria-label="Aparência">
          <Styled.IconOption
            type="button"
            $active={themeMode === 'light'}
            aria-label="Claro"
            aria-pressed={themeMode === 'light'}
            onClick={() => setThemeMode('light')}
          >
            <FiSun aria-hidden />
          </Styled.IconOption>
          <Styled.IconOption
            type="button"
            $active={themeMode === 'dark'}
            aria-label="Escuro"
            aria-pressed={themeMode === 'dark'}
            onClick={() => setThemeMode('dark')}
          >
            <FiMoon aria-hidden />
          </Styled.IconOption>
          <Styled.TextOption
            type="button"
            $active={themeMode === 'system'}
            aria-pressed={themeMode === 'system'}
            onClick={() => setThemeMode('system')}
          >
            Sistema
          </Styled.TextOption>
        </Styled.OptionRow>
      </Styled.Card>

      <ConnectedAccountsSection />

      <Styled.Card>
        <Styled.CardTitle>Silenciados e bloqueados</Styled.CardTitle>
        <Styled.CardText>
          Gerencie quem você silenciou ou bloqueou. Desfazer vale na hora;
          desbloquear não restaura quem seguia quem.
        </Styled.CardText>
        <BlockMuteSettings />
      </Styled.Card>

      <MyReportsSection />

      <Styled.Card>
        <Styled.CardTitle>Trocar senha</Styled.CardTitle>
        <Styled.CardText>
          Use de 8 a 32 caracteres, com letras maiúsculas, minúsculas, números e
          caracteres especiais, sem espaços.
        </Styled.CardText>
        <Styled.Form onSubmit={handleSubmit} noValidate>
          {formError && (
            <Styled.FormError role="alert">{formError}</Styled.FormError>
          )}
          {passwordField('currentPassword', 'Senha atual', 'current-password')}
          {passwordField('newPassword', 'Nova senha', 'new-password')}
          {passwordField(
            'confirmPassword',
            'Confirme a nova senha',
            'new-password',
          )}
          <Styled.PrimaryButton
            type="submit"
            disabled={saving}
            aria-busy={saving || undefined}
          >
            {saving ? 'Alterando...' : 'Alterar senha'}
          </Styled.PrimaryButton>
        </Styled.Form>
      </Styled.Card>

      <Styled.Card>
        <Styled.CardTitle>Excluir conta</Styled.CardTitle>
        <Styled.CardText>
          Excluir a conta apaga suas publicações e desativa seu perfil, e
          encerra suas sessões em todos os dispositivos. Você tem 30 dias para
          voltar com o link que enviaremos ao seu e-mail; depois desse prazo, a
          exclusão é definitiva e seu @ e seu e-mail voltam a ficar disponíveis.
        </Styled.CardText>
        <Styled.DangerButton
          type="button"
          disabled={!account?.publicId}
          onClick={() => {
            setDeleteError(null);
            setDeleteOpen(true);
          }}
        >
          Excluir minha conta
        </Styled.DangerButton>
        <ConfirmAction
          isOpen={deleteOpen}
          toggle={() => setDeleteOpen((open) => !open)}
          confirmAction={onConfirmDeleteAccount}
          actionTitle="Excluir minha conta"
          errors={deleteError}
          tone="danger"
          description="Suas publicações serão apagadas e a conta, desativada. Você sai de todos os dispositivos e tem 30 dias para voltar pelo link que enviaremos ao seu e-mail; depois, a exclusão é definitiva."
        />
      </Styled.Card>
    </>
  );
  if (embedded) return content;
  return (
    <AccountShell
      title="Configurações"
      subtitle="Gerencie a segurança e os dados da sua conta."
    >
      {content}
    </AccountShell>
  );
};
