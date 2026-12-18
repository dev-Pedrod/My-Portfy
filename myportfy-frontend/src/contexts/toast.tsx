import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { Message } from "../components/SystemMessage";

type Toast = {
  id: number;
  text: string;
  isSuccess: boolean;
};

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
 * Feedback global (toast) em memória, substituindo as mensagens que
 * antes eram guardadas no localStorage (Message/isSuccess).
 */
export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [toast, setToast] = useState<Toast | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback(
    (text: string, isSuccess = true) => {
      if (!text) {
        return;
      }
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      setToast({ id: Date.now(), text, isSuccess });
      timerRef.current = setTimeout(() => setToast(null), 5000);
    },
    [],
  );

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      {toast && (
        <Message
          key={toast.id}
          text={toast.text}
          isSuccess={toast.isSuccess}
          onClose={dismissToast}
        />
      )}
    </ToastContext.Provider>
  );
};
