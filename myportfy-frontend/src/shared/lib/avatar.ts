import femaleAvatar from '../../assets/images/female_avatar.svg';
import femaleAvatarDark from '../../assets/images/female_avatar-dark.svg';
import maleAvatar from '../../assets/images/PeopleAvatar.svg';
import maleAvatarDark from '../../assets/images/PeopleAvatar-dark.svg';
import neutralAvatar from '../../assets/images/neutral_avatar.svg';
import neutralAvatarDark from '../../assets/images/neutral_avatar-dark.svg';
import { cloudinaryVariant } from './image-variants';

/**
 * Foto padrão legada gravada pelo back-end antigo para todo usuário
 * (avatar masculino). Ela não é uma foto real: deve ser ignorada para
 * o avatar padrão refletir o gênero informado (ou o neutro).
 */
export const LEGACY_DEFAULT_AVATAR_URL =
  'https://my-portfy.s3.amazonaws.com/People.svg';

export type AvatarUser = {
  profilePictureURL?: string | null;
  gender?: string | null;
};

function isLegacyDefaultAvatar(url: string): boolean {
  // Compara pelo nome do arquivo para cobrir variações de host/região
  // do S3 da mesma foto padrão (ex.: .../People.svg?v=1).
  const path = url.split(/[?#]/)[0];
  return /(^|\/)People\.svg$/i.test(path);
}

/**
 * Avatar padrão de um gênero. No modo escuro (#873), a variante
 * `*-dark.svg` tem a mesma geometria e só o verde remapeado
 * (#A0F3D0 → #5A9E85) — mesmo desenho das ilustrações temáticas.
 */
function defaultAvatar(gender: string | null | undefined, dark: boolean) {
  switch (gender?.trim().toUpperCase()) {
    case 'FEMALE':
      return dark ? femaleAvatarDark : femaleAvatar;
    case 'MALE':
      return dark ? maleAvatarDark : maleAvatar;
    default:
      return dark ? neutralAvatarDark : neutralAvatar;
  }
}

/**
 * Resolve a imagem de avatar de um usuário:
 * 1. foto real (profilePictureURL) sempre vence — a mesma nos dois
 *    temas;
 * 2. a URL padrão legada (People.svg masculino) é ignorada;
 * 3. sem foto, usa o avatar padrão conforme o gênero — FEMALE/Female
 *    → feminino, MALE/Male → masculino, outro/ausente → neutro — na
 *    variante do tema (`dark` troca só o avatar padrão, nunca a foto).
 */
export function resolveAvatarUrl(
  user?: AvatarUser | null,
  dark = false,
): string {
  const photo = user?.profilePictureURL?.trim();
  if (photo && !isLegacyDefaultAvatar(photo)) {
    // Avatar é exibição pequena: pede a derivada de 256px da foto
    // guardada em resolução real (#523). URL de outro provedor volta
    // como está (a variante só reescreve Cloudinary).
    return cloudinaryVariant(photo, 256);
  }

  return defaultAvatar(user?.gender, dark);
}
