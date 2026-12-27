import { createContext, useCallback, useContext, type ReactNode } from 'react';
import { Toaster, toast } from 'sonner';

import { useThemeMode } from './styles/theme-mode';

type ToastContextValue = {
  showToast: (text: string, isSuccess?: boolean) => void;
  dismissToast: () => void;
};

const ToastContext = createContext<ToastContextValue>({
  showToast: () => undefined,
  dismissToast: () => undefined,
});

export const useToast = () => useContext(ToastContext);

/**
 * Feedback global (toast) com Sonner: leve, compatível com React 19,
 * empilha mensagens, fecha no swipe/botão e anuncia via aria-live.
 * Posição: canto inferior direito (mobile: inferior, largura da
 * tela) — nunca no meio. Visual na identidade menta/navy via
 * GlobalStyles ([data-sonner-toast]).
 *
 * A API interna continua showToast(texto, sucesso) para os chamadores
 * não conhecerem a lib.
 */
export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const { resolved } = useThemeMode();
  const dismissToast = useCallback(() => {
    toast.dismiss();
  }, []);

  const showToast = useCallback((text: string, isSuccess = true) => {
    if (!text) {
      return;
    }
    if (isSuccess) {
      toast.success(text);
    } else {
      toast.error(text);
    }
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      <Toaster
        position="bottom-right"
        theme={resolved}
        closeButton
        duration={5000}
        gap={10}
        visibleToasts={3}
        offset={{ bottom: 24, right: 24 }}
        mobileOffset={{ bottom: 16, left: 16, right: 16 }}
        toastOptions={{
          closeButtonAriaLabel: 'Fechar mensagem',
        }}
      />
    </ToastContext.Provider>
  );
};
