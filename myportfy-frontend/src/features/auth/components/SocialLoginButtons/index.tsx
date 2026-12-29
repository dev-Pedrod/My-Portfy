import { externalAuthorizeUrl } from '../../api/external';
import { useExternalProviders } from '../../hooks/useExternalAuth';
import { PROVIDER_LABELS, ProviderIcon } from '../ProviderIcon';
import * as Styled from './styles';

/**
 * Botões de login social das telas de entrar e de criar conta
 * (#580): o bloco é o mesmo nas duas — provedor sem credencial
 * configurada não aparece em nenhuma. O fluxo do back é único
 * (cadastro e login no mesmo callback). Desde a #1051 os botões
 * são só o ícone, lado a lado; "Continuar com {provedor}" segue
 * como nome acessível (`aria-label`/`title`).
 */
export const SocialLoginButtons = ({
  dividerText = 'ou continue com',
  dividerPosition = 'before',
}: {
  dividerText?: string;
  dividerPosition?: 'before' | 'after';
}) => {
  const providersQuery = useExternalProviders();
  const providers = providersQuery.data ?? [];

  if (providers.length === 0) {
    return null;
  }

  const divider = <Styled.Divider>{dividerText}</Styled.Divider>;
  return (
    <>
      {dividerPosition === 'before' && divider}
      <Styled.ProviderList>
        {providers.map(({ provider }) => (
          <Styled.ProviderButton
            key={provider}
            href={externalAuthorizeUrl(provider)}
            aria-label={`Continuar com ${PROVIDER_LABELS[provider]}`}
            title={`Continuar com ${PROVIDER_LABELS[provider]}`}
          >
            <ProviderIcon provider={provider} />
          </Styled.ProviderButton>
        ))}
      </Styled.ProviderList>
      {dividerPosition === 'after' && divider}
    </>
  );
};
