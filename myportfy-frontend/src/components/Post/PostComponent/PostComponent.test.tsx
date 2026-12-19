import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthContext, type AuthContextValue } from "../../../contexts/auth";
import { ToastProvider } from "../../../shared/ui/toast";
import {
  getPostReactions,
  reactToPost,
} from "../../../service/interaction.service";
import { renderWithProviders } from "../../../test/render";
import type { Post as PostType } from "../../../types/post";
import { Post } from ".";

vi.mock("../../../service/interaction.service", () => ({
  reactToPost: vi.fn(),
  unreactToPost: vi.fn(),
  getPostReactions: vi.fn(),
  getComments: vi.fn(async () => ({ items: [], nextCursor: null })),
  getReplies: vi.fn(),
  createComment: vi.fn(),
  updateComment: vi.fn(),
  deleteComment: vi.fn(),
}));

vi.mock("../../../service/post.service", () => ({
  deletePost: vi.fn(),
}));

const navigateMock = vi.fn();
vi.mock("react-router-dom", async (importOriginal) => {
  const original = await importOriginal<typeof import("react-router-dom")>();
  return { ...original, useNavigate: () => navigateMock };
});

const post: PostType = {
  id: 7,
  title: "Meu projeto",
  content: "Conteúdo do post",
  description: "",
  author: { id: 2, username: "joao", fullName: "João" } as PostType["author"],
  categories: [],
  reactionCount: 0,
  reactedByMe: false,
  commentCount: 0,
};

function auth(user: AuthContextValue["user"]): AuthContextValue {
  return {
    user,
    authenticated: user !== null,
    loading: false,
    login: vi.fn(async () => undefined),
    logout: vi.fn(async () => undefined),
    setUser: vi.fn(),
  };
}

function renderPost(user: AuthContextValue["user"], overrides: Partial<PostType> = {}) {
  return renderWithProviders(
    <AuthContext.Provider value={auth(user)}>
      <ToastProvider>
        <Post props={{ ...post, ...overrides }} toggleUpdated={vi.fn()} />
      </ToastProvider>
    </AuthContext.Provider>,
  );
}

describe("Post reactions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(reactToPost).mockResolvedValue({
      postId: 7,
      reactionCount: 1,
      reactedByMe: true,
      type: "LIKE",
    });
    vi.mocked(getPostReactions).mockResolvedValue({
      items: [
        {
          user: { id: 3, username: "maria", fullName: "Maria" } as never,
          type: "LIGHTNING",
          createdAt: new Date().toISOString(),
        },
      ],
      nextCursor: null,
    });
  });

  it("esconde contador zero e visitante vai para o login", async () => {
    renderPost(null);
    expect(screen.queryByLabelText(/Ver quem reagiu/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByLabelText(/Reagir à publicação/));
    expect(navigateMock).toHaveBeenCalledWith("/signin");
    expect(reactToPost).not.toHaveBeenCalled();
  });

  it("permite escolher tipo de reação e mostra quem reagiu", async () => {
    renderPost({ id: 1, username: "eu" } as AuthContextValue["user"], {
      reactionCount: 1,
    });
    await userEvent.click(screen.getByLabelText("Escolher tipo de reação"));
    await userEvent.click(screen.getByRole("menuitem", { name: /Curtir/ }));
    await waitFor(() =>
      expect(reactToPost).toHaveBeenCalledWith(7, "LIKE"),
    );

    await userEvent.click(screen.getByLabelText(/Ver quem reagiu/));
    expect(await screen.findByText(/Maria \(@maria\)/)).toBeInTheDocument();
  });
});
