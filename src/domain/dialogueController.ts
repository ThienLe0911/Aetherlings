export class DialogueController {
  private active = false;
  private speakerKey: string | null = null;
  private lineKeys: string[] = [];
  private index = 0;

  open(speakerKey: string | null, lineKeys: string[]): void {
    if (!lineKeys || lineKeys.length === 0) return;
    this.active = true;
    this.speakerKey = speakerKey;
    this.lineKeys = [...lineKeys];
    this.index = 0;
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

  advanceOrClose(): boolean {
    if (!this.active) return false;
    if (this.index < this.lineKeys.length - 1) {
      this.index += 1;
      return true;
    }
    this.close();
    return false;
  }

  close(): void {
    this.active = false;
    this.speakerKey = null;
    this.lineKeys = [];
    this.index = 0;
  }
}
