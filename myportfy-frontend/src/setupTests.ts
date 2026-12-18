import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach } from "vitest";

// O Sonner guarda os toasts numa store global: sem limpar entre
// testes, a mensagem de um teste reaparece no Toaster do próximo.
afterEach(() => {
  toast.dismiss();
  cleanup();
});
