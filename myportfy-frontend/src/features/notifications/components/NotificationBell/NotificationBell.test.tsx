import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "../../../../test/render";
import { NotificationBell } from ".";

const markRead = vi.fn();

vi.mock("../../api/notifications", () => ({
  getNotifications: vi.fn(async () => ({
    items: [
      {
        id: 5,
        type: "POST_COMMENT",
        actor: { id: 2, username: "cecilia", fullName: "Cecilia Xavier" },
        actorCount: 1,
        postId: 12,
        postTitle: "Teste",
        commentId: 34,
        read: false,
        createdAt: new Date().toISOString(),
      },
    ],
    nextCursor: null,
  })),
  getUnreadCount: vi.fn(async () => 1),
  markNotificationRead: vi.fn(async () => markRead()),
  markAllNotificationsRead: vi.fn(async () => undefined),
}));

const LocationProbe = () => {
  const location = useLocation();
  return <p>{`${location.pathname}${location.search}`}</p>;
};

describe("NotificationBell", () => {
  it("clique na notificação marca lida e leva ao post com o comentário", async () => {
    renderWithProviders(
      <Routes>
        <Route path="/" element={<NotificationBell />} />
        <Route path="/post/:id" element={<LocationProbe />} />
      </Routes>,
    );

    await userEvent.click(
      await screen.findByRole("button", { name: /Notificações/ }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: /comentou na sua publicação/ }),
    );

    expect(await screen.findByText("/post/12?comment=34")).toBeInTheDocument();
    expect(markRead).toHaveBeenCalled();
  });
});
