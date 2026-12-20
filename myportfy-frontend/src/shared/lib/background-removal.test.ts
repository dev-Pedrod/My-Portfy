import { describe, expect, it } from "vitest";

import { removeBackground, sampleBackgroundColor } from "./background-removal";

const makeImage = () => {
  // 5x5: fundo branco, assunto vermelho 3x3 no centro.
  const width = 5;
  const height = 5;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      const subject = x >= 1 && x <= 3 && y >= 1 && y <= 3;
      data[index] = subject ? 220 : 255;
      data[index + 1] = subject ? 20 : 255;
      data[index + 2] = subject ? 60 : 255;
      data[index + 3] = 255;
    }
  }
  return { data, width, height };
};

const alphaAt = (
  image: ReturnType<typeof makeImage>,
  x: number,
  y: number,
) => image.data[(y * image.width + x) * 4 + 3];

describe("background-removal", () => {
  it("amostra a cor do fundo nos cantos", () => {
    expect(sampleBackgroundColor(makeImage())).toEqual([255, 255, 255]);
  });

  it("apaga o fundo conectado às bordas e preserva o assunto", () => {
    const image = makeImage();
    const removed = removeBackground(image, 20);
    expect(removed).toBe(16);
    expect(alphaAt(image, 0, 0)).toBe(0);
    expect(alphaAt(image, 4, 2)).toBe(0);
    expect(alphaAt(image, 2, 2)).toBe(255);
    expect(alphaAt(image, 1, 1)).toBe(255);
  });

  it("não apaga região da cor do fundo isolada no meio", () => {
    const image = makeImage();
    // Buraco branco dentro do assunto: sem conexão com a borda.
    const index = (2 * 5 + 2) * 4;
    image.data[index] = 255;
    image.data[index + 1] = 255;
    image.data[index + 2] = 255;
    removeBackground(image, 20);
    expect(alphaAt(image, 2, 2)).toBe(255);
  });
});
