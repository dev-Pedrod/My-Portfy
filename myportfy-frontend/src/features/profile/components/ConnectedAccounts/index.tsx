import { getApiErrorMessage } from '../../../../shared/api/api-error';
import { useToast } from '../../../../shared/ui/toast';
import {
  externalAuthorizeUrl,
  type ExternalProviderName,
} from '../../../auth/api/external';
import {
  PROVIDER_LABELS,
  ProviderIcon,
} from '../../../auth/components/ProviderIcon';
import {
  useExternalIdentities,
  useExternalProviders,
  useUnlinkExternalIdentity,
} from '../../../auth/hooks/useExternalAuth';
import * as Styled from './styles';

function formatDate(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString('pt-BR');
}

/**
 * Contas conectadas: provedores externos vinculados à conta, com
 * conectar (fluxo OAuth com intenção de vínculo) e desconectar. A
 * lista de provedores vem do back: provedor sem configuração não
 * aparece, e nada é oferecido que o back não entregue.
 */
export const ConnectedAccounts = () => {
  const { showToast } = useToast();
  const providersQuery = useExternalProviders();
  const identitiesQuery = useExternalIdentities();
  const unlinkMutation = useUnlinkExternalIdentity();

  const identities = identitiesQuery.data ?? [];
  const linkedProviders = new Set(identities.map((item) => item.provider));
  const availableToLink = (providersQuery.data ?? [])
    .map((item) => item.provider)
    .filter((provider) => !linkedProviders.has(provider));

  async function onUnlink(provider: ExternalProviderName) {
    try {
      await unlinkMutation.mutateAsync(provider);
      showToast(
        `${PROVIDER_LABELS[provider]} desconectado da sua conta.`,
        true,
      );
    } catch (error) {
      showToast(
        getApiErrorMessage(error, 'Não foi possível desconectar o provedor.'),
        false,
      );
    }
  }

  if (identitiesQuery.isPending || providersQuery.isPending) {
    return <Styled.EmptyText>Carregando contas conectadas...</Styled.EmptyText>;
  }
  if (identitiesQuery.isError || providersQuery.isError) {
    return (
      <Styled.ErrorText role="alert">
        Não foi possível carregar as contas conectadas. Tente recarregar a
        página.
      </Styled.ErrorText>
    );
  }
  if (identities.length === 0 && availableToLink.length === 0) {
    return (
      <Styled.EmptyText>
        Nenhum provedor externo está disponível no momento.
      </Styled.EmptyText>
    );
  }

  return (
    <Styled.List>
      {identities.map((identity) => {
        const linkedAt = formatDate(identity.linkedAt);
        return (
          <Styled.Item key={identity.provider}>
            <Styled.IconBadge>
              <ProviderIcon provider={identity.provider} />
            </Styled.IconBadge>
            <Styled.Details>
              <Styled.ProviderName>
                {PROVIDER_LABELS[identity.provider]}
              </Styled.ProviderName>
              <Styled.Meta>
                {identity.emailAtLink ?? 'E-mail não informado'}
                {linkedAt ? ` · conectado em ${linkedAt}` : ''}
              </Styled.Meta>
            </Styled.Details>
            <Styled.ActionButton
              type="button"
              disabled={unlinkMutation.isPending}
              onClick={() => void onUnlink(identity.provider)}
            >
              Desconectar
            </Styled.ActionButton>
          </Styled.Item>
        );
      })}
      {availableToLink.map((provider) => (
        <Styled.Item key={provider}>
          <Styled.IconBadge>
            <ProviderIcon provider={provider} />
          </Styled.IconBadge>
          <Styled.Details>
            <Styled.ProviderName>
              {PROVIDER_LABELS[provider]}
            </Styled.ProviderName>
            <Styled.Meta>Não conectado</Styled.Meta>
          </Styled.Details>
          <Styled.ConnectLink href={externalAuthorizeUrl(provider, 'link')}>
            Conectar
          </Styled.ConnectLink>
        </Styled.Item>
      ))}
    </Styled.List>
  );
};
