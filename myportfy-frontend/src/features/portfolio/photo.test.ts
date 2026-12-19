import { describe, expect, it } from "vitest";

import {
  PHOTO_DEFAULTS,
  hasPhotoAdjustment,
  photoAdjustmentStyle,
  resolvePhotoAdjustment,
} from "./photo";

describe("ajuste da foto do portfólio", () => {
  it("sem ajuste salvo não gera estilo inline (visual padrão)", () => {
    expect(hasPhotoAdjustment({})).toBe(false);
    expect(
      photoAdjustmentStyle({
        photoZoom: null,
        photoPositionX: null,
        photoPositionY: null,
        photoSize: null,
      }),
    ).toBeUndefined();
  });

  it("aplica zoom, posição e tamanho salvos", () => {
    expect(
      photoAdjustmentStyle({
        photoZoom: 1.8,
        photoPositionX: 35.5,
        photoPositionY: 20,
        photoSize: 90,
      }),
    ).toEqual({
      width: "90%",
      left: "35.5%",
      top: "20%",
      transform: "translateX(-50%) scale(1.8)",
      transformOrigin: "center top",
    });
  });

  it("campo null usa o padrão e valor fora da faixa é limitado", () => {
    expect(resolvePhotoAdjustment({ photoZoom: 9 })).toEqual({
      zoom: 3,
      positionX: PHOTO_DEFAULTS.positionX,
      positionY: PHOTO_DEFAULTS.positionY,
      size: PHOTO_DEFAULTS.size,
    });
    expect(resolvePhotoAdjustment({ photoSize: 10 }).size).toBe(40);
  });
});
