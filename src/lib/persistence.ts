import type { PersistStorage, StorageValue } from 'zustand/middleware';
import type { Day, DayStatus, Goal } from '../types/day';
import type { UserState } from '../types/user';
import type { Week } from '../types/week';
import { getTodayISO } from './date';
import { createCurrentWeek, createInitialUserState, createWeekFromStart } from './streakLogic';

export const SHUALATI_STORAGE_KEY = 'shualati:state:v1';
export const SHUALATI_SCHEMA_VERSION = 1;

export interface PersistedStreakSlice {
  user: UserState;
  currentWeek: Week;
}

export interface PersistedShualatiPayload {
  version: number;
  user: UserState;
  currentWeek: Week;
}

export interface StorageAdapter {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

/**
 * Returns browser localStorage when available, or null in non-DOM environments.
 */
function getDefaultStorage(): StorageAdapter | null {
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    return window.localStorage;
  }
  return null;
}

/**
 * Type guard verifying that an unknown value is a plain non-null record.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Type guard validating a DayStatus union value.
 */
function isValidDayStatus(value: unknown): value is DayStatus {
  return value === 'idle' || value === 'active' || value === 'completed' || value === 'failed';
}

/**
 * Type guard validating a Goal object.
 */
function isValidGoal(value: unknown): value is Goal {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.text === 'string' &&
    typeof value.completed === 'boolean'
  );
}

/**
 * Type guard validating a Day object.
 */
function isValidDay(value: unknown): value is Day {
  if (!isRecord(value)) return false;
  return (
    typeof value.date === 'string' &&
    typeof value.dayOfWeek === 'number' &&
    Array.isArray(value.goals) &&
    value.goals.every(isValidGoal) &&
    isValidDayStatus(value.status) &&
    typeof value.isFrozen === 'boolean'
  );
}

/**
 * Type guard validating a Week object (must contain 7 valid days).
 */
function isValidWeek(value: unknown): value is Week {
  if (!isRecord(value)) return false;
  return (
    typeof value.startDate === 'string' &&
    Array.isArray(value.days) &&
    value.days.length === 7 &&
    value.days.every(isValidDay)
  );
}

/**
 * Type guard validating a UserState object.
 */
function isValidUserState(value: unknown): value is UserState {
  if (!isRecord(value)) return false;
  return (
    (value.locale === 'ar' || value.locale === 'en') &&
    typeof value.streakCount === 'number' &&
    typeof value.longestStreak === 'number' &&
    (value.lastCompletedDate === null || typeof value.lastCompletedDate === 'string') &&
    (value.firstActiveDate === null || typeof value.firstActiveDate === 'string') &&
    typeof value.freezeCount === 'number' &&
    typeof value.totalFlamesEarned === 'number'
  );
}

/**
 * Creates a fresh default payload for version 1 of the Shualati store.
 */
export function createInitialPersistedPayload(todayISO: string = getTodayISO()): PersistedShualatiPayload {
  return {
    version: SHUALATI_SCHEMA_VERSION,
    user: createInitialUserState('ar'),
    currentWeek: createCurrentWeek(todayISO),
  };
}

/**
 * Parses and validates a persisted JSON payload, re-initializing with console.warn on schema mismatch.
 */
export function parseAndMigratePayload(
  raw: string,
  todayISO: string = getTodayISO()
): PersistedShualatiPayload {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      console.warn('[Shualati Persistence] Invalid state format in localStorage; re-initializing.');
      return createInitialPersistedPayload(todayISO);
    }

    const version = typeof parsed.version === 'number' ? parsed.version : -1;
    if (version !== SHUALATI_SCHEMA_VERSION) {
      console.warn(
        `[Shualati Persistence] Schema version mismatch (found ${version}, expected ${SHUALATI_SCHEMA_VERSION}); re-initializing store.`
      );
      return createInitialPersistedPayload(todayISO);
    }

    if (!isValidUserState(parsed.user) || !isValidWeek(parsed.currentWeek)) {
      console.warn('[Shualati Persistence] Corrupted user or week payload; re-initializing store.');
      return createInitialPersistedPayload(todayISO);
    }

    return {
      version: SHUALATI_SCHEMA_VERSION,
      user: {
        ...parsed.user,
        firstCompletionFreezeAwarded: Boolean(parsed.user.firstCompletionFreezeAwarded),
      },
      currentWeek: createWeekFromStart(parsed.currentWeek.startDate, parsed.currentWeek.days),
    };
  } catch (err) {
    console.warn('[Shualati Persistence] Failed to parse localStorage payload; re-initializing.', err);
    return createInitialPersistedPayload(todayISO);
  }
}

/**
 * Reads the persisted payload from storage, validating its schema version.
 */
export function loadPersistedState(
  storage: StorageAdapter | null = getDefaultStorage(),
  todayISO: string = getTodayISO()
): PersistedShualatiPayload | null {
  if (!storage) return null;
  const raw = storage.getItem(SHUALATI_STORAGE_KEY);
  if (!raw) return null;
  return parseAndMigratePayload(raw, todayISO);
}

/**
 * Serializes { version, user, currentWeek } to storage under SHUALATI_STORAGE_KEY.
 */
export function savePersistedState(
  slice: PersistedStreakSlice,
  storage: StorageAdapter | null = getDefaultStorage()
): void {
  if (!storage) return;
  const payload: PersistedShualatiPayload = {
    version: SHUALATI_SCHEMA_VERSION,
    user: slice.user,
    currentWeek: slice.currentWeek,
  };
  storage.setItem(SHUALATI_STORAGE_KEY, JSON.stringify(payload));
}

/**
 * Creates a Zustand PersistStorage adapter that stores { version, user, currentWeek } directly
 * and performs schema version validation with console.warn on mismatch.
 */
export function createShualatiPersistStorage(
  customStorage?: StorageAdapter | null
): PersistStorage<PersistedStreakSlice> {
  return {
    getItem: (name: string): StorageValue<PersistedStreakSlice> | null => {
      const targetStorage = customStorage !== undefined ? customStorage : getDefaultStorage();
      if (!targetStorage) return null;
      const raw = targetStorage.getItem(name);
      if (!raw) return null;
      const payload = parseAndMigratePayload(raw);
      return {
        state: {
          user: payload.user,
          currentWeek: payload.currentWeek,
        },
        version: payload.version,
      };
    },
    setItem: (name: string, value: StorageValue<PersistedStreakSlice>): void => {
      const targetStorage = customStorage !== undefined ? customStorage : getDefaultStorage();
      if (!targetStorage) return;
      const payload: PersistedShualatiPayload = {
        version: value.version ?? SHUALATI_SCHEMA_VERSION,
        user: value.state.user,
        currentWeek: value.state.currentWeek,
      };
      targetStorage.setItem(name, JSON.stringify(payload));
    },
    removeItem: (name: string): void => {
      const targetStorage = customStorage !== undefined ? customStorage : getDefaultStorage();
      if (!targetStorage) return;
      targetStorage.removeItem(name);
    },
  };
}
