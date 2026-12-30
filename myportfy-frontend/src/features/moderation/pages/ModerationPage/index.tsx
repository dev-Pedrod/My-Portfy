import { useEffect, useState } from 'react';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { getApiErrorMessage } from '../../../../shared/api/api-error';
import { timeDifference } from '../../../../shared/lib/time-difference';
import { useToast } from '../../../../shared/ui/toast';
import {
  getModerationLog,
  getModerationQueue,
  moderationAction,
  type ModerationAction,
} from '../../api/moderation';
import { reasonLabel, type ModerationCase } from '../../types';
import { Navbar } from '../../../../routes/layout/Navbar';
import { Sidebar } from '../../../../routes/layout/Sidebar';
import * as Styled from './styles';

function componentsText(raw?: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, number>;
    return [
      `severidade ${parsed.severity}`,
      `confiança média ${parsed.averageTrust}`,
      `${parsed.distinctReporters} denunciantes (${parsed.trustedReporters} confiáveis)`,
      `${parsed.reportsLastHour}/hora`,
      `alcance ${parsed.reach}`,
      `histórico ${parsed.priorActionedCases}`,
    ].join(' · ');
  } catch {
    return raw;
  }
}

const CaseLog = ({ casePublicId }: { casePublicId: string }) => {
  const query = useQuery({
    queryKey: ['moderation-log', casePublicId],
    queryFn: () => getModerationLog(casePublicId),
  });
  if (query.isLoading)
    return <Styled.Meta>Carregando histórico...</Styled.Meta>;
  if (!query.data || query.data.length === 0) {
    return <Styled.Meta>Sem ações registradas.</Styled.Meta>;
  }
  return (
    <Styled.LogList aria-label="Histórico do caso">
      {query.data.map((entry, index) => (
        <li key={`${entry.createdAt}-${entry.action}-${index}`}>
          {entry.action} · {timeDifference(entry.createdAt)}
          {entry.reason ? ` · ${entry.reason}` : ''}
        </li>
      ))}
    </Styled.LogList>
  );
};

/**
 * Fila de moderação agrupada por alvo e ordenada por risco, com
 * snapshot, componentes do score e ações descartar/ocultar/remover.
 * Só admin: o back rejeita os demais e a tela mostra o erro.
 */
