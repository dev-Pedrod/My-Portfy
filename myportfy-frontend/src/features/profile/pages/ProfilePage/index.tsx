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
  getApiErrorMessage,
  getApiFieldErrors,
} from '../../../../shared/api/api-error';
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

type ProfileForm = {
  fullName: string;
  birthDate: string;
  gender: Gender | '';
  username: string;
  email: string;
  biography: string;
};

type ProfileErrors = Partial<Record<keyof ProfileForm, string>>;

function normalizeGender(gender?: string): Gender | '' {
  const value = gender?.toUpperCase();
  return value === 'MALE' || value === 'FEMALE' || value === 'OTHER'
    ? (value as Gender)
    : '';
}

function emailConfirmationStatus(user: User | null): boolean | null {
  if (!user) {
    return null;
  }
  if (typeof user.emailConfirmed === 'boolean') {
    return user.emailConfirmed;
  }
  if (typeof user.isEmailEnabled === 'boolean') {
    return user.isEmailEnabled;
  }
  if (typeof user.emailVerified === 'boolean') {
    return user.emailVerified;
  }
  return null;
}

export const ProfilePage = ({ embedded = false }: { embedded?: boolean }) => {
  const { user: contextUser, setUser } = useAuth();
  const { showToast } = useToast();
  const [account, setAccount] = useState<User | null>(null);
  const [form, setForm] = useState<ProfileForm>({
    fullName: '',
    birthDate: '',
    gender: '',
    username: '',
    email: '',
    biography: '',
  });
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [resent, setResent] = useState(false);
  const [pendingPhoto, setPendingPhoto] = useState<{
    file: File;
    previewUrl: string;
  } | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const applyUser = useCallback((me: User) => {
    setAccount(me);
    setForm({
      fullName: me.fullName ?? '',
      birthDate: me.birthDate ? me.birthDate.slice(0, 10) : '',
      gender: normalizeGender(me.gender),
      username: me.username ?? '',
      email: me.email ?? '',
      biography: me.biography ?? '',
    });
  }, []);

  const currentUserQuery = useCurrentUser();
  const updateMutation = useUpdateCurrentUser();
  const uploadPhotoMutation = useUploadProfilePicture();
  const deletePhotoMutation = useDeleteProfilePicture();
  const photoBusy =
    uploadPhotoMutation.isPending || deletePhotoMutation.isPending;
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
    window.scrollTo(0, 0);
  }, []);

  function onChange(event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const validation: ProfileErrors = {};
    const fullNameError = validateFullName(form.fullName);
    if (fullNameError) validation.fullName = fullNameError;
    const birthDateError = validateBirthDate(form.birthDate);
    if (birthDateError) validation.birthDate = birthDateError;
    setErrors(validation);
    if (Object.keys(validation).length > 0) {
      return;
    }

    try {
      const updated = await updateMutation.mutateAsync({
        fullName: form.fullName.trim(),
        ...(form.birthDate ? { birthDate: form.birthDate } : {}),
        ...(form.gender ? { gender: form.gender } : {}),
        username: form.username.trim(),
        biography: form.biography.trim(),
        ...(confirmed === false ? { email: form.email.trim() } : {}),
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

  const hasRealPhoto = Boolean(
    account?.profilePictureURL &&
    account.profilePictureURL !== LEGACY_DEFAULT_AVATAR_URL,
  );

  function clearPendingPhoto() {
    setPendingPhoto(null);
  }

  function onPhotoSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      showToast('Somente imagens PNG, JPG e WebP são permitidas.', false);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('A imagem deve ter no máximo 5MB.', false);
      return;
    }
    // Preview circular antes de salvar; o recorte quadrado
    // centralizado é feito no back (cropSquare).
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPendingPhoto({ file, previewUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  }

  function applyPhotoUrl(profilePictureURL: string | undefined) {
    const merged: User = {
      ...contextUser,
      ...account,
      username: account?.username ?? contextUser?.username ?? '',
      email: account?.email ?? contextUser?.email ?? '',
      fullName: account?.fullName ?? contextUser?.fullName ?? '',
      profilePictureURL,
    };
    setAccount(merged);
    setUser(merged);
  }

  const handleConfirmPhoto = async () => {
    if (!pendingPhoto) return;
    try {
      const url = await uploadPhotoMutation.mutateAsync(pendingPhoto.file);
      applyPhotoUrl(url);
      clearPendingPhoto();
      showToast('Foto de perfil atualizada!', true);
    } catch (error) {
      showToast(
        getApiErrorMessage(
          error,
          'Não foi possível trocar a foto. Tente novamente.',
        ),
        false,
      );
    }
  };

  const handleRemovePhoto = async () => {
    try {
      await deletePhotoMutation.mutateAsync();
      applyPhotoUrl(undefined);
      clearPendingPhoto();
      showToast('Foto removida. Voltamos ao avatar padrão.', true);
    } catch (error) {
      showToast(
        getApiErrorMessage(
          error,
          'Não foi possível remover a foto. Tente novamente.',
        ),
        false,
      );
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
            <Styled.ProfileHead>
              <Styled.AvatarWrap>
                <Styled.Avatar
                  src={
                    pendingPhoto?.previewUrl ??
                    resolveAvatarUrl(account ?? contextUser)
                  }
                  alt={
                    pendingPhoto
                      ? 'Pré-visualização da nova foto de perfil'
                      : 'Foto de perfil'
                  }
                />
                <Styled.CameraButton
                  type="button"
                  aria-label="Trocar foto de perfil"
                  title="Trocar foto de perfil"
                  disabled={photoBusy}
                  onClick={() => photoInputRef.current?.click()}
                >
                  <FaCamera aria-hidden />
                </Styled.CameraButton>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  aria-label="Escolher nova foto de perfil"
                  hidden
                  onChange={onPhotoSelected}
                />
              </Styled.AvatarWrap>
              <div>
                <Styled.ProfileName>{account?.fullName}</Styled.ProfileName>
                <Styled.ProfileUsername>
                  @{account?.username}
                </Styled.ProfileUsername>
                {pendingPhoto ? (
                  <Styled.PhotoActions>
                    <Styled.PhotoActionButton
                      type="button"
                      disabled={photoBusy}
                      aria-busy={uploadPhotoMutation.isPending || undefined}
                      onClick={() => void handleConfirmPhoto()}
                    >
                      {uploadPhotoMutation.isPending
                        ? 'Enviando...'
                        : 'Usar esta foto'}
                    </Styled.PhotoActionButton>
                    <Styled.PhotoActionButton
                      type="button"
                      disabled={photoBusy}
                      onClick={clearPendingPhoto}
                    >
                      Cancelar
                    </Styled.PhotoActionButton>
                  </Styled.PhotoActions>
                ) : hasRealPhoto ? (
                  <Styled.PhotoActions>
                    <Styled.PhotoActionButton
                      type="button"
                      $danger
                      disabled={photoBusy}
                      aria-busy={deletePhotoMutation.isPending || undefined}
                      onClick={() => void handleRemovePhoto()}
                    >
                      {deletePhotoMutation.isPending
                        ? 'Removendo...'
                        : 'Remover foto'}
                    </Styled.PhotoActionButton>
                  </Styled.PhotoActions>
                ) : null}
              </div>
            </Styled.ProfileHead>

            <Styled.Form onSubmit={handleSubmit} noValidate>
              <Styled.FormLabel htmlFor="username">
                Nome de usuário*
              </Styled.FormLabel>
              <Styled.DivInput>
                <Styled.FormInput
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  value={form.username}
                  onChange={onChange}
                />
              </Styled.DivInput>
              <Styled.ErrorMessage>{errors.username}</Styled.ErrorMessage>

              <Styled.FormLabel htmlFor="email">E-mail*</Styled.FormLabel>
              <Styled.DivInput>
                <Styled.FormInput
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  disabled={confirmed === true}
                  onChange={onChange}
                />
              </Styled.DivInput>
              <Styled.ErrorMessage>{errors.email}</Styled.ErrorMessage>

              <Styled.FormLabel htmlFor="biography">Biografia</Styled.FormLabel>
              <Styled.DivInput>
                <Styled.FormInput
                  id="biography"
                  name="biography"
                  type="text"
                  maxLength={160}
                  value={form.biography}
                  onChange={onChange}
                />
              </Styled.DivInput>
              <Styled.ErrorMessage>{errors.biography}</Styled.ErrorMessage>

              <Styled.FormLabel htmlFor="fullName">
                Nome completo*
              </Styled.FormLabel>
              <Styled.DivInput $hasError={Boolean(errors.fullName)}>
                <Styled.FormInput
                  id="fullName"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  minLength={2}
                  maxLength={55}
                  value={form.fullName}
                  aria-invalid={Boolean(errors.fullName) || undefined}
                  aria-describedby={
                    errors.fullName ? 'fullName-error' : undefined
                  }
                  onChange={onChange}
                />
              </Styled.DivInput>
              <Styled.ErrorMessage
                id="fullName-error"
                role={errors.fullName ? 'alert' : undefined}
              >
                {errors.fullName}
              </Styled.ErrorMessage>

              <Styled.FormLabel htmlFor="birthDate">
                Data de nascimento
              </Styled.FormLabel>
              <Styled.DivInput $hasError={Boolean(errors.birthDate)}>
                <Styled.FormInput
                  id="birthDate"
                  name="birthDate"
                  type="date"
                  autoComplete="bday"
                  max={todayISODate()}
                  value={form.birthDate}
                  aria-invalid={Boolean(errors.birthDate) || undefined}
                  aria-describedby={
                    errors.birthDate ? 'birthDate-error' : undefined
                  }
                  onChange={onChange}
                />
              </Styled.DivInput>
              <Styled.ErrorMessage
                id="birthDate-error"
                role={errors.birthDate ? 'alert' : undefined}
              >
                {errors.birthDate}
              </Styled.ErrorMessage>

              <Styled.FormLabel htmlFor="gender">Gênero</Styled.FormLabel>
              <Styled.DivInput>
                <Styled.FormSelect
                  id="gender"
                  name="gender"
                  value={form.gender}
                  onChange={onChange}
                >
                  <option value="">Prefiro não informar</option>
                  <option value="MALE">Masculino</option>
                  <option value="FEMALE">Feminino</option>
                  <option value="OTHER">Outro</option>
                </Styled.FormSelect>
              </Styled.DivInput>
              <Styled.ErrorMessage>{errors.gender}</Styled.ErrorMessage>

              <Styled.PrimaryButton
                type="submit"
                disabled={saving}
                aria-busy={saving || undefined}
              >
                {saving ? 'Salvando...' : 'Salvar alterações'}
              </Styled.PrimaryButton>
            </Styled.Form>
          </Styled.Card>

          <Styled.Card>
            <Styled.CardTitle>Confirmação de e-mail</Styled.CardTitle>
            {confirmed === true ? (
              <>
                <Styled.CardText>
                  Seu e-mail <strong>{account?.email}</strong> está confirmado.
                </Styled.CardText>
                <Styled.StatusBadge $confirmed>
                  E-mail confirmado
                </Styled.StatusBadge>
              </>
            ) : (
              <>
                <Styled.CardText>
                  {confirmed === false
                    ? `Seu e-mail ${account?.email ?? ''} ainda não foi confirmado. Confirme para publicar na comunidade e usar todos os recursos.`
                    : 'Se você ainda não confirmou seu e-mail, reenvie a confirmação para publicar na comunidade e usar todos os recursos.'}
                </Styled.CardText>
                {confirmed === false && (
                  <p>
                    <Styled.StatusBadge $confirmed={false}>
                      E-mail não confirmado
                    </Styled.StatusBadge>
                  </p>
                )}
                {resent && (
                  <Styled.SuccessMessage role="status">
                    Enviamos um novo e-mail de confirmação para {account?.email}
                    . Confira sua caixa de entrada.
                  </Styled.SuccessMessage>
                )}
                <Styled.SecondaryButton
                  type="button"
                  onClick={() => void handleResend()}
                  disabled={resending}
                  aria-busy={resending || undefined}
                >
                  {resending
                    ? 'Reenviando...'
                    : 'Reenviar e-mail de confirmação'}
                </Styled.SecondaryButton>
              </>
            )}
          </Styled.Card>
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
