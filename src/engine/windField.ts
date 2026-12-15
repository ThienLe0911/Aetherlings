export class WindField {
  private timeSec = 0;

  advance(dtSeconds: number): void {
    if (dtSeconds <= 0 || Number.isNaN(dtSeconds)) return;
    this.timeSec += Math.min(dtSeconds, 0.1);
  }

  getTime(): number {
    return this.timeSec;
  }

  /**
   * Smooth organic global breeze strength in [-1.2 .. 1.2].
   */
  getGlobalGust(): number {
    return (
      Math.sin(this.timeSec * 1.45) * 0.65 +
      Math.sin(this.timeSec * 0.62 + 1.1) * 0.35 +
      Math.cos(this.timeSec * 2.7) * 0.15
    );
  }

  /**
   * Returns smooth horizontal sway offset for tree canopies and reeds.
   */
  sampleTreeSway(worldX: number, worldY: number, phaseOffset = 0): number {
    const wave =
      Math.sin(this.timeSec * 1.65 + worldX * 0.025 + worldY * 0.015 + phaseOffset) * 0.72 +
      Math.cos(this.timeSec * 0.85 + worldX * 0.012 + phaseOffset * 0.5) * 0.28;
    return wave;
  }

  /**
   * Returns horizontal bend factor for a grass tuft / wildflower:
   * combines multi-frequency wind wave + elastic push away from nearby player.
   */
  sampleGrassBend(
    worldX: number,
    worldY: number,
    playerX: number,
    playerY: number
  ): number {
    const baseWind =
      Math.sin(this.timeSec * 2.1 + worldX * 0.045 + worldY * 0.028) * 0.42 +
      Math.sin(this.timeSec * 0.95 + worldX * 0.02) * 0.22 +
      0.16;

    const dx = worldX - playerX;
    const dy = worldY - (playerY - 2);
    const dist2 = dx * dx + dy * dy;
    const radius = 20;
    if (dist2 >= radius * radius) {
      return baseWind;
    }

    const dist = Math.sqrt(dist2);
    const falloff = 1 - dist / radius;
    const pushDir = dist > 0.5 ? dx / dist : 1;
    const pushStrength = falloff * falloff * 1.45;
    return baseWind + pushDir * pushStrength;
  }
}
