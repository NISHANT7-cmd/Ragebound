import {
  CONTEXTUAL_DEATH_MESSAGES,
  DEATH_MESSAGES,
  DYNAMIC_HINDI_DEATH_TEMPLATES,
} from './config';
import { DeathCategory } from './types';

const SEEN_STORAGE_KEY = 'ragebound_seen_hinglish_death_messages_v2';
const COUNT_STORAGE_KEY = 'ragebound_hinglish_death_counter_v2';

/**
 * Guarantees every Hindi sarcastic death message shown when a player dies
 * before completing a level is strictly unique and NEVER repeats across
 * retries, levels, or browser sessions.
 */
class DeathMessageTracker {
  private seen = new Set<string>();
  private totalPicked = 0;
  private initialized = false;

  private ensureLoaded(): void {
    if (this.initialized) return;
    this.initialized = true;
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      const rawSeen = window.localStorage.getItem(SEEN_STORAGE_KEY);
      if (rawSeen) {
        const parsed = JSON.parse(rawSeen);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (typeof item === 'string') {
              this.seen.add(item);
            }
          }
        }
      }
      const rawCount = window.localStorage.getItem(COUNT_STORAGE_KEY);
      if (rawCount) {
        const n = Number(rawCount);
        if (Number.isFinite(n) && n >= this.seen.size) {
          this.totalPicked = Math.floor(n);
        } else {
          this.totalPicked = this.seen.size;
        }
      } else {
        this.totalPicked = this.seen.size;
      }
    } catch {
      this.totalPicked = this.seen.size;
    }
  }

  private persist(): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify([...this.seen]));
      window.localStorage.setItem(COUNT_STORAGE_KEY, String(this.totalPicked));
    } catch {
      // Ignore quota / private-mode storage errors while still preserving in-memory uniqueness
    }
  }

  public pickNext(category: DeathCategory = 'generic'): string {
    this.ensureLoaded();

    // 1. Prefer an unseen contextual Hindi message matching how the player died
    const categoryPool = CONTEXTUAL_DEATH_MESSAGES[category] ?? [];
    const unseenCategory = categoryPool.filter((msg) => !this.seen.has(msg));
    if (unseenCategory.length > 0) {
      const picked = unseenCategory[Math.floor(Math.random() * unseenCategory.length)];
      this.record(picked);
      return picked;
    }

    // 2. Fall back to any unseen message across the entire 60+ Hindi roast pool
    const unseenAll = DEATH_MESSAGES.filter((msg) => !this.seen.has(msg));
    if (unseenAll.length > 0) {
      const picked = unseenAll[Math.floor(Math.random() * unseenAll.length)];
      this.record(picked);
      return picked;
    }

    // 3. Even after exhausting all 60+ hand-crafted Hindi roasts, synthesize a
    // strictly unique numbered Hindi roast so no message EVER repeats.
    let attemptNum = this.totalPicked + 1;
    let candidate = '';
    do {
      const template =
        DYNAMIC_HINDI_DEATH_TEMPLATES[(attemptNum - 1) % DYNAMIC_HINDI_DEATH_TEMPLATES.length];
      candidate = template(attemptNum);
      attemptNum += 1;
    } while (this.seen.has(candidate));

    this.record(candidate);
    return candidate;
  }

  private record(message: string): void {
    this.seen.add(message);
    this.totalPicked += 1;
    this.persist();
  }

  /** Helper for automated tests */
  public _resetForTest(): void {
    this.seen.clear();
    this.totalPicked = 0;
    this.initialized = true;
  }
}

export const deathMessageTracker = new DeathMessageTracker();
