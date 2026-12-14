export type TransitionStyle = 'iris' | 'slide_fade';

export class TransitionController {
  private active = false;
  private style: TransitionStyle = 'iris';
  private durationMs = 640;
  private elapsedMs = 0;
  private midpointTriggered = false;
  private onMidpoint?: () => void;

  start(style: TransitionStyle, durationMs = 640, onMidpoint?: () => void): void {
    this.active = true;
    this.style = style;
    this.durationMs = Math.max(100, durationMs);
    this.elapsedMs = 0;
    this.midpointTriggered = false;
    this.onMidpoint = onMidpoint;
  }

  update(deltaMs: number): void {
    if (!this.active) return;
    this.elapsedMs = Math.min(this.durationMs, this.elapsedMs + Math.max(0, deltaMs));
    const half = this.durationMs * 0.5;
    if (!this.midpointTriggered && this.elapsedMs >= half) {
      this.midpointTriggered = true;
      this.onMidpoint?.();
    }
    if (this.elapsedMs >= this.durationMs) {
      this.active = false;
    }
  }

  isActive(): boolean {
    return this.active;
  }

  getStyle(): TransitionStyle {
    return this.style;
  }

  getProgress(): number {
    if (!this.active && this.elapsedMs >= this.durationMs) return 1;
    if (!this.active) return 0;
    return this.elapsedMs / this.durationMs;
  }

  /**
   * Returns 0 (clear) -> 1 (fully covered at midpoint) -> 0 (clear at end) with smooth cubic easing.
   */
  getCoverAmount(): number {
    if (!this.active) return 0;
    const p = this.getProgress();
    const tri = p <= 0.5 ? p * 2 : (1 - p) * 2;
    return tri * tri * (3 - 2 * tri);
  }
}
