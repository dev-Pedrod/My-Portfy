import type { IconType } from 'react-icons';
import {
  FaBehance,
  FaBitbucket,
  FaCodepen,
  FaDev,
  FaDiscord,
  FaDribbble,
  FaEnvelope,
  FaFacebook,
  FaFigma,
  FaGithub,
  FaGitlab,
  FaGlobe,
  FaInstagram,
  FaLink,
  FaLinkedin,
  FaMastodon,
  FaMedium,
  FaPhone,
  FaPinterest,
  FaReddit,
  FaRss,
  FaSlack,
  FaSnapchat,
  FaSoundcloud,
  FaSpotify,
  FaStackOverflow,
  FaTelegram,
  FaTiktok,
  FaTwitch,
  FaTwitter,
  FaWhatsapp,
  FaYoutube,
} from 'react-icons/fa';
import {
  FaBluesky,
  FaHashnode,
  FaKaggle,
  FaThreads,
  FaXTwitter,
} from 'react-icons/fa6';
import { SiCodesandbox } from 'react-icons/si';

export type SocialNetwork = {
  id: string;
  label: string;
  Icon: IconType;
  placeholder: string;
};

/** Catálogo de redes do seletor de ícone dos links sociais. */
export const SOCIAL_NETWORKS: SocialNetwork[] = [
  {
    id: 'github',
    label: 'GitHub',
    Icon: FaGithub,
    placeholder: 'https://github.com/usuario',
  },
  {
    id: 'gitlab',
    label: 'GitLab',
    Icon: FaGitlab,
    placeholder: 'https://gitlab.com/usuario',
  },
  {
    id: 'bitbucket',
    label: 'Bitbucket',
    Icon: FaBitbucket,
    placeholder: 'https://bitbucket.org/usuario',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    Icon: FaLinkedin,
    placeholder: 'https://linkedin.com/in/usuario',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    Icon: FaInstagram,
    placeholder: 'https://instagram.com/usuario',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    Icon: FaFacebook,
    placeholder: 'https://facebook.com/usuario',
  },
  {
    id: 'x',
    label: 'X',
    Icon: FaXTwitter,
    placeholder: 'https://x.com/usuario',
  },
  {
    id: 'twitter',
    label: 'Twitter',
    Icon: FaTwitter,
    placeholder: 'https://twitter.com/usuario',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    Icon: FaYoutube,
    placeholder: 'https://youtube.com/@canal',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    Icon: FaTiktok,
    placeholder: 'https://tiktok.com/@usuario',
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    Icon: FaWhatsapp,
    placeholder: '5511999999999',
  },
  {
    id: 'telegram',
    label: 'Telegram',
    Icon: FaTelegram,
    placeholder: 'https://t.me/usuario',
  },
  {
    id: 'discord',
    label: 'Discord',
    Icon: FaDiscord,
    placeholder: 'https://discord.com/users/...',
  },
  {
    id: 'slack',
    label: 'Slack',
    Icon: FaSlack,
    placeholder: 'https://workspace.slack.com',
  },
  {
    id: 'twitch',
    label: 'Twitch',
    Icon: FaTwitch,
    placeholder: 'https://twitch.tv/usuario',
  },
  {
    id: 'spotify',
    label: 'Spotify',
    Icon: FaSpotify,
    placeholder: 'https://open.spotify.com/artist/...',
  },
  {
    id: 'soundcloud',
    label: 'SoundCloud',
    Icon: FaSoundcloud,
    placeholder: 'https://soundcloud.com/usuario',
  },
  {
    id: 'medium',
    label: 'Medium',
    Icon: FaMedium,
    placeholder: 'https://medium.com/@usuario',
  },
  {
    id: 'devto',
    label: 'Dev.to',
    Icon: FaDev,
    placeholder: 'https://dev.to/usuario',
  },
  {
    id: 'hashnode',
    label: 'Hashnode',
    Icon: FaHashnode,
    placeholder: 'https://hashnode.com/@usuario',
  },
  {
    id: 'stackoverflow',
    label: 'Stack Overflow',
    Icon: FaStackOverflow,
    placeholder: 'https://stackoverflow.com/users/...',
  },
  {
    id: 'codepen',
    label: 'CodePen',
    Icon: FaCodepen,
    placeholder: 'https://codepen.io/usuario',
  },
  {
    id: 'codesandbox',
    label: 'CodeSandbox',
    Icon: SiCodesandbox,
    placeholder: 'https://codesandbox.io/u/usuario',
  },
  {
    id: 'kaggle',
    label: 'Kaggle',
    Icon: FaKaggle,
    placeholder: 'https://kaggle.com/usuario',
  },
  {
    id: 'behance',
    label: 'Behance',
    Icon: FaBehance,
    placeholder: 'https://behance.net/usuario',
  },
  {
    id: 'dribbble',
    label: 'Dribbble',
    Icon: FaDribbble,
    placeholder: 'https://dribbble.com/usuario',
  },
  {
    id: 'figma',
    label: 'Figma',
    Icon: FaFigma,
    placeholder: 'https://figma.com/@usuario',
  },
  {
    id: 'pinterest',
    label: 'Pinterest',
    Icon: FaPinterest,
    placeholder: 'https://pinterest.com/usuario',
  },
  {
    id: 'reddit',
    label: 'Reddit',
    Icon: FaReddit,
    placeholder: 'https://reddit.com/user/usuario',
  },
  {
    id: 'snapchat',
    label: 'Snapchat',
    Icon: FaSnapchat,
    placeholder: 'https://snapchat.com/add/usuario',
  },
  {
    id: 'threads',
    label: 'Threads',
    Icon: FaThreads,
    placeholder: 'https://threads.net/@usuario',
  },
  {
    id: 'mastodon',
    label: 'Mastodon',
    Icon: FaMastodon,
    placeholder: 'https://mastodon.social/@usuario',
  },
  {
    id: 'bluesky',
    label: 'Bluesky',
    Icon: FaBluesky,
    placeholder: 'https://bsky.app/profile/usuario',
  },
  {
    id: 'rss',
    label: 'RSS',
    Icon: FaRss,
    placeholder: 'https://seusite.com/feed.xml',
  },
  {
    id: 'email',
    label: 'E-mail',
    Icon: FaEnvelope,
    placeholder: 'voce@exemplo.com',
  },
  {
    id: 'phone',
    label: 'Telefone',
    Icon: FaPhone,
    placeholder: '+55 11 99999-9999',
  },
  {
    id: 'website',
    label: 'Site pessoal',
    Icon: FaGlobe,
    placeholder: 'https://seusite.com',
  },
  { id: 'link', label: 'Link', Icon: FaLink, placeholder: 'https://...' },
];

