import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { DayRecord, MealItem, MealCategory, DailyMealsState, MacroNutrients } from '../types';
import { getSavedMeals, saveMealsList, type SavedMeal } from './savedMealsService';
import { getSavedGoals, saveGoals, type UserGoal } from './goalsService';

const DB_NAME = 'qiyas_al_soorat_db';
const DB_VERSION = 1;
const DB_TIMEOUT_MS = 3000;
const DB_BULK_TIMEOUT_MS = 12000;
const MAX_LS_CACHED_DAYS = 30;

interface CalorieAppDB extends DBSchema {
  day_records: {
    key: string; // dateStr 'YYYY-MM-DD'
    value: DayRecord;
    indexes: { 'by-updated': number };
  };
  meal_items: {
    key: string; // id
    value: MealItem;
    indexes: { 'by-date': string; 'by-category': string };
  };
  meta: {
    key: string;
    value: { key: string; val: any };
  };
}

let dbInstance: IDBPDatabase<CalorieAppDB> | null = null;
let dbOpeningPromise: Promise<IDBPDatabase<CalorieAppDB>> | null = null;
let historyMemoryCache: { todayStr: string; records: DayRecord[] } | null = null;
let historyInFlightPromise: Promise<DayRecord[]> | null = null;

export function invalidateHistoryCache(): void {
  historyMemoryCache = null;
  historyInFlightPromise = null;
}

// Safe localStorage sync & fallback helpers
const LS_PREFIX_DAY = 'akeel_day_';
const LS_PREFIX_META = 'akeel_meta_';
const LS_INDEX_DAYS = 'akeel_days_index';
const LS_DELETED_DATES = 'akeel_deleted_dates_index';

function safeLsGet<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function stripImagesForLocalStorage(value: any): any {
  if (!value || typeof value !== 'object') return value;
  // If value is a DayRecord
  if (value.meals && typeof value.meals === 'object') {
    const stripped: any = { ...value, meals: {} };
    for (const cat of ['breakfast', 'lunch', 'dinner', 'snack'] as MealCategory[]) {
      if (Array.isArray(value.meals[cat])) {
        stripped.meals[cat] = value.meals[cat].map((item: any) => ({
          ...item,
          images: [], // Strip heavy base64 data URLs in localStorage fallback
        }));
      } else {
        stripped.meals[cat] = [];
      }
    }
    return stripped;
  }
  return value;
}

function safeLsSet(key: string, value: any): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    // Always strip heavy image data URLs for localStorage fallback caching to preserve storage space
    const sanitized = stripImagesForLocalStorage(value);
    window.localStorage.setItem(key, JSON.stringify(sanitized));
  } catch (e) {
    console.warn('[Storage] LocalStorage write failed or quota exceeded:', e);
    // If quota exceeded, attempt to prune old days from localStorage cache (retaining them in IndexedDB)
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const daysIndex = safeLsGet<string[]>(LS_INDEX_DAYS, []);
        if (daysIndex.length > 7) {
          // Remove older cached day items from localStorage to free space
          const oldDays = daysIndex.slice(0, daysIndex.length - 7);
          for (const oldDay of oldDays) {
            window.localStorage.removeItem(`${LS_PREFIX_DAY}${oldDay}`);
          }
          // Retry write once
          const sanitized = stripImagesForLocalStorage(value);
          window.localStorage.setItem(key, JSON.stringify(sanitized));
        }
      }
    } catch {
      // Gracefully continue; IndexedDB remains the primary persistent store
    }
  }
}

function recordDayInLsIndex(dateStr: string) {
  const index = safeLsGet<string[]>(LS_INDEX_DAYS, []);
  if (!index.includes(dateStr)) {
    index.push(dateStr);
    safeLsSet(LS_INDEX_DAYS, index);
  }
}

function syncLsDaysIndexBatch(dateStrs: Iterable<string>) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const existing = safeLsGet<string[]>(LS_INDEX_DAYS, []);
    const indexSet = new Set(existing);
    let changed = false;
    for (const d of dateStrs) {
      if (d && !indexSet.has(d)) {
        indexSet.add(d);
        changed = true;
      }
    }
    if (changed) {
      window.localStorage.setItem(LS_INDEX_DAYS, JSON.stringify(Array.from(indexSet)));
    }
  } catch {
    // non-critical
  }
}

// Timeout wrapper for async promises to prevent hung IndexedDB calls from freezing the UI
async function withTimeout<T>(promise: Promise<T>, timeoutMs = DB_TIMEOUT_MS, fallbackMessage = 'DB operation timed out'): Promise<T> {
  let timer: any;
  const timeoutPromise = new Promise<T>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(fallbackMessage));
    }, timeoutMs);
  });

  try {
    const result = await Promise.race([promise, timeoutPromise]);
    clearTimeout(timer);
    return result;
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

export async function getDB(): Promise<IDBPDatabase<CalorieAppDB>> {
  if (dbInstance) {
    try {
      if (dbInstance.objectStoreNames) {
        return dbInstance;
      }
    } catch {
      dbInstance = null;
    }
  }

  if (dbOpeningPromise) {
    return dbOpeningPromise;
  }

  dbOpeningPromise = withTimeout(
    openDB<CalorieAppDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('day_records')) {
          const dayStore = db.createObjectStore('day_records', { keyPath: 'dateStr' });
          dayStore.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('meal_items')) {
          const itemStore = db.createObjectStore('meal_items', { keyPath: 'id' });
          itemStore.createIndex('by-date', 'dateStr');
          itemStore.createIndex('by-category', 'category');
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      },
      blocked() {
        console.warn('[DB] Database opening was blocked by another connection');
      },
      blocking() {
        if (dbInstance) {
          try {
            dbInstance.close();
          } catch {
            // ignore
          }
          dbInstance = null;
        }
      },
      terminated() {
        dbInstance = null;
        dbOpeningPromise = null;
      },
    }),
    3000,
    'IndexedDB open timed out'
  )
    .then((db) => {
      dbInstance = db;
      dbOpeningPromise = null;

      db.addEventListener('close', () => {
        dbInstance = null;
        dbOpeningPromise = null;
      });

      return db;
    })
    .catch((err) => {
      dbOpeningPromise = null;
      dbInstance = null;
      console.warn('[DB] IndexedDB initialization failed, falling back to LocalStorage:', err);
      throw err;
    });

  return dbOpeningPromise;
}

