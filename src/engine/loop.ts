export function clampRenderDeltaSeconds(rawDeltaMs: number): number {
  if (rawDeltaMs <= 0 || Number.isNaN(rawDeltaMs)) return 0;
  return Math.min(0.05, rawDeltaMs / 1000);
}

export class FixedTimestepAccumulator {
  private readonly stepMs: number;
  private readonly maxAccumulatedMs: number;
  private accumulatorMs = 0;

  constructor(stepMs = 1000 / 60, maxAccumulatedMs = 100) {
    this.stepMs = stepMs;
    this.maxAccumulatedMs = maxAccumulatedMs;
  }

  pushDeltaMs(rawDeltaMs: number): number {
    const safeDelta = Math.max(0, Math.min(rawDeltaMs, this.maxAccumulatedMs));
    this.accumulatorMs = Math.min(this.accumulatorMs + safeDelta, this.maxAccumulatedMs);

    let steps = 0;
    while (this.accumulatorMs >= this.stepMs) {
      this.accumulatorMs -= this.stepMs;
      steps += 1;
    }
    return steps;
  }

  getStepSeconds(): number {
    return this.stepMs / 1000;
  }

  getRemainingMs(): number {
    return this.accumulatorMs;
  }
}

export class GameLoop {
  private readonly accumulator = new FixedTimestepAccumulator(1000 / 60, 100);
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private readonly onFixedUpdate: (dtSeconds: number) => void;
  private readonly onRender: (realDeltaSeconds: number) => void;

  constructor(
    onFixedUpdate: (dtSeconds: number) => void,
    onRender: (realDeltaSeconds: number) => void
  ) {
    this.onFixedUpdate = onFixedUpdate;
    this.onRender = onRender;
  }

  start(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const delta = now - this.lastTimestamp;
      this.lastTimestamp = now;
      const steps = this.accumulator.pushDeltaMs(delta);
      const dtSec = this.accumulator.getStepSeconds();
      for (let i = 0; i < steps; i++) {
        this.onFixedUpdate(dtSec);
      }
      this.onRender(clampRenderDeltaSeconds(delta));
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
