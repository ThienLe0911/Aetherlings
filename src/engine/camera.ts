export class Camera2D {
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  private mapWidthPx: number;
  private mapHeightPx: number;
  private x = 0;
  private y = 0;

  constructor(
    viewportWidth = 480,
    viewportHeight = 270,
    mapWidthPx = 640,
    mapHeightPx = 448
  ) {
    this.viewportWidth = viewportWidth;
    this.viewportHeight = viewportHeight;
    this.mapWidthPx = mapWidthPx;
    this.mapHeightPx = mapHeightPx;
  }

  setMapBounds(mapWidthPx: number, mapHeightPx: number): void {
    this.mapWidthPx = mapWidthPx;
    this.mapHeightPx = mapHeightPx;
    this.clamp();
  }

  snapTo(targetCenterX: number, targetCenterY: number): void {
    this.x = targetCenterX - this.viewportWidth / 2;
    this.y = targetCenterY - this.viewportHeight / 2;
    this.clamp();
  }

  follow(targetCenterX: number, targetCenterY: number, dtSeconds: number, smoothing = 12): void {
    const desiredX = this.clampX(targetCenterX - this.viewportWidth / 2);
    const desiredY = this.clampY(targetCenterY - this.viewportHeight / 2);
    const alpha = 1 - Math.exp(-smoothing * dtSeconds);
    this.x += (desiredX - this.x) * alpha;
    this.y += (desiredY - this.y) * alpha;
    this.clamp();
  }

  renderX(): number {
    return Math.round(this.clampX(this.x));
  }

  renderY(): number {
    return Math.round(this.clampY(this.y));
  }

  private clamp(): void {
    this.x = this.clampX(this.x);
    this.y = this.clampY(this.y);
  }

  private clampX(val: number): number {
    const maxX = Math.max(0, this.mapWidthPx - this.viewportWidth);
    return Math.max(0, Math.min(maxX, val));
  }

  private clampY(val: number): number {
    const maxY = Math.max(0, this.mapHeightPx - this.viewportHeight);
    return Math.max(0, Math.min(maxY, val));
  }
}