// Arabic & English day names
const ARABIC_DAYS = [
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];

const ENGLISH_DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const PERSIAN_DAYS = [
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنج‌شنبه',
  'جمعه',
  'شنبه',
];

const KURDISH_DAYS = [
  'یەکشەممە',
  'دووشەممە',
  'سێشەممە',
  'چوارشەممە',
  'پێنجشەممە',
  'هەینی',
  'شەممە',
];

const TURKMEN_DAYS = [
  'یەکشەنبە',
  'دوشەنبە',
  'سیشەنبە',
  'چارشەنبە',
  'پەنشەنبە',
  'آنا',
  'شەنبە',
];

export function getTodayDateString(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getYesterdayDateString(d: Date = new Date()): string {
  const yesterday = new Date(d);
  yesterday.setDate(yesterday.getDate() - 1);
  return getTodayDateString(yesterday);
}

export function getDatesBetween(startDateStr: string, endDateStr: string): string[] {
  const dates: string[] = [];
  if (startDateStr > endDateStr) return dates;

  const current = parseDateStr(startDateStr);
  const end = parseDateStr(endDateStr);

  while (current <= end) {
    dates.push(getTodayDateString(current));
    current.setDate(current.getDate() + 1);
  }
  return dates;
}

export function formatCustomArabicDate(d: Date = new Date()): { dayName: string; formattedDateLabel: string } {
  const dayName = ARABIC_DAYS[d.getDay()];
  const year = d.getFullYear();
  const month = d.getMonth() + 1;
  const day = d.getDate();
  // Format: "الأحد 2025/8/1"
  const formattedDateLabel = `${dayName} ${year}/${month}/${day}`;
  return { dayName, formattedDateLabel };
}

export function formatCustomLocalizedDate(d: Date = new Date(), lang: 'ar' | 'en' | 'fa' | 'ku' | 'tk' = 'ar'): { dayName: string; formattedDateLabel: string } {
  let dayName = ARABIC_DAYS[d.getDay()];
  if (lang === 'en') {
    dayName = ENGLISH_DAYS[d.getDay()];
  } else if (lang === 'fa') {
    dayName = PERSIAN_DAYS[d.getDay()];
  } else if (lang === 'ku') {
    dayName = KURDISH_DAYS[d.getDay()];
  } else if (lang === 'tk') {
    dayName = TURKMEN_DAYS[d.getDay()];
  }
  const year = d.getFullYear();
  const month = d.getMonth() + 1;
  const day = d.getDate();
  const formattedDateLabel = `${dayName} ${year}/${month}/${day}`;
  return { dayName, formattedDateLabel };
}

export function parseDateStr(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function createDefaultDayRecord(dateStr: string): DayRecord {
  const d = parseDateStr(dateStr);
  const { dayName, formattedDateLabel } = formatCustomArabicDate(d);

  return {
    dateStr,
    dayName,
    formattedDateLabel,
    totalCalories: 0,
    meals: {
      breakfast: [],
      lunch: [],
      dinner: [],
      snack: [],
    },
    updatedAt: Date.now(),
  };
}

export async function getDayRecord(dateStr: string): Promise<DayRecord> {
  const lsRecord = safeLsGet<DayRecord | null>(`${LS_PREFIX_DAY}${dateStr}`, null);

  try {
    const db = await getDB();
    const existing = await withTimeout(db.get('day_records', dateStr));

    if (existing) {
      safeLsSet(`${LS_PREFIX_DAY}${dateStr}`, existing);
      recordDayInLsIndex(dateStr);
      return existing;
    }

    const initialRecord = lsRecord || createDefaultDayRecord(dateStr);
    await withTimeout(db.put('day_records', initialRecord));
    safeLsSet(`${LS_PREFIX_DAY}${dateStr}`, initialRecord);
    recordDayInLsIndex(dateStr);
    return initialRecord;
  } catch (err) {
    console.warn(`[DB] getDayRecord fallback for ${dateStr}:`, err);
    if (lsRecord) return lsRecord;
    const initialRecord = createDefaultDayRecord(dateStr);
    safeLsSet(`${LS_PREFIX_DAY}${dateStr}`, initialRecord);
    recordDayInLsIndex(dateStr);
    return initialRecord;
  }
}

function calculateTotalCalories(meals: DailyMealsState): number {
  let sum = 0;
  for (const cat of ['breakfast', 'lunch', 'dinner', 'snack'] as MealCategory[]) {
    for (const item of meals[cat] || []) {
      sum += item.calories || 0;
    }
  }
  return sum;
}

export async function addMealItem(meal: MealItem): Promise<DayRecord> {
  const dayRecord = await getDayRecord(meal.dateStr);
  const categoryList = dayRecord.meals[meal.category] || [];
  
  // check if update or new
  const index = categoryList.findIndex((i) => i.id === meal.id);
  if (index >= 0) {
    categoryList[index] = meal;
  } else {
    categoryList.push(meal);
  }

  dayRecord.meals[meal.category] = categoryList;

  // Remove meal with same ID from all other categories if it was moved
  const allCategories: MealCategory[] = ['breakfast', 'lunch', 'dinner', 'snack'];
  for (const cat of allCategories) {
    if (cat !== meal.category && dayRecord.meals[cat]) {
      dayRecord.meals[cat] = dayRecord.meals[cat].filter((i) => i.id !== meal.id);
    }
  }

  dayRecord.totalCalories = calculateTotalCalories(dayRecord.meals);
  dayRecord.updatedAt = Date.now();

  // Save to LocalStorage immediately for instant persistence
  safeLsSet(`${LS_PREFIX_DAY}${meal.dateStr}`, dayRecord);
  recordDayInLsIndex(meal.dateStr);

  try {
    const db = await getDB();
    await withTimeout(
      Promise.all([
        db.put('meal_items', meal),
        db.put('day_records', dayRecord),
      ])
    );
  } catch (err) {
    console.warn('[DB] Failed writing meal to IndexedDB; persisted to LocalStorage:', err);
  }

  invalidateHistoryCache();
  return dayRecord;
}

export async function removeMealItem(id: string, dateStr: string, category: MealCategory): Promise<DayRecord> {
  const dayRecord = await getDayRecord(dateStr);
  dayRecord.meals[category] = (dayRecord.meals[category] || []).filter((i) => i.id !== id);
  dayRecord.totalCalories = calculateTotalCalories(dayRecord.meals);
  dayRecord.updatedAt = Date.now();

  // Save to LocalStorage immediately
  safeLsSet(`${LS_PREFIX_DAY}${dateStr}`, dayRecord);

  try {
    const db = await getDB();
    await withTimeout(
      Promise.all([
        db.delete('meal_items', id),
        db.put('day_records', dayRecord),
      ])
    );
  } catch (err) {
    console.warn('[DB] Failed removing meal in IndexedDB; updated LocalStorage:', err);
  }

  invalidateHistoryCache();
  return dayRecord;
}

export async function updateMealItem(meal: MealItem): Promise<DayRecord> {
  return addMealItem(meal);
}

export async function saveFullDayRecord(
  dateStr: string,
  meals: DailyMealsState,
  removedItemIds: string[] = []
): Promise<DayRecord> {
  const existingRecord = await getDayRecord(dateStr);
  const totalCalories = calculateTotalCalories(meals);

  const updatedRecord: DayRecord = {
    ...existingRecord,
    dateStr,
    meals,
    totalCalories,
    updatedAt: Date.now(),
  };

  // 1. Immediately persist to LocalStorage
  safeLsSet(`${LS_PREFIX_DAY}${dateStr}`, updatedRecord);
  recordDayInLsIndex(dateStr);

  // 2. Persist transactionally to IndexedDB
  try {
    const db = await getDB();
    const tx = db.transaction(['day_records', 'meal_items'], 'readwrite');
    const dayStore = tx.objectStore('day_records');
    const itemStore = tx.objectStore('meal_items');

    const ops: Promise<any>[] = [dayStore.put(updatedRecord)];

    for (const id of removedItemIds) {
      ops.push(itemStore.delete(id));
    }

    for (const cat of ['breakfast', 'lunch', 'dinner', 'snack'] as MealCategory[]) {
      for (const item of meals[cat] || []) {
        ops.push(itemStore.put(item));
      }
    }

    await Promise.all(ops);
    await tx.done;
  } catch (err) {
    console.warn('[DB] Failed writing full day record to IndexedDB; persisted to LocalStorage:', err);
  }

  invalidateHistoryCache();
  return updatedRecord;
}

export function getDeletedDates(): string[] {
  return safeLsGet<string[]>(LS_DELETED_DATES, []);
}

export async function deleteDayRecord(dateStr: string): Promise<void> {
  // 1. Remove from LocalStorage
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.removeItem(`${LS_PREFIX_DAY}${dateStr}`);
    const daysIndex = safeLsGet<string[]>(LS_INDEX_DAYS, []);
    safeLsSet(LS_INDEX_DAYS, daysIndex.filter((d) => d !== dateStr));

    const deletedDates = safeLsGet<string[]>(LS_DELETED_DATES, []);
    if (!deletedDates.includes(dateStr)) {
      deletedDates.push(dateStr);
      safeLsSet(LS_DELETED_DATES, deletedDates);
    }
  }

  // 2. Remove from IndexedDB
  try {
    const db = await getDB();
    const tx = db.transaction(['day_records', 'meal_items'], 'readwrite');
    await tx.objectStore('day_records').delete(dateStr);

    const itemStore = tx.objectStore('meal_items');
    const dateIndex = itemStore.index('by-date');
    const items = await dateIndex.getAll(dateStr);
    for (const item of items) {
      await itemStore.delete(item.id);
    }

    await tx.done;
  } catch (err) {
    console.warn('[DB] Failed deleting day record from IndexedDB:', err);
  }

  invalidateHistoryCache();
}

export async function restoreDeletedDayRecord(record: DayRecord): Promise<void> {
  const dateStr = record.dateStr;

  // 1. Remove from deleted dates index
  if (typeof window !== 'undefined' && window.localStorage) {
    const deletedDates = safeLsGet<string[]>(LS_DELETED_DATES, []);
    safeLsSet(LS_DELETED_DATES, deletedDates.filter((d) => d !== dateStr));
  }

  // 2. Save full day record
  await saveFullDayRecord(dateStr, record.meals);
  invalidateHistoryCache();
}

export async function getHistoryRecords(forceRefresh = false): Promise<DayRecord[]> {
  const todayStr = getTodayDateString();

  if (!forceRefresh && historyMemoryCache && historyMemoryCache.todayStr === todayStr) {
    return historyMemoryCache.records;
  }

  if (!forceRefresh && historyInFlightPromise) {
    return historyInFlightPromise;
  }

  const runLoad = async (): Promise<DayRecord[]> => {
    const yesterdayStr = getYesterdayDateString();
    const recordsMap = new Map<string, DayRecord>();
    const deletedDates = getDeletedDates();
    const deletedDatesSet = new Set(deletedDates);
    let idbSucceeded = false;

    try {
      const db = await getDB();
      const allRecords = await withTimeout(db.getAll('day_records'), DB_BULK_TIMEOUT_MS, 'IDB bulk day_records read timed out');
      idbSucceeded = true;

      if (allRecords && allRecords.length > 0) {
        const indexToSync: string[] = [];
        for (const r of allRecords) {
          if (!r || !r.dateStr || deletedDatesSet.has(r.dateStr)) continue;
          recordsMap.set(r.dateStr, r);
          indexToSync.push(r.dateStr);
        }
        syncLsDaysIndexBatch(indexToSync);
      }
    } catch (err) {
      console.warn('[DB] Failed fetching history from IndexedDB, using LocalStorage index:', err);
    }

    // Fallback / merge with LocalStorage
    const dayKeys = safeLsGet<string[]>(LS_INDEX_DAYS, []);
    for (const dateStr of dayKeys) {
      if (deletedDatesSet.has(dateStr)) continue;
      if (!recordsMap.has(dateStr)) {
        const r = safeLsGet<DayRecord | null>(`${LS_PREFIX_DAY}${dateStr}`, null);
        if (r) recordsMap.set(dateStr, r);
      }
    }

    // Automatically backfill any days between the earliest recorded date and yesterday
    // so that days where the user recorded nothing are NOT lost from the table or history
    const firstActiveMeta = safeLsGet<string | null>(`${LS_PREFIX_META}first_active_date`, null);
    const pastDates = Array.from(recordsMap.keys()).filter((d) => d < todayStr && !deletedDatesSet.has(d));
    if (firstActiveMeta && firstActiveMeta < todayStr && !deletedDatesSet.has(firstActiveMeta)) {
      if (!recordsMap.has(firstActiveMeta)) {
        pastDates.push(firstActiveMeta);
      }
    }

    if (pastDates.length > 0) {
      pastDates.sort();
      const earliestDate = pastDates[0];
      const rangeDates = getDatesBetween(earliestDate, yesterdayStr);
      const newlyBackfilled: DayRecord[] = [];
      const newDatesForIndex: string[] = [];

      for (const dStr of rangeDates) {
        if (deletedDatesSet.has(dStr)) continue;
        if (!recordsMap.has(dStr)) {
          const defaultRec = createDefaultDayRecord(dStr);
          recordsMap.set(dStr, defaultRec);
          newlyBackfilled.push(defaultRec);
          newDatesForIndex.push(dStr);
        }
      }

      if (newlyBackfilled.length > 0) {
        syncLsDaysIndexBatch(newDatesForIndex);
        // Only write recent missing days to localStorage if IDB is available, preventing 5MB quota stalls
        const lsSlice = idbSucceeded ? newlyBackfilled.slice(-MAX_LS_CACHED_DAYS) : newlyBackfilled;
        for (const rec of lsSlice) {
          safeLsSet(`${LS_PREFIX_DAY}${rec.dateStr}`, rec);
        }

        try {
          const db = await getDB();
          const tx = db.transaction('day_records', 'readwrite');
          const store = tx.objectStore('day_records');
          await Promise.all(newlyBackfilled.map((rec) => store.put(rec)));
          await tx.done;
        } catch (e) {
          console.warn('[DB] Failed syncing backfilled missing days to IndexedDB:', e);
        }
      }
    }

    // History is strictly for past days that have ended (r.dateStr < todayStr)
    // We NEVER filter out days with 0 calories so empty days are properly shown!
    const result = Array.from(recordsMap.values())
      .filter((r) => r.dateStr < todayStr && !deletedDatesSet.has(r.dateStr))
      .sort((a, b) => (a.dateStr < b.dateStr ? 1 : -1));

    historyMemoryCache = { todayStr, records: result };
    return result;
  };

  historyInFlightPromise = runLoad().finally(() => {
    historyInFlightPromise = null;
  });

  return historyInFlightPromise;
}

export async function getPastHistoryRecords(): Promise<DayRecord[]> {
  return getHistoryRecords();
}

/**
 * Completely clears all food history, past records, and today's meals.
 * Resets the application to a pristine clean state with 0 calories.
 */
export async function clearAllFoodData(): Promise<DayRecord> {
  const todayStr = getTodayDateString();

  // 1. Clear IndexedDB stores (including meta date bounds so deleted history isn't backfilled)
  try {
    const db = await getDB();
    const tx = db.transaction(['day_records', 'meal_items', 'meta'], 'readwrite');
    await tx.objectStore('day_records').clear();
    await tx.objectStore('meal_items').clear();
    await tx.objectStore('meta').put({ key: 'first_active_date', val: todayStr });
    await tx.objectStore('meta').put({ key: 'last_active_date', val: todayStr });
    await tx.done;
  } catch (err) {
    console.warn('[DB] Failed to clear IndexedDB stores:', err);
  }

  // 2. Clear LocalStorage day records and indices
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const dayKeys = safeLsGet<string[]>(LS_INDEX_DAYS, []);
      for (const dateStr of dayKeys) {
        window.localStorage.removeItem(`${LS_PREFIX_DAY}${dateStr}`);
      }
      window.localStorage.removeItem(LS_INDEX_DAYS);
      window.localStorage.removeItem(LS_DELETED_DATES);

      // Clean any draft meals and cached days
      for (let i = window.localStorage.length - 1; i >= 0; i--) {
        const key = window.localStorage.key(i);
        if (key && (key.startsWith('akeel_meal_draft_') || key.startsWith('akeel_day_'))) {
          window.localStorage.removeItem(key);
        }
      }

      safeLsSet(`${LS_PREFIX_META}first_active_date`, todayStr);
      safeLsSet(`${LS_PREFIX_META}last_active_date`, todayStr);
    }
  } catch (err) {
    console.warn('[Storage] Error cleaning LocalStorage:', err);
  }

  // 3. Initialize clean today record
  const cleanTodayRecord = createDefaultDayRecord(todayStr);
  safeLsSet(`${LS_PREFIX_DAY}${todayStr}`, cleanTodayRecord);
  recordDayInLsIndex(todayStr);

  try {
    const db = await getDB();
    await withTimeout(db.put('day_records', cleanTodayRecord));
  } catch (err) {
    console.warn('[DB] Failed saving clean today record in IndexedDB:', err);
  }

  invalidateHistoryCache();
  return cleanTodayRecord;
}

