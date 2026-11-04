const createDomCanvas = () => document.createElement('canvas');

export function hasWebGL2(createCanvas: () => HTMLCanvasElement = createDomCanvas): boolean {
  try {
    return createCanvas().getContext('webgl2') !== null;
  } catch {
    return false;
  }
}
