import {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';

import { useAuth, useResendConfirmationEmail } from '../../../auth';
import { useToast } from '../../../../shared/ui/toast';
import { FaCamera } from 'react-icons/fa';

import {
  useCurrentUser,
  useDeleteProfilePicture,
  useUpdateCurrentUser,
  useUploadProfilePicture,
} from '../../hooks/useProfile';
import { Gender, type User } from '../../../../shared/types/user';
import {
  getApiErrorCode,
  getApiErrorMessage,
  getApiFieldErrors,
  getApiStatus,
} from '../../../../shared/api/api-error';
import { getCurrentUser } from '../../api/user';
import {
  LEGACY_DEFAULT_AVATAR_URL,
  resolveAvatarUrl,
} from '../../../../shared/lib/avatar';
import {
  todayISODate,
  validateBirthDate,
  validateFullName,
} from '../../../../shared/lib/validation';
import { AccountShell } from '../../components/account/AccountShell';
import * as Styled from '../../components/account/styles';

import {
  emailConfirmationStatus,
  isOtherGender,
  nextBiographyValue,
  normalizeGender,
  validateGenderDescription,
  type ProfileErrors,
  type ProfileForm,
} from './profile-form';
import { EmailConfirmationCard } from './EmailConfirmationCard';
import { ProfileFormFields } from './ProfileFormFields';
import { ProfilePhotoSection } from './ProfilePhotoSection';
import { AttachEditor } from '../../../../shared/ui/AttachEditor';
import { useProfilePhoto } from './useProfilePhoto';

export const ProfilePage = ({ embedded = false }: { embedded?: boolean }) => {
  const { user: contextUser, setUser } = useAuth();
  const { showToast } = useToast();
  const [account, setAccount] = useState<User | null>(null);
  const [form, setForm] = useState<ProfileForm>({
    fullName: '',
    birthDate: '',
    gender: '',
    genderDescription: '',
    username: '',
    email: '',
    biography: '',
  });
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [resent, setResent] = useState(false);
  // Locking otimista (#665): conflito ao salvar mantém o que foi
  // digitado, recarrega só a versão e avisa inline.
  const [editConflict, setEditConflict] = useState(false);
  const applyUser = useCallback((me: User) => {
    setAccount(me);
    setForm({
      fullName: me.fullName ?? '',
      birthDate: me.birthDate ? me.birthDate.slice(0, 10) : '',
      gender: normalizeGender(me.gender),
      genderDescription: me.genderDescription ?? '',
      username: me.username ?? '',
      email: me.email ?? '',
      biography: me.biography ?? '',
    });
  }, []);

  const currentUserQuery = useCurrentUser();
  const updateMutation = useUpdateCurrentUser();
  const resendMutation = useResendConfirmationEmail();
  const loading = currentUserQuery.isPending;
  const saving = updateMutation.isPending;
  const resending = resendMutation.isPending;
  const loadError = currentUserQuery.isError
    ? getApiErrorMessage(
        currentUserQuery.error,
        'Não foi possível carregar seu perfil. Tente novamente.',
      )
    : null;
  const load = () => currentUserQuery.refetch();

  useEffect(() => {
    if (currentUserQuery.data) {
      applyUser(currentUserQuery.data);
    }
  }, [currentUserQuery.data, applyUser]);

  useEffect(() => {
    document.title = 'Perfil | MyPortfy';
    // Embutida, esta página é uma aba do perfil: montar a aba não é
    // troca de página e a rolagem de quem trocou se preserva (#1069).
    // Solta (página própria), abrir no topo é o comportamento da #841.
    if (!embedded) {
      window.scrollTo(0, 0);
    }
  }, [embedded]);

  function onChange(
    event: ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) {
    const { name, value } = event.target;
    setForm((current) => ({
      ...current,
      // A bio segura o último valor válido ao bater nos tetos de
      // caracteres/quebras (#1045); os demais campos entram crus.
      [name]:
        name === 'biography'
          ? nextBiographyValue(current.biography, value)
          : value,
    }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const validation: ProfileErrors = {};
    // Nome INALTERADO não é revalidado (#983): conta legada do
    // login social pode ter nome gravado fora da régua atual, e
    // sem mexer nele o resto do perfil tem que salvar — o back
    // aplica a mesma regra no PUT /users/me. Nome alterado segue
    // a régua normalmente, como o username na #959.
    const fullNameError =
      form.fullName.trim() !== (account?.fullName ?? '')
        ? validateFullName(form.fullName)
        : null;
    if (fullNameError) validation.fullName = fullNameError;
    const birthDateError = validateBirthDate(form.birthDate);
    if (birthDateError) validation.birthDate = birthDateError;
    const genderDescriptionError = validateGenderDescription(form);
    if (genderDescriptionError) {
      validation.genderDescription = genderDescriptionError;
    }
    setErrors(validation);
    if (Object.keys(validation).length > 0) {
      return;
    }

    setEditConflict(false);
    try {
      const updated = await updateMutation.mutateAsync({
        fullName: form.fullName.trim(),
        ...(form.birthDate ? { birthDate: form.birthDate } : {}),
        ...(form.gender ? { gender: form.gender } : {}),
        // O texto livre só acompanha o gênero "Outro" (#589):
        // fora dele o campo nem aparece e o back limpa o gravado
        // ao trocar o gênero. Vazio com "Outro" também vai, para
        // apagar o texto que estava gravado.
        ...(isOtherGender(form.gender)
          ? { genderDescription: form.genderDescription.trim() }
          : {}),
        username: form.username.trim(),
        biography: form.biography.trim(),
        // O e-mail não vai mais no PUT (#1057): a troca é o fluxo
        // próprio das Configurações, com senha atual e links.
        ...(account?.version !== undefined ? { version: account.version } : {}),
      });
      const merged: User = {
        ...contextUser,
        ...account,
        ...updated,
        username:
          updated?.username ?? account?.username ?? contextUser?.username ?? '',
        email: updated?.email ?? account?.email ?? contextUser?.email ?? '',
        fullName: updated?.fullName ?? form.fullName.trim(),
      };
      applyUser(merged);
      setUser(merged);
      showToast('Perfil atualizado com sucesso!', true);
    } catch (error) {
      if (
        getApiStatus(error) === 409 &&
        getApiErrorCode(error) === 'EDIT_CONFLICT'
      ) {
        // O perfil mudou em outro lugar (#665): mantém o que foi
        // digitado, recarrega só a versão atual e avisa inline —
        // salvar de novo grava por cima.
        try {
          const fresh = await getCurrentUser();
          setAccount((current) =>
            current ? { ...current, version: fresh.version } : fresh,
          );
        } catch {
          // Sem o "me" fresco, a versão antiga fica e o aviso vale.
        }
        setEditConflict(true);
        return;
      }
      const fieldErrors: ProfileErrors = {};
      getApiFieldErrors(error).forEach((item) => {
        if (item.fieldName in form) {
          fieldErrors[item.fieldName as keyof ProfileForm] = item.message;
        }
      });
      setErrors(fieldErrors);
      if (Object.keys(fieldErrors).length === 0) {
        showToast(
          getApiErrorMessage(
            error,
            'Não foi possível salvar seu perfil. Tente novamente.',
          ),
          false,
        );
      }
    }
  };

  const handleResend = async () => {
    setResent(false);
    try {
      await resendMutation.mutateAsync();
      setResent(true);
      showToast('E-mail de confirmação reenviado!', true);
    } catch (error) {
      showToast(
        getApiErrorMessage(
          error,
          'Não foi possível reenviar o e-mail de confirmação. Tente novamente.',
        ),
        false,
      );
    } finally {
    }
  };

  const {
    pendingPhoto,
    photoEditor,
    donePhotoEditor,
    closePhotoEditor,
    photoInputRef,
    photoBusy,
    hasRealPhoto,
    uploadPending,
    deletePending,
    onPhotoSelected,
    clearPendingPhoto,
    handleConfirmPhoto,
    handleRemovePhoto,
  } = useProfilePhoto({
    account,
    contextUser,
    setAccount,
    setUser,
    showToast,
  });

  const confirmed = emailConfirmationStatus(account);

  const content = (
    <>
      {loading ? (
        <Styled.SkeletonCard role="status" aria-label="Carregando perfil">
          <Styled.SkeletonBar $width="40%" $height="2.4rem" />
          <Styled.SkeletonBar $width="65%" />
          <Styled.SkeletonBar />
          <Styled.SkeletonBar $width="85%" />
          <Styled.SkeletonBar $width="30%" $height="4.4rem" />
        </Styled.SkeletonCard>
      ) : loadError ? (
        <Styled.Card>
          <Styled.CardTitle>Não foi possível carregar</Styled.CardTitle>
          <Styled.FormError role="alert">{loadError}</Styled.FormError>
          <Styled.SecondaryButton type="button" onClick={() => void load()}>
            Tentar novamente
          </Styled.SecondaryButton>
        </Styled.Card>
      ) : (
        <>
          <Styled.Card>
            <ProfilePhotoSection
              account={account}
              fallbackUser={contextUser}
              pendingPhoto={pendingPhoto}
              hasRealPhoto={hasRealPhoto}
              photoBusy={photoBusy}
              uploadPending={uploadPending}
              deletePending={deletePending}
              inputRef={photoInputRef}
              onPhotoSelected={onPhotoSelected}
              onConfirmPhoto={() => void handleConfirmPhoto()}
              onCancelPhoto={clearPendingPhoto}
              onRemovePhoto={() => void handleRemovePhoto()}
            />
            {photoEditor && (
              <AttachEditor
                photos={[
                  {
                    key: 'foto',
                    url: photoEditor.url,
                    isGif: false,
                    isPng: photoEditor.file.type === 'image/png',
                  },
                ]}
                initialIndex={0}
                onDone={donePhotoEditor}
                onClose={closePhotoEditor}
              />
            )}

            {editConflict && (
              <Styled.FormError role="alert">
                Seu perfil foi alterado em outro lugar. O que você digitou está
                mantido aqui: salvar de novo grava os seus dados por cima da
                versão atual.
              </Styled.FormError>
            )}

            <ProfileFormFields
              form={form}
              errors={errors}
              saving={saving}
              onChange={onChange}
              onSubmit={handleSubmit}
            />
          </Styled.Card>

          <EmailConfirmationCard
            email={account?.email}
            confirmed={confirmed}
            resent={resent}
            resending={resending}
            onResend={() => void handleResend()}
          />
        </>
      )}
    </>
  );
  if (embedded) return content;
  return (
    <AccountShell
      title="Perfil"
      subtitle="Veja e atualize os dados da sua conta."
    >
      {content}
    </AccountShell>
  );
};
