import { afterEach, describe, expect, it, vi } from "vitest";

import { api, setUnauthorizedHandler } from "./client";

describe("cliente HTTP", () => {
  afterEach(() => {
    setUnauthorizedHandler(null);
    api.defaults.adapter = undefined;
  });

  it("avisa o handler em 401 e não em 403", async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    api.defaults.adapter = async (config) => {
      const status = config.url?.includes("forbidden") ? 403 : 401;
      const error = new Error("falhou") as Error & {
        config: typeof config;
        response: { status: number; data: unknown; headers: object; config: typeof config };
        isAxiosError: boolean;
      };
      error.config = config;
      error.response = { status, data: {}, headers: {}, config };
      error.isAxiosError = true;
      throw error;
    };

    await expect(api.get("/posts")).rejects.toThrow();
    expect(handler).toHaveBeenCalledWith("/posts");

    handler.mockClear();
    await expect(api.get("/forbidden")).rejects.toThrow();
    expect(handler).not.toHaveBeenCalled();
  });
});
