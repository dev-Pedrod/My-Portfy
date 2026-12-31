import { cloudinaryVariant } from './image-variants';
import {
  avatarSelectionSrc,
  defaultAvatarSrc,
  parseAvatarChoice,
} from './personas';

/**
 * Foto padrão legada gravada pelo back-end antigo para todo usuário
 * (avatar masculino). Ela não é uma foto real: deve ser ignorada para
 * valer a escolha de avatar da conta (ou o avatar padrão).
 */
export const LEGACY_DEFAULT_AVATAR_URL =
  'https://my-portfy.s3.amazonaws.com/People.svg';

export type AvatarUser = {
  profilePictureURL?: string | null;
  gender?: string | null;
  /** Escolha de avatar salva na conta (#1166): documento da biblioteca ou do montador. */
  avatarChoice?: string | null;
};

function isLegacyDefaultAvatar(url: string): boolean {
  // Compara pelo nome do arquivo para cobrir variações de host/região
  // do S3 da mesma foto padrão (ex.: .../People.svg?v=1).
  const path = url.split(/[?#]/)[0];
  return /(^|\/)People\.svg$/i.test(path);
}

/**
 * Resolve a imagem de avatar de um usuário, na ordem da #1166:
 * 1. foto real (profilePictureURL) sempre vence, a mesma nos dois
 *    temas; a URL padrão legada (People.svg) é ignorada, não é foto;
 * 2. sem foto, o avatar escolhido na biblioteca ou no montador,
 *    quando a conta tem uma escolha salva;
 * 3. sem escolha, o avatar padrão (a bolinha), na variante do tema:
 *    `dark` troca só o padrão, nunca a foto nem a escolha.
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

  const choice = parseAvatarChoice(user?.avatarChoice);
  if (choice !== null) {
    return avatarSelectionSrc(choice, dark);
  }

  return defaultAvatarSrc(dark);
}
