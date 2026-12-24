import { externalAuthorizeUrl } from '../../api/external';
import { useExternalProviders } from '../../hooks/useExternalAuth';
import { PROVIDER_LABELS, ProviderIcon } from '../ProviderIcon';
import * as Styled from './styles';

/**
 * Botões "Continuar com {provedor}" das telas de entrar e de
 * criar conta (#580): o bloco é o mesmo nas duas — provedor sem
 * credencial configurada não aparece em nenhuma. O fluxo do back
 * é único (cadastro e login no mesmo callback).
 */
export const SocialLoginButtons = ({
  dividerText = 'ou continue com',
}: {
  dividerText?: string;
}) => {
  const providersQuery = useExternalProviders();
  const providers = providersQuery.data ?? [];

  if (providers.length === 0) {
    return null;
  }

  return (
    <>
      <Styled.Divider>{dividerText}</Styled.Divider>
      <Styled.ProviderList>
        {providers.map(({ provider }) => (
          <Styled.ProviderButton
            key={provider}
            href={externalAuthorizeUrl(provider)}
          >
            <ProviderIcon provider={provider} />
            Continuar com {PROVIDER_LABELS[provider]}
          </Styled.ProviderButton>
        ))}
      </Styled.ProviderList>
    </>
  );
};
