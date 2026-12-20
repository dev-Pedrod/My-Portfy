/**
 * Remoção de fundo no navegador, sem custo de servidor.
 *
 * Flood fill a partir das bordas: só apaga o que está conectado à
 * borda e tem cor parecida com a do fundo amostrado nos cantos —
 * o assunto no meio (mesmo com cor parecida) é preservado. Funciona
 * bem em fundo liso/uniforme (parede, estúdio, print); fundo com
 * textura ou muitos objetos pede tolerância maior e pode deixar
 * resíduo, por isso o editor mostra preview e permite desfazer
 * antes de aplicar. A borda do recorte ganha transição suave de
 * alpha proporcional à distância da cor do fundo.
 */
export type PixelBuffer = {
  data: Uint8ClampedArray;
  width: number;
  height: number;
};

const colorDistance = (
  data: Uint8ClampedArray,
  index: number,
  [r, g, b]: [number, number, number],
) => {
  const dr = data[index] - r;
  const dg = data[index + 1] - g;
  const db = data[index + 2] - b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
};

/** Cor média dos quatro cantos (amostra do fundo). */
export function sampleBackgroundColor(
  image: PixelBuffer,
): [number, number, number] {
  const { data, width, height } = image;
  const corners = [
    0,
    (width - 1) * 4,
    (height - 1) * width * 4,
    ((height - 1) * width + width - 1) * 4,
  ];
  const sum = [0, 0, 0];
  for (const index of corners) {
    sum[0] += data[index];
    sum[1] += data[index + 1];
    sum[2] += data[index + 2];
  }
  return [sum[0] / 4, sum[1] / 4, sum[2] / 4];
}

/**
 * Apaga o fundo conectado às bordas. `tolerance` 0-100: quanto
 * maior, mais cores próximas do fundo entram no recorte.
 * Devolve quantos pixels foram apagados (0 = nada mudou).
 */
export function removeBackground(
  image: PixelBuffer,
  tolerance = 32,
): number {
  const { data, width, height } = image;
  if (width <= 0 || height <= 0) return 0;
  const background = sampleBackgroundColor(image);
  const limit = (tolerance / 100) * 441; // distância máxima no cubo RGB
  const feather = Math.max(12, limit * 0.35);
  const visited = new Uint8Array(width * height);
  const queue: number[] = [];

  const enqueue = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const pixel = y * width + x;
    if (visited[pixel]) return;
    visited[pixel] = 1;
    if (colorDistance(data, pixel * 4, background) <= limit + feather) {
      queue.push(pixel);
    }
  };

  for (let x = 0; x < width; x += 1) {
    enqueue(x, 0);
    enqueue(x, height - 1);
  }
  for (let y = 0; y < height; y += 1) {
    enqueue(0, y);
    enqueue(width - 1, y);
  }

  let removed = 0;
  while (queue.length > 0) {
    const pixel = queue.pop() as number;
    const index = pixel * 4;
    const distance = colorDistance(data, index, background);
    if (distance <= limit) {
      data[index + 3] = 0;
      removed += 1;
    } else {
      // Faixa de transição: alpha proporcional, sem serrilhado duro.
      const ratio = (distance - limit) / feather;
      data[index + 3] = Math.round(data[index + 3] * Math.min(1, ratio));
      if (data[index + 3] === 0) removed += 1;
    }
    const x = pixel % width;
    const y = Math.floor(pixel / width);
    enqueue(x + 1, y);
    enqueue(x - 1, y);
    enqueue(x, y + 1);
    enqueue(x, y - 1);
  }
  return removed;
}
