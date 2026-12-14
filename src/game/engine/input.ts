export interface InputSnapshot {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  jumpJustReleased: boolean;
}

export class InputManager {
  private keys = new Set<string>();
  private touchState = {
    left: false,
    right: false,
    jump: false,
  };

  private prevJumpHeld = false;
  private bufferedJumpPress = false;
  private bufferedJumpRelease = false;

  private onRestart?: () => void;
  private onPauseToggle?: () => void;
  private onRetryAction?: () => void;
  private onUserGesture?: () => void;

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;

  constructor(callbacks: {
    onRestart?: () => void;
    onPauseToggle?: () => void;
    onRetryAction?: () => void;
    onUserGesture?: () => void;
  }) {
    this.onRestart = callbacks.onRestart;
    this.onPauseToggle = callbacks.onPauseToggle;
    this.onRetryAction = callbacks.onRetryAction;
    this.onUserGesture = callbacks.onUserGesture;

    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundBlur = this.clearAll.bind(this);

    window.addEventListener('keydown', this.boundKeyDown, { passive: false });
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
  }

  private isJumpKey(code: string): boolean {
    return code === 'Space' || code === 'KeyW' || code === 'ArrowUp';
  }

  private isGameControlKey(code: string): boolean {
    return (
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'Space' ||
      code === 'KeyA' ||
      code === 'KeyD' ||
      code === 'KeyW' ||
      code === 'KeyR' ||
      code === 'Escape' ||
      code === 'Enter'
    );
  }

  private handleKeyDown(e: KeyboardEvent): void {
    this.onUserGesture?.();

    // Ignore when focused inside an input element
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
      return;
    }

    if (this.isGameControlKey(e.code)) {
      e.preventDefault();
    }

    if (e.repeat) return;

    if (e.code === 'Escape') {
      this.onPauseToggle?.();
      return;
    }

    if (e.code === 'KeyR') {
      this.onRestart?.();
      return;
    }

    if (e.code === 'Enter') {
      this.onRetryAction?.();
      return;
    }

    const wasJumpHeld = this.isJumpCurrentlyHeld();
    this.keys.add(e.code);

    if (this.isJumpKey(e.code) && !wasJumpHeld) {
      this.bufferedJumpPress = true;
      this.onRetryAction?.();
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    const wasJumpHeld = this.isJumpCurrentlyHeld();
    this.keys.delete(e.code);
    const isNowHeld = this.isJumpCurrentlyHeld();

    if (wasJumpHeld && !isNowHeld) {
      this.bufferedJumpRelease = true;
    }
  }

  public setTouchControl(control: 'left' | 'right' | 'jump', pressed: boolean): void {
    this.onUserGesture?.();
    const wasJumpHeld = this.isJumpCurrentlyHeld();
    this.touchState[control] = pressed;
    const isNowHeld = this.isJumpCurrentlyHeld();

    if (control === 'jump') {
      if (!wasJumpHeld && isNowHeld) {
        this.bufferedJumpPress = true;
        this.onRetryAction?.();
      } else if (wasJumpHeld && !isNowHeld) {
        this.bufferedJumpRelease = true;
      }
    }
  }

  private isJumpCurrentlyHeld(): boolean {
    return (
      this.touchState.jump ||
      this.keys.has('Space') ||
      this.keys.has('KeyW') ||
      this.keys.has('ArrowUp')
    );
  }

  public consumeSnapshot(): InputSnapshot {
    const left = this.touchState.left || this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const right = this.touchState.right || this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const jumpHeld = this.isJumpCurrentlyHeld();

    const jumpJustPressed = this.bufferedJumpPress || (jumpHeld && !this.prevJumpHeld);
    const jumpJustReleased = this.bufferedJumpRelease || (!jumpHeld && this.prevJumpHeld);

    this.prevJumpHeld = jumpHeld;
    this.bufferedJumpPress = false;
    this.bufferedJumpRelease = false;

    return {
      left,
      right,
      jumpHeld,
      jumpJustPressed,
      jumpJustReleased,
    };
  }

  public clearAll(): void {
    this.keys.clear();
    this.touchState.left = false;
    this.touchState.right = false;
    this.touchState.jump = false;
    this.prevJumpHeld = false;
    this.bufferedJumpPress = false;
    this.bufferedJumpRelease = false;
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
  }
}
