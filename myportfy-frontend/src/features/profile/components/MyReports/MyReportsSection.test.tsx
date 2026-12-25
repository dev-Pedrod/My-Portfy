import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '../../../../shared/ui/toast';
import { renderWithProviders } from '../../../../test/render';
import {
  listMyReports,
  withdrawReport,
} from '../../../moderation/api/moderation';
import type { MyReport } from '../../../moderation/types';
import { MyReportsSection } from './Section';

vi.mock('../../../moderation/api/moderation', () => ({
  listMyReports: vi.fn(),
  withdrawReport: vi.fn(),
}));

const listMock = vi.mocked(listMyReports);
const withdrawMock = vi.mocked(withdrawReport);

const openReport: MyReport = {
  publicId: 'report-1',
  targetType: 'POST',
  snapshot: 'Título do post\nconteúdo denunciado',
  reason: 'SPAM',
  status: 'OPEN',
  createdAt: '2026-12-20T12:00:00Z',
};

const withdrawnReport: MyReport = {
  ...openReport,
  publicId: 'report-2',
  targetType: 'COMMENT',
  snapshot: 'Comentário ofensivo aqui',
  reason: 'HATE',
  status: 'WITHDRAWN',
};

function renderSection() {
  return renderWithProviders(
    <ToastProvider>
      <MyReportsSection />
    </ToastProvider>,
    '/settings',
  );
}

describe('MyReportsSection (#757)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lista as denúncias com motivo, status e trecho do conteúdo', async () => {
    listMock.mockResolvedValue([openReport, withdrawnReport]);
    renderSection();

    expect(await screen.findByText(/Publicação · Spam/)).toBeInTheDocument();
    expect(
      screen.getByText(/Comentário · Discurso de ódio/),
    ).toBeInTheDocument();
    expect(screen.getByText('Título do post')).toBeInTheDocument();
    expect(screen.getByText(/Em análise/)).toBeInTheDocument();
    expect(screen.getByText(/Retirada/)).toBeInTheDocument();
    // Só a denúncia aberta oferece retirada.
    expect(
      screen.getByRole('button', { name: 'Retirar denúncia' }),
    ).toBeInTheDocument();
  });

  it('estado vazio quando não há denúncias', async () => {
    listMock.mockResolvedValue([]);
    renderSection();
    expect(
      await screen.findByText('Você ainda não denunciou nenhum conteúdo.'),
    ).toBeInTheDocument();
  });

  it('retirar: confirma no diálogo do produto e chama a API pelo publicId', async () => {
    listMock
      .mockResolvedValueOnce([openReport])
      .mockResolvedValue([{ ...openReport, status: 'WITHDRAWN' }]);
    withdrawMock.mockResolvedValue(undefined);
    renderSection();

    await userEvent.click(
      await screen.findByRole('button', { name: 'Retirar denúncia' }),
    );
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Confirmar' }),
    );

    expect(withdrawMock.mock.calls[0]?.[0]).toBe('report-1');
    expect(await screen.findByText('Denúncia retirada.')).toBeInTheDocument();
    expect(await screen.findByText(/Retirada/)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Retirar denúncia' }),
    ).not.toBeInTheDocument();
  });
});
