import { DEV_UNLOCK_ALL_LEVELS } from '../game/config';
import { GameSettings, SaveData } from '../game/types';

const STORAGE_KEY = 'ragebound_save_live_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  sfxVolume: 0.75,
  musicVolume: 0.35,
  muted: false,
  screenShake: true,
  autoRespawn: false,
  touchControls: 'auto',
};

export function createDefaultSave(): SaveData {
  return {
    version: 1,
    unlockedLevelIds: ['w1-l1'],
    levelStats: {},
    currentLevelId: 'w1-l1',
    totalDeaths: 0,
    world01Completed: false,
    world02Completed: false,
    settings: { ...DEFAULT_SETTINGS },
  };
}

export class SaveManager {
  private data: SaveData;

  constructor() {
    this.data = this.load();
  }

  private load(): SaveData {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultSave();
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      const fallback = createDefaultSave();

      const unlocked = Array.isArray(parsed.unlockedLevelIds)
        ? Array.from(new Set(['w1-l1', ...parsed.unlockedLevelIds.filter((v): v is string => typeof v === 'string')]))
        : fallback.unlockedLevelIds;

      return {
        version: 1,
        unlockedLevelIds: unlocked,
        levelStats:
          parsed.levelStats && typeof parsed.levelStats === 'object' ? parsed.levelStats : {},
        currentLevelId:
          typeof parsed.currentLevelId === 'string' &&
          (DEV_UNLOCK_ALL_LEVELS || unlocked.includes(parsed.currentLevelId))
            ? parsed.currentLevelId
            : 'w1-l1',
        totalDeaths: typeof parsed.totalDeaths === 'number' && parsed.totalDeaths >= 0 ? parsed.totalDeaths : 0,
        world01Completed: Boolean(parsed.world01Completed || parsed.levelStats?.['w1-l20']?.completed),
        world02Completed: Boolean(parsed.world02Completed || parsed.levelStats?.['w2-l40']?.completed),
        settings: {
          ...DEFAULT_SETTINGS,
          ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}),
        },
      };
    } catch {
      return createDefaultSave();
    }
  }

  private persist(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota or private-mode failures gracefully
    }
  }

  public getData(): SaveData {
    return {
      ...this.data,
      unlockedLevelIds: [...this.data.unlockedLevelIds],
      levelStats: { ...this.data.levelStats },
      settings: { ...this.data.settings },
    };
  }

  public isWorldUnlocked(worldId: number): boolean {
    if (worldId <= 1) return true;
    if (DEV_UNLOCK_ALL_LEVELS) return true;
    return Boolean(this.data.world01Completed || this.data.levelStats['w1-l20']?.completed);
  }

  public isUnlocked(levelId: string): boolean {
    if (DEV_UNLOCK_ALL_LEVELS) return true;
    return this.data.unlockedLevelIds.includes(levelId);
  }

  public isCompleted(levelId: string): boolean {
    return Boolean(this.data.levelStats[levelId]?.completed);
  }

  public setCurrentLevel(levelId: string): void {
    if (this.isUnlocked(levelId)) {
      this.data.currentLevelId = levelId;
      this.persist();
    }
  }

  /**
   * Ensures sequential unlocks stay synchronized when new level batches are added
   * without overwriting any previously saved completion stats.
   */
  public syncUnlocks(orderedLevelIds: string[]): void {
    let changed = false;
    for (let i = 0; i < orderedLevelIds.length - 1; i++) {
      const id = orderedLevelIds[i];
      const nextId = orderedLevelIds[i + 1];
      if (this.data.levelStats[id]?.completed && !this.data.unlockedLevelIds.includes(nextId)) {
        this.data.unlockedLevelIds.push(nextId);
        changed = true;
      }
    }
    if (changed) {
      this.persist();
    }
  }

  public recordDeath(): void {
    this.data.totalDeaths += 1;
    this.persist();
  }

  public recordLevelComplete(
    levelId: string,
    elapsedMs: number,
    runDeaths: number,
    nextLevelId: string | null
  ): void {
    const prev = this.data.levelStats[levelId];
    const bestTimeMs =
      prev?.bestTimeMs != null ? Math.min(prev.bestTimeMs, Math.round(elapsedMs)) : Math.round(elapsedMs);
    const fewestDeaths =
      prev?.fewestDeaths != null ? Math.min(prev.fewestDeaths, runDeaths) : runDeaths;

    this.data.levelStats[levelId] = {
      completed: true,
      bestTimeMs,
      fewestDeaths,
    };

    if (nextLevelId && !this.data.unlockedLevelIds.includes(nextLevelId)) {
      this.data.unlockedLevelIds.push(nextLevelId);
    }

    if (nextLevelId) {
      this.data.currentLevelId = nextLevelId;
    }

    if (levelId === 'w1-l20') {
      this.data.world01Completed = true;
    }

    if (levelId === 'w2-l40') {
      this.data.world02Completed = true;
    }

    this.persist();
  }

  public updateSettings(partial: Partial<GameSettings>): GameSettings {
    this.data.settings = {
      ...this.data.settings,
      ...partial,
    };
    this.persist();
    return { ...this.data.settings };
  }

  public resetProgress(): SaveData {
    const preservedSettings = { ...this.data.settings };
    this.data = createDefaultSave();
    this.data.settings = preservedSettings;
    this.persist();
    return this.getData();
  }
}

export const saveManager = new SaveManager();
