import {
  useCallback,
  useContext,
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";

import { useAuth } from "../../features/auth/hooks/useAuth";
import { useToast } from "../../shared/ui/toast";
import { resendConfirmationEmail } from "../../features/auth/api/auth";
import { getCurrentUser, updateCurrentUser } from "../../features/profile/api/user";
import { Gender, type User } from "../../shared/types/user";
import { getApiErrorMessage, getApiFieldErrors } from "../../shared/api/api-error";
import { resolveAvatarUrl } from "../../shared/lib/avatar";
import {
  todayISODate,
  validateBirthDate,
  validateFullName,
} from "../../shared/lib/validation";
import { AccountShell } from "../account/AccountShell";
import * as Styled from "../account/styles";

type ProfileForm = {
  fullName: string;
  birthDate: string;
  gender: Gender | "";
};

type ProfileErrors = Partial<Record<keyof ProfileForm, string>>;

function normalizeGender(gender?: string): Gender | "" {
  const value = gender?.toUpperCase();
  return value === "MALE" || value === "FEMALE" || value === "OTHER"
    ? (value as Gender)
    : "";
}

function emailConfirmationStatus(user: User | null): boolean | null {
  if (!user) {
    return null;
  }
  if (typeof user.emailConfirmed === "boolean") {
    return user.emailConfirmed;
  }
  if (typeof user.isEmailEnabled === "boolean") {
    return user.isEmailEnabled;
  }
  if (typeof user.emailVerified === "boolean") {
    return user.emailVerified;
  }
  return null;
}

export const ProfilePage = () => {
  const { user: contextUser, setUser } = useAuth();
  const { showToast } = useToast();
  const [account, setAccount] = useState<User | null>(null);
  const [form, setForm] = useState<ProfileForm>({
    fullName: "",
    birthDate: "",
    gender: "",
  });
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);

  const applyUser = useCallback((me: User) => {
    setAccount(me);
    setForm({
      fullName: me.fullName ?? "",
      birthDate: me.birthDate ? me.birthDate.slice(0, 10) : "",
      gender: normalizeGender(me.gender),
    });
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      applyUser(await getCurrentUser());
    } catch (error) {
      setLoadError(
        getApiErrorMessage(
          error,
          "Não foi possível carregar seu perfil. Tente novamente.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [applyUser]);

  useEffect(() => {
    document.title = "Perfil | MyPortfy";
    window.scrollTo(0, 0);
    void load();
  }, [load]);

  function onChange(
    event: ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) {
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

    setSaving(true);
    try {
      const updated = await updateCurrentUser({
        fullName: form.fullName.trim(),
        ...(form.birthDate ? { birthDate: form.birthDate } : {}),
        ...(form.gender ? { gender: form.gender } : {}),
      });
      const merged: User = {
        ...contextUser,
        ...account,
        ...updated,
        username: updated?.username ?? account?.username ?? contextUser?.username ?? "",
        email: updated?.email ?? account?.email ?? contextUser?.email ?? "",
        fullName: updated?.fullName ?? form.fullName.trim(),
      };
      applyUser(merged);
      setUser(merged);
      showToast("Perfil atualizado com sucesso!", true);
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
            "Não foi possível salvar seu perfil. Tente novamente.",
          ),
          false,
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    setResent(false);
    try {
      await resendConfirmationEmail();
      setResent(true);
      showToast("E-mail de confirmação reenviado!", true);
    } catch (error) {
      showToast(
        getApiErrorMessage(
          error,
          "Não foi possível reenviar o e-mail de confirmação. Tente novamente.",
        ),
        false,
      );
    } finally {
      setResending(false);
    }
  };

  const confirmed = emailConfirmationStatus(account);

  return (
    <AccountShell
      title="Perfil"
      subtitle="Veja e atualize os dados da sua conta."
    >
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
              <Styled.Avatar
                src={resolveAvatarUrl(account ?? contextUser)}
                alt="Foto de perfil"
              />
              <div>
                <Styled.ProfileName>{account?.fullName}</Styled.ProfileName>
                <Styled.ProfileUsername>
                  @{account?.username}
                </Styled.ProfileUsername>
              </div>
            </Styled.ProfileHead>

            <Styled.ReadOnlyGrid>
              <Styled.ReadOnlyItem>
                <dt>Nome de usuário</dt>
                <dd>{account?.username}</dd>
              </Styled.ReadOnlyItem>
              <Styled.ReadOnlyItem>
                <dt>E-mail</dt>
                <dd>{account?.email}</dd>
              </Styled.ReadOnlyItem>
            </Styled.ReadOnlyGrid>
            <Styled.FieldHint>
              Nome de usuário e e-mail não podem ser alterados por aqui.
            </Styled.FieldHint>

            <Styled.Form onSubmit={handleSubmit} noValidate>
              <Styled.FormLabel htmlFor="fullName">Nome completo*</Styled.FormLabel>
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
                  aria-describedby={errors.fullName ? "fullName-error" : undefined}
                  onChange={onChange}
                />
              </Styled.DivInput>
              <Styled.ErrorMessage id="fullName-error" role={errors.fullName ? "alert" : undefined}>
                {errors.fullName}
              </Styled.ErrorMessage>

              <Styled.FormLabel htmlFor="birthDate">Data de nascimento</Styled.FormLabel>
              <Styled.DivInput $hasError={Boolean(errors.birthDate)}>
                <Styled.FormInput
                  id="birthDate"
                  name="birthDate"
                  type="date"
                  autoComplete="bday"
                  max={todayISODate()}
                  value={form.birthDate}
                  aria-invalid={Boolean(errors.birthDate) || undefined}
                  aria-describedby={errors.birthDate ? "birthDate-error" : undefined}
                  onChange={onChange}
                />
              </Styled.DivInput>
              <Styled.ErrorMessage id="birthDate-error" role={errors.birthDate ? "alert" : undefined}>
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
                {saving ? "Salvando..." : "Salvar alterações"}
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
                <Styled.StatusBadge $confirmed>E-mail confirmado</Styled.StatusBadge>
              </>
            ) : (
              <>
                <Styled.CardText>
                  {confirmed === false
                    ? `Seu e-mail ${account?.email ?? ""} ainda não foi confirmado. Confirme para publicar na comunidade e usar todos os recursos.`
                    : "Se você ainda não confirmou seu e-mail, reenvie a confirmação para publicar na comunidade e usar todos os recursos."}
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
                    Enviamos um novo e-mail de confirmação para {account?.email}.
                    Confira sua caixa de entrada.
                  </Styled.SuccessMessage>
                )}
                <Styled.SecondaryButton
                  type="button"
                  onClick={() => void handleResend()}
                  disabled={resending}
                  aria-busy={resending || undefined}
                >
                  {resending ? "Reenviando..." : "Reenviar e-mail de confirmação"}
                </Styled.SecondaryButton>
              </>
            )}
          </Styled.Card>
        </>
      )}
    </AccountShell>
  );
};
