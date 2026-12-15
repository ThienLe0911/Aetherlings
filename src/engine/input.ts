export type TouchActionButton = 'jump' | 'dash' | 'interact' | 'skill';

export interface InputSnapshot {
  moveX: number;
  moveY: number;
  dash: boolean;
  jumpPressed: boolean;
  interactPressed: boolean;
  fieldSkillPressed?: boolean;
  settingsPressed: boolean;
}

export class UnifiedInputController {
  private readonly heldKeys = new Set<string>();
  private jumpPressQueue = 0;
  private interactPressQueue = 0;
  private fieldSkillPressQueue = 0;
  private settingsPressQueue = 0;

  private dpadPointerId: number | null = null;
  private touchMoveX = 0;
  private touchMoveY = 0;

  private readonly touchPointers: Record<TouchActionButton, Set<number>> = {
    jump: new Set<number>(),
    dash: new Set<number>(),
    interact: new Set<number>(),
    skill: new Set<number>()
  };

  attachKeyboard(target: Window): () => void {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
      }
      this.onKeyDown(e.code);
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      this.onKeyUp(e.code);
    };
    const handleBlur = () => {
      this.resetAll();
    };

    target.addEventListener('keydown', handleKeyDown, { passive: false });
    target.addEventListener('keyup', handleKeyUp);
    target.addEventListener('blur', handleBlur);

    return () => {
      target.removeEventListener('keydown', handleKeyDown);
      target.removeEventListener('keyup', handleKeyUp);
      target.removeEventListener('blur', handleBlur);
    };
  }

  onKeyDown(code: string): void {
    const alreadyHeld = this.heldKeys.has(code);
    this.heldKeys.add(code);

    if (!alreadyHeld) {
      if (code === 'Space' || code === 'KeyJ') {
        this.jumpPressQueue += 1;
      } else if (code === 'KeyE' || code === 'Enter') {
        this.interactPressQueue += 1;
      } else if (code === 'KeyF') {
        this.fieldSkillPressQueue += 1;
      } else if (code === 'Escape' || code === 'KeyM') {
        this.settingsPressQueue += 1;
      }
    }
  }

  onKeyUp(code: string): void {
    this.heldKeys.delete(code);
  }

  setTouchDpadVector(pointerId: number, dxPx: number, dyPx: number, maxRadiusPx = 44): void {
    this.dpadPointerId = pointerId;
    const dist = Math.hypot(dxPx, dyPx);
    const deadzone = maxRadiusPx * 0.15;
    if (dist <= deadzone) {
      this.touchMoveX = 0;
      this.touchMoveY = 0;
      return;
    }
    const clamped = Math.min(1, dist / Math.max(1, maxRadiusPx));
    this.touchMoveX = (dxPx / dist) * clamped;
    this.touchMoveY = (dyPx / dist) * clamped;
  }

  clearTouchDpad(pointerId?: number): void {
    if (pointerId === undefined || this.dpadPointerId === pointerId) {
      this.dpadPointerId = null;
      this.touchMoveX = 0;
      this.touchMoveY = 0;
    }
  }

  setTouchButtonDown(button: TouchActionButton, pointerId: number): void {
    const set = this.touchPointers[button];
    const wasEmpty = set.size === 0;
    set.add(pointerId);
    if (wasEmpty) {
      if (button === 'jump') this.jumpPressQueue += 1;
      if (button === 'interact') this.interactPressQueue += 1;
      if (button === 'skill') this.fieldSkillPressQueue += 1;
    }
  }

  setTouchButtonUp(button: TouchActionButton, pointerId: number): void {
    this.touchPointers[button].delete(pointerId);
  }

  consumeFrame(): InputSnapshot {
    let kbX = 0;
    let kbY = 0;
    if (this.heldKeys.has('ArrowLeft') || this.heldKeys.has('KeyA')) kbX -= 1;
    if (this.heldKeys.has('ArrowRight') || this.heldKeys.has('KeyD')) kbX += 1;
    if (this.heldKeys.has('ArrowUp') || this.heldKeys.has('KeyW')) kbY -= 1;
    if (this.heldKeys.has('ArrowDown') || this.heldKeys.has('KeyS')) kbY += 1;

    const moveX = kbX !== 0 ? kbX : this.touchMoveX;
    const moveY = kbY !== 0 ? kbY : this.touchMoveY;

    const dash =
      this.heldKeys.has('ShiftLeft') ||
      this.heldKeys.has('ShiftRight') ||
      this.heldKeys.has('KeyK') ||
      this.touchPointers.dash.size > 0;

    const snap: InputSnapshot = {
      moveX,
      moveY,
      dash,
      jumpPressed: this.jumpPressQueue > 0,
      interactPressed: this.interactPressQueue > 0,
      fieldSkillPressed: this.fieldSkillPressQueue > 0,
      settingsPressed: this.settingsPressQueue > 0
    };

    if (this.jumpPressQueue > 0) this.jumpPressQueue -= 1;
    if (this.interactPressQueue > 0) this.interactPressQueue -= 1;
    if (this.fieldSkillPressQueue > 0) this.fieldSkillPressQueue -= 1;
    if (this.settingsPressQueue > 0) this.settingsPressQueue -= 1;
    return snap;
  }

  getTouchDpadOffset(): { x: number; y: number } {
    return { x: this.touchMoveX, y: this.touchMoveY };
  }

  resetAll(): void {
    this.heldKeys.clear();
    this.jumpPressQueue = 0;
    this.interactPressQueue = 0;
    this.fieldSkillPressQueue = 0;
    this.settingsPressQueue = 0;
    this.dpadPointerId = null;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchPointers.jump.clear();
    this.touchPointers.dash.clear();
    this.touchPointers.interact.clear();
    this.touchPointers.skill.clear();
  }
}