export interface BackupCategoryStats {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  count: number;
}

export interface BackupDailyTableRow {
  dateStr: string;
  dayName: string;
  formattedDateLabel: string;
  totalCalories: number;
  macros: MacroNutrients;
  mealsCount: number;
  categories: Record<MealCategory, BackupCategoryStats>;
}

export interface BackupPeriodSummary {
  daysCount: number;
  totalCalories: number;
  averageCalories: number;
  totalMacros: MacroNutrients;
  averageMacros: MacroNutrients;
}

export interface CompleteAkeelBackup {
  version: string;
  app: string;
  exportedAt: string;
  todayDateStr: string;
  dayRecords: Array<DayRecord & { totalMacros?: MacroNutrients }>;
  mealItems: MealItem[];
  currentDayRecord: DayRecord & { totalMacros?: MacroNutrients };
  savedMeals?: SavedMeal[];
  goals?: UserGoal[];
  chartsAndTables?: {
    dailyTable: BackupDailyTableRow[];
    weeklySummary: BackupPeriodSummary;
    monthlySummary: BackupPeriodSummary;
  };
  meta?: {
    firstActiveDate?: string | null;
    lastActiveDate?: string | null;
    deletedDates?: string[];
    lastGoalAuditDate?: string | null;
    skipPastDateEditConfirm?: boolean;
  };
}

