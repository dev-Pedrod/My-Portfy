import { FaGithub, FaGoogle, FaLinkedin, FaUserCircle } from 'react-icons/fa';

import type { ExternalProviderName } from '../api/external';

export const PROVIDER_LABELS: Record<ExternalProviderName, string> = {
  GOOGLE: 'Google',
  GITHUB: 'GitHub',
  LINKEDIN: 'LinkedIn',
  FAKE: 'Provedor de testes',
};

/** Ícone do provedor (react-icons), sem emoji. */
export const ProviderIcon = ({
  provider,
}: {
  provider: ExternalProviderName;
}) => {
  switch (provider) {
    case 'GOOGLE':
      return <FaGoogle aria-hidden="true" />;
    case 'GITHUB':
      return <FaGithub aria-hidden="true" />;
    case 'LINKEDIN':
      return <FaLinkedin aria-hidden="true" />;
    default:
      return <FaUserCircle aria-hidden="true" />;
  }
};
