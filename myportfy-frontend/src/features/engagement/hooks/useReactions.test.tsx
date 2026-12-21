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

function wrapperWithFeedCache() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  // Formato real do cache do feed (infinite query), como o useFeed
  // grava: { pages, pageParams }. Era esse formato que quebrava o
  // onMutate e impedia a reação de chegar à API.
  client.setQueryData(["feed", "", "", "general"], {
    pages: [
      {
        content: [post],
        nextCursor: null,
        size: 1,
        numberOfElements: 1,
        first: true,
        last: true,
        empty: false,
      },
    ],
    pageParams: [undefined],
  });
  // Query vizinha sob o mesmo prefixo, sem `pages`.
  client.setQueryData(["feed", "suggestions"], [{ username: "alguem" }]);
  return {
    client,
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  };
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

  it("registra com o feed em cache no formato infinite", async () => {
    vi.mocked(reactToPost).mockResolvedValue({
      postId: 7,
      reactionCount: 3,
      reactedByMe: true,
      type: "LIKE",
    });
    const { client, wrapper: feedWrapper } = wrapperWithFeedCache();
    const { result } = renderHook(() => useToggleReaction(post), {
      wrapper: feedWrapper,
    });

    await act(async () => {
      await result.current.toggle("LIKE");
    });

    expect(reactToPost).toHaveBeenCalledWith(7, "LIKE");
    const cached = client.getQueryData<{
      pages: Array<{ content: Post[] }>;
    }>(["feed", "", "", "general"]);
    expect(cached?.pages[0].content[0].reactedByMe).toBe(true);
    expect(cached?.pages[0].content[0].reactionCount).toBe(3);
    expect(client.getQueryData(["feed", "suggestions"])).toEqual([
      { username: "alguem" },
    ]);
  });
});
