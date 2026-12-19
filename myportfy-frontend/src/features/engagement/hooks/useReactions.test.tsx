import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Post } from "../../feed/types/post";
import { reactToPost } from "../api/interactions";
import { useToggleReaction } from "./useReactions";

vi.mock("../api/interactions", () => ({
  reactToPost: vi.fn(),
  unreactToPost: vi.fn(),
  getPostReactions: vi.fn(),
}));

const post: Post = {
  id: 7,
  title: "Post",
  content: "Conteúdo",
  description: "",
  reactionCount: 2,
  reactedByMe: false,
  myReactionType: null,
};

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("useToggleReaction", () => {
  beforeEach(() => vi.clearAllMocks());

  it("aplica otimista e desfaz quando a API falha", async () => {
    vi.mocked(reactToPost).mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useToggleReaction(post), { wrapper });

    await act(async () => {
      await expect(result.current.toggle("LIKE")).rejects.toThrow("offline");
    });

    await waitFor(() => {
      expect(result.current.isLiked).toBe(false);
      expect(result.current.myReaction).toBeNull();
      expect(result.current.reactionCount).toBe(2);
    });
  });

  it("reconcilia com a resposta da API", async () => {
    vi.mocked(reactToPost).mockResolvedValue({
      postId: 7,
      reactionCount: 5,
      reactedByMe: true,
      type: "CLAP",
    });
    const { result } = renderHook(() => useToggleReaction(post), { wrapper });

    await act(async () => {
      await result.current.toggle("CLAP");
    });

    expect(result.current.isLiked).toBe(true);
    expect(result.current.myReaction).toBe("CLAP");
    expect(result.current.reactionCount).toBe(5);
  });
});
