interface FixedStepLoopOptions {
  stepSeconds: number;
  maxSteps: number;
  step(seconds: number): void;
  /** alpha is how far the frame is between the last two steps, from 0 to 1. */
  draw(alpha: number): void;
}

export interface FixedStepLoop {
  /** running is false while paused: the time passes, but no step runs and none is owed. */
  advance(elapsedSeconds: number, running?: boolean): void;
}

/** Runs step() at a fixed rate through an accumulator, capped per frame (spec 3.4). */
export function createFixedStepLoop(options: FixedStepLoopOptions): FixedStepLoop {
  const { stepSeconds, maxSteps, step, draw } = options;
  let accumulator = 0;

  return {
    advance(elapsedSeconds, running = true) {
      if (!running) {
        accumulator = 0;
        draw(0);
        return;
      }
      accumulator += elapsedSeconds;
      let steps = 0;
      while (accumulator >= stepSeconds && steps < maxSteps) {
        step(stepSeconds);
        accumulator -= stepSeconds;
        steps++;
      }
      if (steps === maxSteps) accumulator %= stepSeconds;
      draw(accumulator / stepSeconds);
    },
  };
}

/** Calls advance once per animation frame, until the returned function stops it. */
export function runOnAnimationFrames(advance: (elapsedSeconds: number) => void): () => void {
  let handle = 0;
  let last = performance.now();
  const frame = (now: number) => {
    advance((now - last) / 1000);
    last = now;
    handle = requestAnimationFrame(frame);
  };
  handle = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(handle);
}
