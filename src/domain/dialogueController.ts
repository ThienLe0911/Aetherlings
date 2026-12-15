export type DialogueAdvanceOutcome = 'revealed' | 'advanced' | 'closed' | 'none';

export class DialogueController {
  private active = false;
  private speakerKey: string | null = null;
  private lineKeys: string[] = [];
  private index = 0;

  private revealTotalChars = 0;
  private revealProgressChars = Number.POSITIVE_INFINITY;
  private revealCharsPerSec = 48;

  open(speakerKey: string | null, lineKeys: string[]): void {
    if (!lineKeys || lineKeys.length === 0) return;
    this.active = true;
    this.speakerKey = speakerKey;
    this.lineKeys = [...lineKeys];
    this.index = 0;
    this.revealTotalChars = 0;
    this.revealProgressChars = Number.POSITIVE_INFINITY;
  }

  isOpen(): boolean {
    return this.active;
  }

  getSpeakerKey(): string | null {
    return this.active ? this.speakerKey : null;
  }

  getCurrentLineKey(): string | null {
    if (!this.active) return null;
    return this.lineKeys[this.index] ?? null;
  }

  isLastLine(): boolean {
    return !this.active || this.index >= this.lineKeys.length - 1;
  }

  beginLineReveal(totalChars: number, charsPerSec = 48): void {
    if (!this.active) return;
    const safeTotal = Math.max(0, Math.floor(totalChars));
    this.revealTotalChars = safeTotal;
    this.revealCharsPerSec = Math.max(1, charsPerSec);
    this.revealProgressChars = safeTotal === 0 ? 0 : 0;
  }

  /**
   * Advances typewriter character reveal. Returns true if visible character count changed.
   */
  updateReveal(dtSeconds: number): boolean {
    if (!this.active || !this.isRevealing()) return false;
    const prevFloor = Math.floor(this.revealProgressChars);
    this.revealProgressChars = Math.min(
      this.revealTotalChars,
      this.revealProgressChars + Math.max(0, dtSeconds) * this.revealCharsPerSec
    );
    return Math.floor(this.revealProgressChars) !== prevFloor;
  }

  isRevealing(): boolean {
    if (!this.active) return false;
    return this.revealProgressChars < this.revealTotalChars;
  }

  getRevealedChars(): number {
    if (!this.active) return 0;
    if (!Number.isFinite(this.revealProgressChars)) {
      return Number.MAX_SAFE_INTEGER;
    }
    return Math.min(this.revealTotalChars, Math.floor(this.revealProgressChars));
  }

  confirmOrAdvance(): DialogueAdvanceOutcome {
    if (!this.active) return 'none';
    if (this.isRevealing()) {
      this.revealProgressChars = this.revealTotalChars;
      return 'revealed';
    }
    if (this.index < this.lineKeys.length - 1) {
      this.index += 1;
      this.revealTotalChars = 0;
      this.revealProgressChars = Number.POSITIVE_INFINITY;
      return 'advanced';
    }
    this.close();
    return 'closed';
  }

  advanceOrClose(): boolean {
    const outcome = this.confirmOrAdvance();
    return outcome === 'revealed' || outcome === 'advanced';
  }

  close(): void {
    this.active = false;
    this.speakerKey = null;
    this.lineKeys = [];
    this.index = 0;
    this.revealTotalChars = 0;
    this.revealProgressChars = Number.POSITIVE_INFINITY;
  }
}