function summarizeDayMacrosAndCategories(meals: DailyMealsState): {
  totalCalories: number;
  totalMacros: MacroNutrients;
  mealsCount: number;
  categories: Record<MealCategory, BackupCategoryStats>;
} {
  const categories: Record<MealCategory, BackupCategoryStats> = {
    breakfast: { calories: 0, protein: 0, carbs: 0, fat: 0, count: 0 },
    lunch: { calories: 0, protein: 0, carbs: 0, fat: 0, count: 0 },
    dinner: { calories: 0, protein: 0, carbs: 0, fat: 0, count: 0 },
    snack: { calories: 0, protein: 0, carbs: 0, fat: 0, count: 0 },
  };

  let totalCalories = 0;
  let totalProtein = 0;
  let totalCarbs = 0;
  let totalFat = 0;
  let mealsCount = 0;

  for (const cat of ['breakfast', 'lunch', 'dinner', 'snack'] as MealCategory[]) {
    const list = Array.isArray(meals?.[cat]) ? meals[cat] : [];
    for (const item of list) {
      const cal = Math.round(Number(item?.calories) || 0);
      const p = Math.round(Number(item?.nutrients?.protein) || 0);
      const c = Math.round(Number(item?.nutrients?.carbs) || 0);
      const f = Math.round(Number(item?.nutrients?.fat) || 0);
      categories[cat].calories += cal;
      categories[cat].protein += p;
      categories[cat].carbs += c;
      categories[cat].fat += f;
      categories[cat].count += 1;
      totalCalories += cal;
      totalProtein += p;
      totalCarbs += c;
      totalFat += f;
      mealsCount += 1;
    }
  }

  return {
    totalCalories,
    totalMacros: { protein: totalProtein, carbs: totalCarbs, fat: totalFat },
    mealsCount,
    categories,
  };
}

