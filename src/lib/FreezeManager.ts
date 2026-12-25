export const DEFAULT_FREEZE_STORAGE_KEY = 'shualati:freeze:v1';

export interface FreezeState {
  count: number;
  firstFlameAwarded: boolean;
  frozenDates: string[];
}

export interface FreezeStorageBackend {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

const DEFAULT_FREEZE_STATE: FreezeState = {
  count: 0,
  firstFlameAwarded: false,
  frozenDates: [],
};

/**
 * Resolves browser localStorage safely when executing in a DOM environment.
 */
function resolveDefaultStorage(): FreezeStorageBackend | null {
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    return window.localStorage;
  }
  return null;
}

/**
 * Validates and normalizes parsed FreezeState data from LocalStorage.
 */
function sanitizeFreezeState(raw: unknown): FreezeState {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
    const count = Math.floor(raw);
    return {
      count,
      firstFlameAwarded: count > 0,
      frozenDates: [],
    };
  }

  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ...DEFAULT_FREEZE_STATE };
  }

  const candidate = raw as Record<string, unknown>;
  const count =
    typeof candidate.count === 'number' && Number.isFinite(candidate.count) && candidate.count >= 0
      ? Math.floor(candidate.count)
      : 0;
  const firstFlameAwarded =
    typeof candidate.firstFlameAwarded === 'boolean' ? candidate.firstFlameAwarded : count > 0;
  const frozenDates = Array.isArray(candidate.frozenDates)
    ? Array.from(
        new Set(
          candidate.frozenDates.filter(
            (d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)
          )
        )
      )
    : [];

  return {
    count,
    firstFlameAwarded,
    frozenDates,
  };
}

/**
 * Manages Ice Cube freeze inventory, first-flame reward, and frozen day tracking under a single LocalStorage key.
 */
export class FreezeManager {
  private readonly storageKey: string;
  private readonly storage: FreezeStorageBackend | null;

  constructor(
    storageKey: string = DEFAULT_FREEZE_STORAGE_KEY,
    storage?: FreezeStorageBackend | null
  ) {
    this.storageKey = storageKey;
    this.storage = storage !== undefined ? storage : resolveDefaultStorage();
  }

  /**
   * Returns the single LocalStorage key used to store the freeze balance and protected dates.
   */
  public getStorageKey(): string {
    return this.storageKey;
  }

  /**
   * Loads the current freeze state from LocalStorage.
   */
  public loadState(): FreezeState {
    if (!this.storage) {
      return { ...DEFAULT_FREEZE_STATE, frozenDates: [] };
    }

    try {
      const raw = this.storage.getItem(this.storageKey);
      if (!raw) {
        return { ...DEFAULT_FREEZE_STATE, frozenDates: [] };
      }
      const parsed: unknown = JSON.parse(raw);
      return sanitizeFreezeState(parsed);
    } catch (err) {
      console.warn('[FreezeManager] Failed to read freeze state from LocalStorage:', err);
      return { ...DEFAULT_FREEZE_STATE, frozenDates: [] };
    }
  }

  /**
   * Saves the complete freeze state to LocalStorage under the single configured key.
   */
  public saveState(state: FreezeState): void {
    if (!this.storage) return;
    try {
      const normalized = sanitizeFreezeState(state);
      this.storage.setItem(this.storageKey, JSON.stringify(normalized));
    } catch (err) {
      console.warn('[FreezeManager] Failed to write freeze state to LocalStorage:', err);
    }
  }

  /**
   * Returns the current freeze balance held by the user.
   */
  public getCount(): number {
    return this.loadState().count;
  }

  /**
   * Returns whether the user has already unlocked the freeze counter on their first flame day.
   */
  public hasUnlockedCounter(): boolean {
    const state = this.loadState();
    return state.firstFlameAwarded || state.count > 0;
  }

  /**
   * Checks whether a specific ISO date (yyyy-mm-dd) is protected by a freeze item.
   */
  public isDayFrozen(dateISO: string): boolean {
    return this.loadState().frozenDates.includes(dateISO);
  }

  /**
   * Awards 1 freeze item on the very first day a user's box turns into a flame.
   */
  public awardOnFirstFlame(hasCompletedFlameDay: boolean): {
    state: FreezeState;
    awardedNow: boolean;
  } {
    const current = this.loadState();
    if (!hasCompletedFlameDay || current.firstFlameAwarded) {
      return { state: current, awardedNow: false };
    }

    const nextState: FreezeState = {
      ...current,
      count: current.count + 1,
      firstFlameAwarded: true,
    };
    this.saveState(nextState);
    return { state: nextState, awardedNow: true };
  }

  /**
   * Consumes exactly 1 freeze item to protect a day from turning into a failed day.
   */
  public useFreezeOnDay(dateISO: string): {
    success: boolean;
    state: FreezeState;
  } {
    const current = this.loadState();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO) || current.count <= 0 || current.frozenDates.includes(dateISO)) {
      return { success: false, state: current };
    }

    const nextState: FreezeState = {
      ...current,
      count: current.count - 1,
      frozenDates: [...current.frozenDates, dateISO],
    };

    // [PART 4 HOOK]: When a freeze is consumed here, clear/override any SpiderWeb idle cobweb state linked to this recovery.
    this.saveState(nextState);
    return { success: true, state: nextState };
  }

  /**
   * Sets a specific freeze balance while normalizing bounds.
   */
  public setCount(nextCount: number, preserveFrozenDates: boolean = true): FreezeState {
    const current = this.loadState();
    const safeCount = Math.max(0, Math.floor(nextCount));
    const nextState: FreezeState = {
      count: safeCount,
      firstFlameAwarded: current.firstFlameAwarded || safeCount > 0,
      frozenDates: preserveFrozenDates ? current.frozenDates : [],
    };
    this.saveState(nextState);
    return nextState;
  }

  /**
   * Resets all persisted freeze data under the configured LocalStorage key.
   */
  public reset(): FreezeState {
    if (this.storage) {
      try {
        this.storage.removeItem(this.storageKey);
      } catch (err) {
        console.warn('[FreezeManager] Failed to remove freeze state from LocalStorage:', err);
      }
    }
    return { ...DEFAULT_FREEZE_STATE, frozenDates: [] };
  }
}
