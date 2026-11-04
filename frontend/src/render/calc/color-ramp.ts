export type Rgb = [number, number, number];

/** [height, palette index]. Heights are normalized, around the sea level (spec 9.2). */
export function rampStops(seaLevel: number): [number, number][] {
  return [
    [seaLevel - 0.25, 0],
    [seaLevel - 0.03, 1],
    [seaLevel + 0.015, 2],
    [seaLevel + 0.08, 3],
    [seaLevel + 0.28, 3],
    [seaLevel + 0.42, 4],
    [seaLevel + 0.56, 5],
  ];
}

export function rampColor(height: number, seaLevel: number, palette: readonly Rgb[]): Rgb {
  const stops = rampStops(seaLevel);
  const color = (index: number): Rgb => {
    const [r, g, b] = palette[index]!;
    return [r, g, b];
  };
  const [firstHeight, firstIndex] = stops[0]!;
  if (height <= firstHeight) return color(firstIndex);

  for (let i = 1; i < stops.length; i++) {
    const [toHeight, toIndex] = stops[i]!;
    if (height < toHeight) {
      const [fromHeight, fromIndex] = stops[i - 1]!;
      const t = (height - fromHeight) / (toHeight - fromHeight);
      const from = color(fromIndex);
      const to = color(toIndex);
      return [
        from[0] + (to[0] - from[0]) * t,
        from[1] + (to[1] - from[1]) * t,
        from[2] + (to[2] - from[2]) * t,
      ];
    }
  }
  return color(stops[stops.length - 1]![1]);
}

const toLinear = (channel: number) =>
  channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;

/** Vertex colors are in linear light, and hex colors in sRGB. */
export function hexToLinear(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return [
    toLinear(((value >> 16) & 255) / 255),
    toLinear(((value >> 8) & 255) / 255),
    toLinear((value & 255) / 255),
  ];
}