function buildPeriodSummary(rows: BackupDailyTableRow[]): BackupPeriodSummary {
  const daysCount = rows.length;
  if (daysCount === 0) {
    return {
      daysCount: 0,
      totalCalories: 0,
      averageCalories: 0,
      totalMacros: { protein: 0, carbs: 0, fat: 0 },
      averageMacros: { protein: 0, carbs: 0, fat: 0 },
    };
  }

  let totalCalories = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  for (const row of rows) {
    totalCalories += row.totalCalories;
    protein += row.macros.protein;
    carbs += row.macros.carbs;
    fat += row.macros.fat;
  }

  return {
    daysCount,
    totalCalories,
    averageCalories: Math.round(totalCalories / daysCount),
    totalMacros: { protein, carbs, fat },
    averageMacros: {
      protein: Math.round(protein / daysCount),
      carbs: Math.round(carbs / daysCount),
      fat: Math.round(fat / daysCount),
    },
  };
}

/**
 * Gathers complete food history, current day data, calories, macros, dates,
 * weekly/monthly chart tables, saved meals, user goals, notes, and photos for backup.
 */
export async function getCompleteBackupData(): Promise<CompleteAkeelBackup> {
  const todayStr = getTodayDateString();
  const currentDay = await getDayRecord(todayStr);

  // Trigger full history backfill so every past day in the timeline is included
  const historyRecords = await getHistoryRecords();

  const recordsMap = new Map<string, DayRecord>();
  const mealItemsMap = new Map<string, MealItem>();

  try {
    const db = await getDB();
    const [dbRecords, dbItems] = await Promise.all([
      withTimeout(db.getAll('day_records'), DB_BULK_TIMEOUT_MS, 'IDB bulk backup day_records timed out'),
      withTimeout(db.getAll('meal_items'), DB_BULK_TIMEOUT_MS, 'IDB bulk backup meal_items timed out'),
    ]);
    for (const r of dbRecords) {
      if (r && r.dateStr) recordsMap.set(r.dateStr, r);
    }
    for (const item of dbItems) {
      if (item && item.id) mealItemsMap.set(item.id, item);
    }
  } catch (err) {
    console.warn('[DB] Fallback gathering backup from LocalStorage:', err);
  }

  // Merge backfilled history & LocalStorage records
  for (const hRec of historyRecords) {
    if (hRec && hRec.dateStr && !recordsMap.has(hRec.dateStr)) {
      recordsMap.set(hRec.dateStr, hRec);
    }
  }

  const dayKeys = safeLsGet<string[]>(LS_INDEX_DAYS, []);
  for (const dateStr of dayKeys) {
    if (!recordsMap.has(dateStr)) {
      const r = safeLsGet<DayRecord | null>(`${LS_PREFIX_DAY}${dateStr}`, null);
      if (r) recordsMap.set(dateStr, r);
    }
  }

  if (currentDay && !recordsMap.has(todayStr)) {
    recordsMap.set(todayStr, currentDay);
  }

  // Reconcile MealItems from all DayRecords (preserving full images when available in IndexedDB)
  const enrichedDayRecords: Array<DayRecord & { totalMacros?: MacroNutrients }> = [];
  const dailyTable: BackupDailyTableRow[] = [];

  const sortedDates = Array.from(recordsMap.keys()).sort();
  for (const dateStr of sortedDates) {
    const rawRec = recordsMap.get(dateStr)!;
    const normalizedMeals: DailyMealsState = {
      breakfast: [],
      lunch: [],
      dinner: [],
      snack: [],
    };

    for (const cat of ['breakfast', 'lunch', 'dinner', 'snack'] as MealCategory[]) {
      const list = Array.isArray(rawRec.meals?.[cat]) ? rawRec.meals[cat] : [];
      for (const item of list) {
        if (!item) continue;
        const dbFullItem = item.id ? mealItemsMap.get(item.id) : undefined;
        const mergedItem: MealItem = {
          ...item,
          images:
            Array.isArray(item.images) && item.images.length > 0
              ? item.images
              : dbFullItem?.images || [],
        };
        normalizedMeals[cat].push(mergedItem);
        if (mergedItem.id) {
          mealItemsMap.set(mergedItem.id, mergedItem);
        }
      }
    }

    const stats = summarizeDayMacrosAndCategories(normalizedMeals);
    const resolvedCalories =
      stats.mealsCount > 0 ? stats.totalCalories : Math.round(rawRec.totalCalories || 0);

    const enrichedRecord: DayRecord & { totalMacros?: MacroNutrients } = {
      ...rawRec,
      dateStr,
      meals: normalizedMeals,
      totalCalories: resolvedCalories,
      totalMacros: stats.totalMacros,
    };

    enrichedDayRecords.push(enrichedRecord);
    dailyTable.push({
      dateStr,
      dayName: rawRec.dayName,
      formattedDateLabel: rawRec.formattedDateLabel,
      totalCalories: resolvedCalories,
      macros: stats.totalMacros,
      mealsCount: stats.mealsCount,
      categories: stats.categories,
    });
  }

  const pastTableRows = dailyTable.filter((row) => row.dateStr < todayStr);
  const weeklySummary = buildPeriodSummary(pastTableRows.slice(-7));
  const monthlySummary = buildPeriodSummary(pastTableRows.slice(-30));

  const enrichedCurrentDay =
    enrichedDayRecords.find((r) => r.dateStr === todayStr) || {
      ...currentDay,
      totalMacros: summarizeDayMacrosAndCategories(currentDay.meals).totalMacros,
    };

  const savedMeals = getSavedMeals();
  const goals = getSavedGoals();
  const deletedDates = getDeletedDates();

  let firstActiveDate = safeLsGet<string | null>(`${LS_PREFIX_META}first_active_date`, null);
  let lastActiveDate = safeLsGet<string | null>(`${LS_PREFIX_META}last_active_date`, null);
  try {
    const db = await getDB();
    const firstMeta = await withTimeout(db.get('meta', 'first_active_date'));
    const lastMeta = await withTimeout(db.get('meta', 'last_active_date'));
    if (firstMeta?.val) firstActiveDate = firstMeta.val;
    if (lastMeta?.val) lastActiveDate = lastMeta.val;
  } catch {
    // ignore
  }

  const lastGoalAuditDate =
    typeof window !== 'undefined' && window.localStorage
      ? window.localStorage.getItem('akeel_last_goal_audit_date')
      : null;
  const skipPastDateEditConfirm =
    typeof window !== 'undefined' &&
    window.localStorage &&
    window.localStorage.getItem('akeel_skip_past_date_edit_confirm') === 'true';

  return {
    version: '2.0',
    app: 'akeel',
    exportedAt: new Date().toISOString(),
    todayDateStr: todayStr,
    dayRecords: enrichedDayRecords,
    mealItems: Array.from(mealItemsMap.values()),
    currentDayRecord: enrichedCurrentDay,
    savedMeals,
    goals,
    chartsAndTables: {
      dailyTable,
      weeklySummary,
      monthlySummary,
    },
    meta: {
      firstActiveDate: firstActiveDate || (sortedDates[0] ?? todayStr),
      lastActiveDate: lastActiveDate || todayStr,
      deletedDates,
      lastGoalAuditDate,
      skipPastDateEditConfirm,
    },
  };
}

