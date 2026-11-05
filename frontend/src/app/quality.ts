import { BENCHMARK_LOW_ABOVE_MS, QUALITY_PRESETS, type QualityLevel } from '../content/quality';

/** What the renderer takes from the setting, for a screen of this density. */
export function renderQualityFor(quality: QualityLevel, devicePixelRatio: number) {
  const { maxPixelRatio, planetDetail, patchResolution, particleDensity } =
    QUALITY_PRESETS[quality];
  return {
    pixelRatio: Math.min(devicePixelRatio, maxPixelRatio),
    planetDetail,
    patchResolution,
    particleDensity,
  };
}

/** High stays the player's choice, because it can break the budgets (D-29). */
export function qualityFromBenchmark(msPerDraw: number | null): QualityLevel | null {
  if (msPerDraw === null) return null;
  return msPerDraw > BENCHMARK_LOW_ABOVE_MS ? 'low' : 'medium';
}

const BENCHMARK_WIDTH = 1280;
const BENCHMARK_HEIGHT = 720;
const BENCHMARK_DRAWS = 8;
const BENCHMARK_BUDGET_MS = 200;

const VERTEX = `#version 300 es
void main() {
  vec2 corners[3] = vec2[](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
  gl_Position = vec4(corners[gl_VertexID], 0.0, 1.0);
}`;

// Noise per pixel, about what a lit terrain costs.
const FRAGMENT = `#version 300 es
precision highp float;
out vec4 color;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  float sum = 0.0;
  vec2 p = gl_FragCoord.xy * 0.01;
  for (int i = 0; i < 12; i++) {
    sum += hash(floor(p)) * 0.5;
    p = p * 2.03 + vec2(1.7, 9.2);
  }
  color = vec4(vec3(sum), 1.0);
}`;

/** Milliseconds per drawing, or null if it could not be measured. Takes a fifth of a second at most. */
export function measureDrawing(): number | null {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = BENCHMARK_WIDTH;
    canvas.height = BENCHMARK_HEIGHT;
    const gl = canvas.getContext('webgl2');
    if (!gl) return null;

    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);

    const pixel = new Uint8Array(4);
    const draw = () => {
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // Reading a pixel waits for the drawing to finish, also in a hidden tab.
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    };
    draw(); // The first one also pays for setting up the shaders.

    const started = performance.now();
    let draws = 0;
    let elapsed = 0;
    while (draws < BENCHMARK_DRAWS && elapsed < BENCHMARK_BUDGET_MS) {
      draw();
      draws++;
      elapsed = performance.now() - started;
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return elapsed / draws;
  } catch {
    return null;
  }
}
