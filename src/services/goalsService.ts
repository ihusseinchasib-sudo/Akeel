import { getTodayDateString, getDB } from './db';

export type GoalType = 'calories' | 'protein' | 'carbs' | 'fat';

export interface UserGoal {
  id: string;
  type: GoalType;
  targetValue: number;
  createdAt: number;
  createdDateStr?: string;
}

const STORAGE_KEY = 'akeel_user_goals';
const IDB_GOALS_META_KEY = 'akeel_user_goals';
export const GOALS_CHANGED_EVENT = 'akeel_goals_changed';

function parseGoalNumericValue(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? Math.round(raw) : 0;
  }
  if (typeof raw === 'string') {
    const normalized = raw
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
      .replace(/[^0-9.]/g, '');
    const num = Number(normalized);
    return Number.isFinite(num) ? Math.round(num) : 0;
  }
  return 0;
}

function sanitizeGoalsArray(input: unknown): UserGoal[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((g): g is UserGoal => Boolean(g && typeof g === 'object' && (g as UserGoal).type))
    .map((g) => ({
      ...g,
      targetValue: parseGoalNumericValue(g.targetValue),
    }))
    .filter(
      (g) =>
        (g.type === 'calories' || g.type === 'protein' || g.type === 'carbs' || g.type === 'fat') &&
        g.targetValue > 0
    );
}

async function mirrorGoalsToIDB(goals: UserGoal[]): Promise<void> {
  try {
    const db = await getDB();
    await db.put('meta', { key: IDB_GOALS_META_KEY, val: goals });
  } catch {
    // localStorage remains primary synchronous store
  }
}

export async function hydrateGoalsFromIDB(): Promise<UserGoal[]> {
  const localGoals = getSavedGoals();
  if (localGoals.length > 0) {
    return localGoals;
  }
  try {
    const db = await getDB();
    const record = await db.get('meta', IDB_GOALS_META_KEY);
    const idbGoals = sanitizeGoalsArray(record?.val);
    if (idbGoals.length > 0) {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(idbGoals));
        window.dispatchEvent(new CustomEvent(GOALS_CHANGED_EVENT, { detail: idbGoals }));
      }
      return idbGoals;
    }
  } catch {
    // ignore IDB fallback failure
  }
  return localGoals;
}

export function getSavedGoals(): UserGoal[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return sanitizeGoalsArray(parsed);
  } catch (e) {
    console.warn('[GoalsService] Failed to read goals from localStorage:', e);
    return [];
  }
}

export function saveGoals(goals: UserGoal[]): void {
  const cleanGoals = sanitizeGoalsArray(goals);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanGoals));
      window.dispatchEvent(new CustomEvent(GOALS_CHANGED_EVENT, { detail: cleanGoals }));
    } catch (e) {
      console.warn('[GoalsService] Failed to write goals to localStorage:', e);
    }
  }
  void mirrorGoalsToIDB(cleanGoals);
}

export function addGoal(type: GoalType, targetValue: number): UserGoal[] {
  const current = getSavedGoals();
  const todayStr = getTodayDateString();
  const cleanTarget = parseGoalNumericValue(targetValue);
  if (cleanTarget <= 0) return current;

  // If a goal with this type already exists, update it instead of creating duplicates
  const existingIndex = current.findIndex((g) => g.type === type);
  if (existingIndex >= 0) {
    current[existingIndex].targetValue = cleanTarget;
    // Keep original createdDateStr if present, else set todayStr
    if (!current[existingIndex].createdDateStr) {
      current[existingIndex].createdDateStr = todayStr;
    }
    const updated = [...current];
    saveGoals(updated);
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem('akeel_last_goal_audit_date', todayStr);
    }
    return updated;
  }

  const newGoal: UserGoal = {
    id: `goal_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    type,
    targetValue: cleanTarget,
    createdAt: Date.now(),
    createdDateStr: todayStr,
  };
  const updated = [...current, newGoal];
  saveGoals(updated);

  // Mark today as audited so newly added goals don't falsely evaluate yesterday
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem('akeel_last_goal_audit_date', todayStr);
  }
  return updated;
}

export function updateGoal(id: string, targetValue: number): UserGoal[] {
  const current = getSavedGoals();
  const todayStr = getTodayDateString();
  const cleanTarget = parseGoalNumericValue(targetValue);
  if (cleanTarget <= 0) return current;
  const updated = current.map((g) => (g.id === id ? { ...g, targetValue: cleanTarget } : g));
  saveGoals(updated);
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem('akeel_last_goal_audit_date', todayStr);
  }
  return updated;
}

export function deleteGoal(id: string): UserGoal[] {
  const current = getSavedGoals();
  const updated = current.filter((g) => g.id !== id);
  saveGoals(updated);
  return updated;
}