/**
 * Restores complete food history, calories, macros, dates, chart tables,
 * saved meals, goals, and metadata from an imported backup file.
 * Replaces the current history smoothly with the imported data.
 */
export async function restoreCompleteBackupData(backup: CompleteAkeelBackup): Promise<DayRecord> {
  if (
    !backup ||
    (!Array.isArray(backup.dayRecords) &&
      !Array.isArray(backup.savedMeals) &&
      !backup.currentDayRecord)
  ) {
    throw new Error('INVALID_BACKUP_STRUCTURE');
  }

  const todayStr = getTodayDateString();

  // 1. Clear existing food records
  await clearAllFoodData();

  // 2. Reconcile all DayRecords + MealItems + Charts/Tables dates
  const recordsMap = new Map<string, DayRecord>();
  const mealItemsMap = new Map<string, MealItem>();

  if (Array.isArray(backup.mealItems)) {
    for (const item of backup.mealItems) {
      if (item && item.id) {
        mealItemsMap.set(item.id, item);
      }
    }
  }

  const rawRecords: DayRecord[] = Array.isArray(backup.dayRecords) ? [...backup.dayRecords] : [];
  if (backup.currentDayRecord && backup.currentDayRecord.dateStr) {
    const idx = rawRecords.findIndex((r) => r.dateStr === backup.currentDayRecord.dateStr);
    if (idx === -1) {
      rawRecords.push(backup.currentDayRecord);
    }
  }

  for (const rawRec of rawRecords) {
    if (!rawRec || !rawRec.dateStr) continue;
    const baseRec = createDefaultDayRecord(rawRec.dateStr);
    const normalizedMeals: DailyMealsState = {
      breakfast: Array.isArray(rawRec.meals?.breakfast) ? [...rawRec.meals.breakfast] : [],
      lunch: Array.isArray(rawRec.meals?.lunch) ? [...rawRec.meals.lunch] : [],
      dinner: Array.isArray(rawRec.meals?.dinner) ? [...rawRec.meals.dinner] : [],
      snack: Array.isArray(rawRec.meals?.snack) ? [...rawRec.meals.snack] : [],
    };

    const existingIdsInDay = new Set<string>();
    for (const cat of ['breakfast', 'lunch', 'dinner', 'snack'] as MealCategory[]) {
      normalizedMeals[cat] = normalizedMeals[cat].map((m) => {
        if (m?.id) existingIdsInDay.add(m.id);
        const fullItem = m?.id ? mealItemsMap.get(m.id) : undefined;
        const merged: MealItem = {
          ...m,
          images:
            Array.isArray(m.images) && m.images.length > 0 ? m.images : fullItem?.images || [],
        };
        if (merged.id) mealItemsMap.set(merged.id, merged);
        return merged;
      });
    }

    // Also include any orphaned MealItems belonging to this dateStr
    for (const item of mealItemsMap.values()) {
      if (item.dateStr === rawRec.dateStr && !existingIdsInDay.has(item.id)) {
        const targetCat: MealCategory =
          item.category === 'breakfast' ||
          item.category === 'lunch' ||
          item.category === 'dinner' ||
          item.category === 'snack'
            ? item.category
            : 'snack';
        normalizedMeals[targetCat].push(item);
        existingIdsInDay.add(item.id);
      }
    }

    const stats = summarizeDayMacrosAndCategories(normalizedMeals);
    const resolvedCalories =
      stats.mealsCount > 0 ? stats.totalCalories : Math.round(rawRec.totalCalories || 0);

    recordsMap.set(rawRec.dateStr, {
      dateStr: rawRec.dateStr,
      dayName: rawRec.dayName || baseRec.dayName,
      formattedDateLabel: rawRec.formattedDateLabel || baseRec.formattedDateLabel,
      totalCalories: resolvedCalories,
      meals: normalizedMeals,
      updatedAt: rawRec.updatedAt || Date.now(),
    });
  }

  // Ensure any extra MealItems whose date wasn't in dayRecords get a DayRecord
  for (const item of mealItemsMap.values()) {
    if (!item || !item.dateStr) continue;
    if (!recordsMap.has(item.dateStr)) {
      const created = createDefaultDayRecord(item.dateStr);
      const cat: MealCategory =
        item.category === 'breakfast' ||
        item.category === 'lunch' ||
        item.category === 'dinner' ||
        item.category === 'snack'
          ? item.category
          : 'snack';
      created.meals[cat].push(item);
      created.totalCalories = calculateTotalCalories(created.meals);
      recordsMap.set(item.dateStr, created);
    }
  }

  // Ensure any date present in chartsAndTables.dailyTable is represented
  if (backup.chartsAndTables?.dailyTable && Array.isArray(backup.chartsAndTables.dailyTable)) {
    for (const row of backup.chartsAndTables.dailyTable) {
      if (row && row.dateStr && !recordsMap.has(row.dateStr)) {
        const created = createDefaultDayRecord(row.dateStr);
        created.dayName = row.dayName || created.dayName;
        created.formattedDateLabel = row.formattedDateLabel || created.formattedDateLabel;
        created.totalCalories = Math.round(row.totalCalories || 0);
        recordsMap.set(row.dateStr, created);
      }
    }
  }

  const allRestoredRecords = Array.from(recordsMap.values());
  const allRestoredItems = Array.from(mealItemsMap.values());

  // Compute earliest active date so charts & history span the restored timeline seamlessly
  const deletedDates = Array.isArray(backup.meta?.deletedDates) ? backup.meta.deletedDates : [];
  const allRestoredDates = allRestoredRecords
    .map((r) => r.dateStr)
    .filter((d) => Boolean(d) && !deletedDates.includes(d))
    .sort();
  const earliestRestoredDate =
    backup.meta?.firstActiveDate && allRestoredDates[0]
      ? backup.meta.firstActiveDate < allRestoredDates[0]
        ? backup.meta.firstActiveDate
        : allRestoredDates[0]
      : backup.meta?.firstActiveDate || allRestoredDates[0] || todayStr;

  // 3. Persist restored DayRecords, MealItems, and Meta to IndexedDB + LocalStorage
  const recentRecordsForLs = [...allRestoredRecords]
    .sort((a, b) => (a.dateStr < b.dateStr ? 1 : -1))
    .slice(0, MAX_LS_CACHED_DAYS);

  let idbRestoredOk = false;
  try {
    const db = await getDB();
    const tx = db.transaction(['day_records', 'meal_items', 'meta'], 'readwrite');
    const dayStore = tx.objectStore('day_records');
    const itemStore = tx.objectStore('meal_items');
    const metaStore = tx.objectStore('meta');

    await Promise.all([
      ...allRestoredRecords.map((record) => dayStore.put(record)),
      ...allRestoredItems.map((item) => itemStore.put(item)),
      metaStore.put({ key: 'first_active_date', val: earliestRestoredDate }),
      metaStore.put({ key: 'last_active_date', val: todayStr }),
    ]);

    await tx.done;
    idbRestoredOk = true;
  } catch (err) {
    console.warn('[DB] Restoring to IndexedDB failed, writing to LocalStorage:', err);
  }

  syncLsDaysIndexBatch(allRestoredRecords.map((r) => r.dateStr));
  for (const record of idbRestoredOk ? recentRecordsForLs : allRestoredRecords) {
    safeLsSet(`${LS_PREFIX_DAY}${record.dateStr}`, record);
  }

  if (typeof window !== 'undefined' && window.localStorage) {
    safeLsSet(LS_DELETED_DATES, deletedDates);
    safeLsSet(`${LS_PREFIX_META}first_active_date`, earliestRestoredDate);
    safeLsSet(`${LS_PREFIX_META}last_active_date`, todayStr);
    window.localStorage.setItem('akeel_last_goal_audit_date', todayStr);
    if (typeof backup.meta?.skipPastDateEditConfirm === 'boolean') {
      window.localStorage.setItem(
        'akeel_skip_past_date_edit_confirm',
        String(backup.meta.skipPastDateEditConfirm)
      );
    }
  }

  // 4. Restore Saved Meals (وجباتي المحفوظة)
  if (Array.isArray(backup.savedMeals)) {
    saveMealsList(backup.savedMeals);
  }

  // 5. Restore User Goals (الأهداف)
  if (Array.isArray(backup.goals)) {
    saveGoals(backup.goals);
  }

  // 6. Notify any open UI listeners & return today's restored or initialized record
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('akeel_backup_restored'));
  }

  const restoredToday = await getDayRecord(todayStr);
  return restoredToday;
}

