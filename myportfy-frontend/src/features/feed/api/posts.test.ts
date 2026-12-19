import { beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "../../../shared/api/client";
import { compressImage } from "../../../shared/lib/image-compression";
import { uploadPostImage } from "./posts";

vi.mock("../../../shared/api/client", () => ({
  api: { post: vi.fn() },
}));

vi.mock("../../../shared/lib/image-compression", () => ({
  compressImage: vi.fn(),
}));

const postMock = vi.mocked(api.post);
const compressMock = vi.mocked(compressImage);

describe("uploadPostImage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    postMock.mockResolvedValue({ status: 201 } as never);
  });

  it("comprime a imagem antes de enviar no FormData", async () => {
    const original = new File(["original"], "foto.jpg", {
      type: "image/jpeg",
    });
    const compressed = new File(["webp"], "foto.webp", {
      type: "image/webp",
    });
    compressMock.mockResolvedValue(compressed);

    await uploadPostImage(7, original);

    expect(compressMock).toHaveBeenCalledWith(original);
    expect(postMock).toHaveBeenCalledTimes(1);
    const [url, body] = postMock.mock.calls[0];
    expect(url).toBe("/posts/upload-image/7");
    expect(body).toBeInstanceOf(FormData);
    expect((body as FormData).get("file")).toBe(compressed);
  });
});
