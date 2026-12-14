/**
 * CrazyGames HTML5 SDK v3 Wrapper
 * Safely integrates init, loading lifecycle, gameplayStart/gameplayStop,
 * happytime, platform muteAudio settings, and midgame ads while remaining
 * 100% error-free before initialization finishes or outside CrazyGames hosts.
 */

interface CrazyGamesSettings {
  muteAudio?: boolean;
  disableChat?: boolean;
}

interface CrazyGamesAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error: unknown, errorData?: unknown) => void;
}

interface CrazyGamesSdkV3 {
  environment?: 'crazygames' | 'local' | 'disabled';
  init: () => Promise<void>;
  game?: {
    loadingStart?: () => void;
    loadingStop?: () => void;
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    happytime?: () => void;
    settings?: CrazyGamesSettings;
    addSettingsChangeListener?: (listener: (settings: CrazyGamesSettings) => void) => void;
    removeSettingsChangeListener?: (listener: (settings: CrazyGamesSettings) => void) => void;
  };
  ad?: {
    requestAd?: (type: 'midgame' | 'rewarded', callbacks?: CrazyGamesAdCallbacks) => void;
  };
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: CrazyGamesSdkV3;
    };
  }
}

type MuteListener = (muted: boolean) => void;

class CrazyGamesBridge {
  /** True ONLY after window.CrazyGames.SDK.init() has genuinely fulfilled on an active environment. */
  private sdkReady = false;
  private initStarted = false;
  private initPromise: Promise<void> | null = null;
  private gameplayActive = false;
  private loadingStopped = false;
  private platformMuted = false;
  private muteListeners = new Set<MuteListener>();
  private lastAdRequestTime = 0;
  private settingsListener: ((settings: CrazyGamesSettings) => void) | null = null;

  private getReadySdk(): CrazyGamesSdkV3 | null {
    if (!this.sdkReady || typeof window === 'undefined') return null;
    return window.CrazyGames?.SDK ?? null;
  }

  public init(): Promise<void> {
    if (this.sdkReady) return Promise.resolve();
    if (this.initPromise) return this.initPromise;
    if (this.initStarted) return Promise.resolve();

    if (typeof window === 'undefined') {
      return Promise.resolve();
    }

    const sdk = window.CrazyGames?.SDK;
    if (!sdk || typeof sdk.init !== 'function') {
      this.initStarted = true;
      return Promise.resolve();
    }

    this.initStarted = true;
    this.initPromise = sdk
      .init()
      .then(() => {
        let env: string | undefined;
        try {
          env = sdk.environment;
        } catch {
          return;
        }

        if (env === 'disabled') {
          this.sdkReady = false;
          return;
        }

        this.sdkReady = true;

        try {
          sdk.game?.loadingStart?.();
        } catch {
          // Ignore outside CrazyGames host
        }

        try {
          const initialMuted = Boolean(sdk.game?.settings?.muteAudio);
          this.setPlatformMuted(initialMuted);

          if (sdk.game?.addSettingsChangeListener && !this.settingsListener) {
            this.settingsListener = (newSettings: CrazyGamesSettings) => {
              if (typeof newSettings?.muteAudio === 'boolean') {
                this.setPlatformMuted(newSettings.muteAudio);
              }
            };
            sdk.game.addSettingsChangeListener(this.settingsListener);
          }
        } catch {
          // Ignore settings access errors on unsupported hosts
        }

        this.markLoadingComplete();

        // If player already entered active gameplay while SDK was initializing, sync now
        if (this.gameplayActive) {
          try {
            sdk.game?.gameplayStart?.();
          } catch {
            // Ignore
          }
        }
      })
      .catch(() => {
        // Keep sdkReady = false so uninitialized SDK methods are never invoked
        this.sdkReady = false;
      })
      .finally(() => {
        this.initPromise = null;
      });

    return this.initPromise;
  }

  public markLoadingComplete(): void {
    if (this.loadingStopped) return;
    const sdk = this.getReadySdk();
    if (!sdk) return;
    this.loadingStopped = true;
    try {
      sdk.game?.loadingStop?.();
    } catch {
      // Ignore outside host
    }
  }

  public setGameplayActive(active: boolean): void {
    if (this.gameplayActive === active) return;
    this.gameplayActive = active;
    const sdk = this.getReadySdk();
    if (!sdk) return;
    try {
      if (active) {
        sdk.game?.gameplayStart?.();
      } else {
        sdk.game?.gameplayStop?.();
      }
    } catch {
      // Ignore outside host
    }
  }

  public happytime(): void {
    const sdk = this.getReadySdk();
    if (!sdk) return;
    try {
      sdk.game?.happytime?.();
    } catch {
      // Ignore outside host
    }
  }

  public isPlatformMuted(): boolean {
    return this.platformMuted;
  }

  public onMuteChange(listener: MuteListener): () => void {
    this.muteListeners.add(listener);
    listener(this.platformMuted);
    return () => {
      this.muteListeners.delete(listener);
    };
  }

  private setPlatformMuted(muted: boolean): void {
    if (this.platformMuted === muted) return;
    this.platformMuted = muted;
    for (const listener of this.muteListeners) {
      listener(muted);
    }
  }

  /**
   * Requests a midgame commercial break at a natural transition (e.g. between levels).
   * Respects a built-in cooldown and gracefully continues immediately if unavailable.
   */
  public requestMidgameAd(options: {
    minCooldownMs?: number;
    onAdStart: () => void;
    onAdComplete: () => void;
  }): void {
    const sdk = this.getReadySdk();
    const now = Date.now();
    const cooldown = options.minCooldownMs ?? 90_000;

    if (!sdk || now - this.lastAdRequestTime < cooldown) {
      options.onAdComplete();
      return;
    }

    let requestAdFn: CrazyGamesSdkV3['ad'] | undefined;
    try {
      if (sdk.environment === 'disabled') {
        options.onAdComplete();
        return;
      }
      requestAdFn = sdk.ad;
    } catch {
      options.onAdComplete();
      return;
    }

    if (typeof requestAdFn?.requestAd !== 'function') {
      options.onAdComplete();
      return;
    }

    this.lastAdRequestTime = now;
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      options.onAdComplete();
    };

    try {
      requestAdFn.requestAd('midgame', {
        adStarted: () => {
          options.onAdStart();
        },
        adFinished: () => {
          finish();
        },
        adError: () => {
          finish();
        },
      });
    } catch {
      finish();
    }
  }
}

export const crazyGamesSdk = new CrazyGamesBridge();