// Check and perform midnight rollover
export async function checkMidnightRollover(): Promise<{ rolledOver: boolean; currentDay: DayRecord }> {
  const todayStr = getTodayDateString();
  const yesterdayStr = getYesterdayDateString();

  let firstActiveDate = safeLsGet<string | null>(`${LS_PREFIX_META}first_active_date`, null);
  if (!firstActiveDate) {
    safeLsSet(`${LS_PREFIX_META}first_active_date`, todayStr);
    try {
      const db = await getDB();
      await withTimeout(db.put('meta', { key: 'first_active_date', val: todayStr }));
    } catch {
      // ignore
    }
  }

  let lastActiveDateStr = safeLsGet<string | null>(`${LS_PREFIX_META}last_active_date`, null);
  let rolledOver = false;

  try {
    const db = await getDB();
    const lastActiveMeta = await withTimeout(db.get('meta', 'last_active_date'));
    if (lastActiveMeta?.val) {
      lastActiveDateStr = lastActiveMeta.val;
    }

    if (lastActiveDateStr && lastActiveDateStr !== todayStr) {
      // Backfill any intermediate days between lastActiveDateStr and yesterdayStr
      const intermediateDays = getDatesBetween(lastActiveDateStr, yesterdayStr);
      for (const dStr of intermediateDays) {
        const existing = await withTimeout(db.get('day_records', dStr)).catch(() => null);
        if (!existing) {
          const emptyDay = createDefaultDayRecord(dStr);
          await withTimeout(db.put('day_records', emptyDay)).catch(() => null);
          safeLsSet(`${LS_PREFIX_DAY}${dStr}`, emptyDay);
          recordDayInLsIndex(dStr);
        } else {
          existing.totalCalories = calculateTotalCalories(existing.meals);
          existing.updatedAt = Date.now();
          await withTimeout(db.put('day_records', existing)).catch(() => null);
          safeLsSet(`${LS_PREFIX_DAY}${dStr}`, existing);
        }
      }
      rolledOver = true;
    }

    await withTimeout(db.put('meta', { key: 'last_active_date', val: todayStr }));
  } catch (err) {
    console.warn('[DB] checkMidnightRollover non-critical IndexedDB error:', err);
    if (lastActiveDateStr && lastActiveDateStr !== todayStr) {
      rolledOver = true;
    }
  }

  safeLsSet(`${LS_PREFIX_META}last_active_date`, todayStr);
  if (rolledOver) {
    invalidateHistoryCache();
  }
  const currentDay = await getDayRecord(todayStr);
  return { rolledOver, currentDay };
}
