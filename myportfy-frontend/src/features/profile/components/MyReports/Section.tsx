import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useToast } from '../../../../shared/ui/toast';
import { ConfirmAction } from '../../../../shared/ui/ConfirmAction';
import { getApiErrorMessage } from '../../../../shared/api/api-error';
import {
  listMyReports,
  withdrawReport,
} from '../../../moderation/api/moderation';
import {
  reasonLabel,
  reportStatusLabel,
  type MyReport,
} from '../../../moderation/types';
import * as AccountStyled from '../account/styles';
import * as Styled from './styles';

function formatDate(createdAt: string): string {
  const date = new Date(createdAt);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('pt-BR');
}

function firstLine(snapshot: string | null): string | null {
  if (!snapshot) return null;
  const line = snapshot.split('\n').find((part) => part.trim().length > 0);
  return line ? line.trim() : null;
}

/**
 * Card "Minhas denúncias" das Configurações (#757): lista as
 * denúncias do próprio usuário (GET /reports/me) e permite retirar
 * as ainda abertas pelo publicId, com a confirmação do produto.
 */
export const MyReportsSection = () => {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [withdrawing, setWithdrawing] = useState<MyReport | null>(null);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  const { data: reports, isPending, isError } = useQuery({
    queryKey: ['my-reports'],
    queryFn: listMyReports,
  });

  const withdrawMutation = useMutation({
    mutationFn: withdrawReport,
    onSuccess: async () => {
      setWithdrawing(null);
      setWithdrawError(null);
      showToast('Denúncia retirada.', true);
      await queryClient.invalidateQueries({ queryKey: ['my-reports'] });
    },
    onError: (error) => {
      setWithdrawError(
        getApiErrorMessage(error, 'Não foi possível retirar a denúncia.'),
      );
    },
  });

  return (
    <AccountStyled.Card>
      <AccountStyled.CardTitle>Minhas denúncias</AccountStyled.CardTitle>
      <AccountStyled.CardText>
        O que você denunciou e em que pé está. Denúncia ainda em análise
        pode ser retirada; se ela for a única do caso, o conteúdo volta a
        aparecer.
      </AccountStyled.CardText>
      {isPending && <Styled.ReportStatus>Carregando…</Styled.ReportStatus>}
      {isError && (
        <Styled.ReportStatus>
          Não foi possível carregar suas denúncias.
        </Styled.ReportStatus>
      )}
      {reports && reports.length === 0 && (
        <Styled.ReportStatus>
          Você ainda não denunciou nenhum conteúdo.
        </Styled.ReportStatus>
      )}
      {reports && reports.length > 0 && (
        <Styled.ReportList>
          {reports.map((report) => {
            const excerpt = firstLine(report.snapshot);
            return (
              <Styled.ReportItem key={report.publicId}>
                <Styled.ReportMeta>
                  {report.targetType === 'POST'
                    ? 'Publicação'
                    : 'Comentário'}{' '}
                  · {reasonLabel(report.reason)}
                </Styled.ReportMeta>
                {excerpt && (
                  <Styled.ReportSnapshot>{excerpt}</Styled.ReportSnapshot>
                )}
                <Styled.ReportStatus>
                  {reportStatusLabel(report.status)} ·{' '}
                  {formatDate(report.createdAt)}
                </Styled.ReportStatus>
                {report.status === 'OPEN' && (
                  <Styled.WithdrawButton
                    type="button"
                    disabled={withdrawMutation.isPending}
                    onClick={() => {
                      setWithdrawError(null);
                      setWithdrawing(report);
                    }}
                  >
                    Retirar denúncia
                  </Styled.WithdrawButton>
                )}
              </Styled.ReportItem>
            );
          })}
        </Styled.ReportList>
      )}
      <ConfirmAction
        isOpen={withdrawing !== null}
        toggle={() => setWithdrawing(null)}
        confirmAction={async () => {
          if (!withdrawing) return;
          try {
            await withdrawMutation.mutateAsync(withdrawing.publicId);
          } catch {
            // O erro já virou mensagem no onError da mutation e o
            // diálogo permanece aberto com ela.
          }
        }}
        actionTitle="Retirar denúncia"
        errors={withdrawError}
        tone="neutral"
        description="A denúncia sai da fila de análise. Se ela for a única do caso, o conteúdo denunciado volta a aparecer."
      />
    </AccountStyled.Card>
  );
};