export const ModerationPage = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [openLog, setOpenLog] = useState<string | null>(null);
  const [dropdown, setDropdown] = useState(false);
  const [sidebar, setSidebar] = useState(false);

  useEffect(() => {
    document.title = 'Moderação | MyPortfy';
  }, []);

  const queue = useInfiniteQuery({
    queryKey: ['moderation-queue'],
    queryFn: ({ pageParam }) => getModerationQueue(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    retry: false,
  });

  // Casos resolvidos com alvo ainda oculto: caminho de restauração
  // de uma ocultação manual/auto por engano.
  const hiddenCases = useQuery({
    queryKey: ['moderation-hidden'],
    queryFn: () => getModerationQueue(undefined, true),
    retry: false,
  });

  const action = useMutation({
    mutationFn: (data: { casePublicId: string; action: ModerationAction }) =>
      moderationAction(data.casePublicId, data.action),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['moderation-queue'] });
      void queryClient.invalidateQueries({ queryKey: ['moderation-hidden'] });
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
      showToast(
        variables.action === 'dismiss'
          ? 'Caso descartado.'
          : variables.action === 'hide'
            ? 'Conteúdo ocultado e autor notificado.'
            : variables.action === 'remove'
              ? 'Conteúdo removido e autor notificado.'
              : 'Conteúdo restaurado e autor notificado.',
        true,
      );
    },
    onError: (error) => {
      showToast(
        getApiErrorMessage(error, 'Não foi possível concluir a ação.'),
        false,
      );
    },
  });

  const cases = queue.data?.pages.flatMap((page) => page.items) ?? [];

  const renderCase = (item: ModerationCase, resolvedHidden = false) => (
    <Styled.CaseCard key={item.publicId} aria-label={`Caso ${item.publicId}`}>
      <Styled.CaseHeader>
        <Styled.Risk>Risco {item.riskScore.toFixed(1)}</Styled.Risk>
        <Styled.Meta>
          {item.targetType === 'POST' ? 'Publicação' : 'Comentário'}
          {item.targetPublicId ? ` ${item.targetPublicId}` : ''} de @
          {item.targetAuthorUsername ?? 'desconhecido'}
        </Styled.Meta>
        <Styled.Badge>{reasonLabel(item.mostCommonReason)}</Styled.Badge>
        <Styled.Meta>
          {item.distinctReporters}{' '}
          {item.distinctReporters === 1 ? 'denunciante' : 'denunciantes'} ·{' '}
          {timeDifference(item.firstReportedAt)}
        </Styled.Meta>
        {item.slaOverdue && <Styled.Badge>SLA vencido</Styled.Badge>}
        {item.autoHiddenAt && <Styled.Badge>Auto-ocultado</Styled.Badge>}
        {item.shadowWouldHide && (
          <Styled.Badge>Modo sombra: teria ocultado</Styled.Badge>
        )}
        {item.targetHidden && <Styled.Badge>Oculto</Styled.Badge>}
      </Styled.CaseHeader>
      {item.snapshot && <Styled.Snapshot>{item.snapshot}</Styled.Snapshot>}
      {componentsText(item.scoreComponents) && (
        <Styled.Components>
          Score: {componentsText(item.scoreComponents)}
        </Styled.Components>
      )}
      <Styled.Actions>
        {!resolvedHidden && (
          <Styled.ActionButton
            type="button"
            disabled={action.isPending}
            onClick={() =>
              action.mutate({ casePublicId: item.publicId, action: 'dismiss' })
            }
          >
            Descartar
          </Styled.ActionButton>
        )}
        {item.targetHidden ? (
          <Styled.ActionButton
            type="button"
            disabled={action.isPending}
            onClick={() =>
              action.mutate({ casePublicId: item.publicId, action: 'restore' })
            }
          >
            Restaurar
          </Styled.ActionButton>
        ) : (
          <Styled.ActionButton
            type="button"
            disabled={action.isPending}
            onClick={() =>
              action.mutate({ casePublicId: item.publicId, action: 'hide' })
            }
          >
            Ocultar
          </Styled.ActionButton>
        )}
        {!resolvedHidden && (
          <Styled.ActionButton
            type="button"
            $danger
            disabled={action.isPending}
            onClick={() =>
              action.mutate({ casePublicId: item.publicId, action: 'remove' })
            }
          >
            Remover
          </Styled.ActionButton>
        )}
        <Styled.ActionButton
          type="button"
          aria-expanded={openLog === item.publicId}
          onClick={() =>
            setOpenLog(openLog === item.publicId ? null : item.publicId)
          }
        >
          Histórico
        </Styled.ActionButton>
      </Styled.Actions>
      {openLog === item.publicId && <CaseLog casePublicId={item.publicId} />}
    </Styled.CaseCard>
  );

  return (
    <>
      <Navbar
        toggle={() => setDropdown((value) => !value)}
        isOpen={dropdown}
        showSidebar={() => setSidebar((value) => !value)}
      />
      <Sidebar isOpen={sidebar} toggle={() => setSidebar((value) => !value)} />
      <Styled.Page>
        <h1>Moderação</h1>
        <Styled.Subtitle>
          Fila agrupada por conteúdo e ordenada por risco. Denunciante nunca é
          exposto; o autor só é notificado da consequência.
        </Styled.Subtitle>
        {queue.isLoading ? (
          <Styled.Message>Carregando fila...</Styled.Message>
        ) : queue.isError ? (
          <Styled.Message>
            {getApiErrorMessage(
              queue.error,
              'Não foi possível carregar a fila de moderação.',
            )}
          </Styled.Message>
        ) : cases.length === 0 ? (
          <Styled.Message>Nenhum caso aguardando revisão.</Styled.Message>
        ) : (
          <Styled.List aria-label="Fila de moderação">
            {cases.map((item) => renderCase(item))}
            {queue.hasNextPage && (
              <Styled.ActionButton
                type="button"
                disabled={queue.isFetchingNextPage}
                onClick={() => void queue.fetchNextPage()}
              >
                {queue.isFetchingNextPage
                  ? 'Carregando...'
                  : 'Carregar mais casos'}
              </Styled.ActionButton>
            )}
          </Styled.List>
        )}
        {!queue.isError &&
          hiddenCases.data &&
          hiddenCases.data.items.length > 0 && (
            <>
              <Styled.SectionTitle>
                Ocultos aguardando restauração
              </Styled.SectionTitle>
              <Styled.Subtitle>
                Casos já resolvidos cujo conteúdo continua oculto. Restaurar
                devolve o conteúdo e notifica o autor.
              </Styled.Subtitle>
              <Styled.List aria-label="Casos ocultos restauráveis">
                {hiddenCases.data.items.map((item) => renderCase(item, true))}
              </Styled.List>
            </>
          )}
      </Styled.Page>
    </>
  );
};
