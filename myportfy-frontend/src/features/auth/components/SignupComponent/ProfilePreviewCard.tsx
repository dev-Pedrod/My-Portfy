import type { SignupForm } from './signup-form';
import * as Wizard from './wizard-styles';

function initials(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const first = words[0][0] ?? '';
  const last = words.length > 1 ? (words[words.length - 1][0] ?? '') : '';
  return (first + last).toUpperCase();
}

/**
 * Cartão de perfil ao vivo (#586): iniciais, nome, @ e e-mail
 * acompanham a digitação nas três etapas, com o selo "Novo por aqui".
 */
export const ProfilePreviewCard = ({ data }: { data: SignupForm }) => (
  <Wizard.PreviewCard aria-label="Prévia do seu perfil">
    <Wizard.PreviewAvatar aria-hidden="true">
      {initials(data.fullName)}
    </Wizard.PreviewAvatar>
    <Wizard.PreviewInfo>
      <strong>{data.fullName.trim() || 'Seu nome'}</strong>
      <span>
        @{data.username.trim().toLowerCase() || 'usuario'}
        {data.email.trim() ? ` · ${data.email.trim()}` : ''}
      </span>
    </Wizard.PreviewInfo>
    <Wizard.NewBadge>Novo por aqui</Wizard.NewBadge>
  </Wizard.PreviewCard>
);
