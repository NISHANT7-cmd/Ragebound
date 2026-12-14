import { LevelDef, WorldDef } from '../types';
import { WORLD_01 } from './world01';
import { WORLD_02 } from './world02';
import { applyHardcoreDifficultyBoost } from './difficultyTuning';

/**
 * Expandable LevelManager supporting future World & Batch additions
 * without modifying engine, physics, UI, or progression architecture.
 */
class LevelManager {
  private worlds: WorldDef[] = [
    applyHardcoreDifficultyBoost(WORLD_01),
    applyHardcoreDifficultyBoost(WORLD_02),
  ];

  public getWorlds(): WorldDef[] {
    return this.worlds;
  }

  public getWorld(worldId: number): WorldDef | undefined {
    return this.worlds.find((w) => w.id === worldId);
  }

  public getAllLevels(): LevelDef[] {
    return this.worlds.flatMap((w) => w.levels);
  }

  public getLevelById(levelId: string): LevelDef | undefined {
    return this.getAllLevels().find((l) => l.id === levelId);
  }

  public getNextLevel(currentLevelId: string): LevelDef | null {
    const all = this.getAllLevels();
    const index = all.findIndex((l) => l.id === currentLevelId);
    if (index === -1 || index + 1 >= all.length) {
      return null;
    }
    return all[index + 1];
  }

  public getWorldLevelCount(worldId: number): number {
    return this.getWorld(worldId)?.levels.length ?? 0;
  }
}

export const levelManager = new LevelManager();
