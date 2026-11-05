/** Brings a value back into the box of this size around the center. */
export function wrapAround(value: number, center: number, size: number): number {
  const half = size / 2;
  const offset = value - center + half;
  const wrapped = ((offset % size) + size) % size;
  return center + wrapped - half;
}

/** RGBA pixels of a white dot that fades to nothing at its edge. */
export function softDotPixels(size: number): Uint8Array<ArrayBuffer> {
  const pixels = new Uint8Array(size * size * 4);
  const center = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const distance = Math.hypot(x + 0.5 - center, y + 0.5 - center) / center;
      const alpha = Math.max(0, 1 - distance) ** 0.7;
      pixels.set([255, 255, 255, Math.round(alpha * 255)], (y * size + x) * 4);
    }
  }
  return pixels;
}

/** The particles belong to the air near the ground, so they appear with the terrain. */
export function ambienceOpacity(terrainFade: number, opacity: number): number {
  return terrainFade * opacity;
}
