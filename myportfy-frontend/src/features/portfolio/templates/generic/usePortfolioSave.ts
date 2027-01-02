import type { Dispatch, MutableRefObject, SetStateAction } from 'react';

import {
  getApiErrorMessage,
  getApiFieldErrors,
} from '../../../../shared/api/api-error';
import { usePortfolioDraftStore } from '../../store';
import type { Portfolio } from '../../types';
import {
  hasPortfolioFieldErrors,
  type PortfolioFieldErrors,
} from '../../validation';
import { normalizeSocialUrl, socialNetwork } from '../../social';

/** Monta o payload de salvamento: textos aparados e seções normalizadas. */
export const buildSavePayload = (portfolio: Portfolio): Portfolio => ({
  ...portfolio,
  displayName: portfolio.displayName?.trim() ?? null,
  headline: portfolio.headline?.trim() || null,
  bio: portfolio.bio?.trim() || null,
  photoUrl: portfolio.photoUrl?.trim() || null,
  sections: portfolio.sections.map((section) => {
    if (section.type === 'CONTACT') {
      return {
        ...section,
        // Item ainda sem link é preservado: salvar sem tocar
        // não apaga contato nenhum do editor.
        items: section.items.map((item) => ({
          ...item,
          title: item.title?.trim() || socialNetwork(item.icon).label,
          linkUrl: item.linkUrl?.trim()
            ? normalizeSocialUrl(item.icon, item.linkUrl)
            : null,
        })),
      };
    }
    if (section.type === 'POSTS') {
      return {
        ...section,
        // Só o postPublicId vai para o servidor: título/descrição/
        // imagem são derivados do post atual na leitura.
        // Enviar a cópia fazia o salvar falhar quando o texto
        // do post passava do limite de descrição do item.
        items: section.items.map((item, index) => ({
          title: null,
          subtitle: null,
          description: null,
          imageUrl: null,
          linkUrl: null,
          sortOrder: index,
          postPublicId: item.postPublicId ?? null,
          icon: null,
        })),
      };
    }
    return section;
  }),
});

type UsePortfolioSaveOptions = {
  portfolio: Portfolio | null;
  saving: boolean;
  fieldErrors: PortfolioFieldErrors;
  hasInvalidProjectLink: boolean;
  hasInvalidSocialLink: boolean;
  saveMutation: {
    mutateAsync: (portfolio: Portfolio) => Promise<Portfolio>;
  };
  /**
   * Etapa antes do envio (#1230): sobe as imagens escolhidas e
   * devolve o documento com as URLs definitivas. Se um envio
   * falhar, o Salvar inteiro falha e nada é publicado.
   */
  resolvePendingImages?: (portfolio: Portfolio) => Promise<Portfolio>;
  setPortfolio: (portfolio: Portfolio) => void;
  savedSnapshot: MutableRefObject<Portfolio | null>;
  historyPast: MutableRefObject<Portfolio[]>;
  historyFuture: MutableRefObject<Portfolio[]>;
  setHistoryVersion: Dispatch<SetStateAction<number>>;
  setDirty: (dirty: boolean) => void;
  showToast: (message: string, success: boolean) => void;
};

/**
 * Salvamento do portfólio no editor: valida, envia o payload
 * normalizado e confirma o novo snapshot salvo.
 */
export const usePortfolioSave = ({
  portfolio,
  saving,
  fieldErrors,
  hasInvalidProjectLink,
  hasInvalidSocialLink,
  saveMutation,
  resolvePendingImages,
  setPortfolio,
  savedSnapshot,
  historyPast,
  historyFuture,
  setHistoryVersion,
  setDirty,
  showToast,
}: UsePortfolioSaveOptions) => {
  const save = async () => {
    if (!portfolio || saving) return;
    // Não salva inválido: os erros já estão inline nos campos (#53).
    if (
      hasPortfolioFieldErrors(fieldErrors) ||
      hasInvalidProjectLink ||
      hasInvalidSocialLink
    ) {
      showToast(
        'Confira os campos destacados antes de salvar o portfólio.',
        false,
      );
      return;
    }
    try {
      const ready = resolvePendingImages
        ? await resolvePendingImages(portfolio)
        : portfolio;
      const saved = await saveMutation.mutateAsync(buildSavePayload(ready));
      setPortfolio(saved);
      savedSnapshot.current = saved;
      historyPast.current = [];
      historyFuture.current = [];
      setHistoryVersion((version) => version + 1);
      setDirty(false);
      usePortfolioDraftStore.getState().clearDraft();
      showToast('Portfólio salvo com sucesso!', true);
    } catch (error) {
      const [firstFieldError] = getApiFieldErrors(error);
      showToast(
        firstFieldError?.message ??
          getApiErrorMessage(
            error,
            'Não foi possível salvar o portfólio. Tente de novo.',
          ),
        false,
      );
    }
  };
  return save;
};