export const socialNetwork = (id: string | null | undefined): SocialNetwork =>
  SOCIAL_NETWORKS.find((network) => network.id === id) ??
  SOCIAL_NETWORKS[SOCIAL_NETWORKS.length - 1];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Normaliza o que o dono digitou para o href salvo: e-mail vira
 * mailto:, WhatsApp vira wa.me, telefone vira tel: e domínio sem
 * esquema ganha https://. Inválido retorna null.
 */
export function normalizeSocialUrl(
  icon: string | null | undefined,
  raw: string | null | undefined,
): string | null {
  const value = (raw ?? '').trim();
  if (!value) return null;
  if (icon === 'email') {
    const email = value.replace(/^mailto:/i, '');
    return EMAIL.test(email) ? `mailto:${email}` : null;
  }
  if (icon === 'whatsapp') {
    if (/^https?:\/\//i.test(value)) {
      try {
        const url = new URL(value);
        const host = url.hostname.toLowerCase();
        // Allowlist exata: endsWith aceitaria evilwa.me/evilwhatsapp.com.
        return host === 'wa.me' ||
          host === 'whatsapp.com' ||
          host.endsWith('.whatsapp.com')
          ? value
          : null;
      } catch {
        return null;
      }
    }
    const digits = value.replace(/\D/g, '');
    return digits.length >= 10 ? `https://wa.me/${digits}` : null;
  }
  if (icon === 'phone') {
    const digits = value.replace(/[^\d+]/g, '');
    return digits.replace(/\D/g, '').length >= 8 ? `tel:${digits}` : null;
  }
  if (EMAIL.test(value)) return `mailto:${value}`;
  const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(candidate);
    return url.hostname.includes('.') ? candidate : null;
  } catch {
    return null;
  }
}

export const isValidSocialUrl = (
  icon: string | null | undefined,
  raw: string | null | undefined,
): boolean => normalizeSocialUrl(icon, raw) !== null;
