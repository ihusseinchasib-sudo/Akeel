import { addDaysISO, formatDateToISO, getTodayISO } from './date';
import type { UserGoal } from '../services/goalsService';
import type { DayRecord } from '../types';

export type DayBoxClass = 'day-box--empty' | 'day-box' | 'day-box--active' | 'day-box--failed';

export type FlameIconState = 'logs' | 'flame' | 'ash';

export type FlameIconClass = 'streak-icon--logs' | 'streak-icon--flame' | 'streak-icon--ash';

export interface DayGoalCheck {
  completed: boolean;
}

export type DayChecksByDateMap = Record<string, DayGoalCheck[]>;

export interface DayEvaluationResult {
  date: string;
  boxClass: DayBoxClass;
  hasGoals: boolean;
  allCompleted: boolean;
  isEnded: boolean;
  isFrozen: boolean;
}

export interface StreakComputationResult {
  streakCount: number;
  streakText: string;
  flameState: FlameIconState;
  flameClass: FlameIconClass;
  hasEverRegistered: boolean;
  hasEverCompleted: boolean;
  isProtected: boolean;
}

/**
 * Normalizes a collection of frozen ISO dates into a fast lookup Set.
 */
function toFrozenSet(frozenDates: ReadonlySet<string> | string[]): ReadonlySet<string> {
  return frozenDates instanceof Set ? frozenDates : new Set(frozenDates);
}

/**
 * Evaluates whether an Akeel nutrition goal was achieved in a given DayRecord.
 */
function isNutritionGoalAchieved(goal: UserGoal, record: DayRecord): boolean {
  if (!record || record.totalCalories <= 0) {
    return false;
  }

  const meals = record.meals || { breakfast: [], lunch: [], dinner: [], snack: [] };
  const allItems = [
    ...(meals.breakfast || []),
    ...(meals.lunch || []),
    ...(meals.dinner || []),
    ...(meals.snack || []),
  ];

  let protein = 0;
  let carbs = 0;
  let fat = 0;
  for (const item of allItems) {
    if (item.nutrients) {
      protein += item.nutrients.protein || 0;
      carbs += item.nutrients.carbs || 0;
      fat += item.nutrients.fat || 0;
    }
  }

  switch (goal.type) {
    case 'calories':
      return (
        record.totalCalories >= goal.targetValue * 0.85 &&
        record.totalCalories <= goal.targetValue * 1.15
      );
    case 'protein':
      return protein >= goal.targetValue;
    case 'carbs':
      return carbs >= goal.targetValue * 0.85;
    case 'fat':
      return fat >= goal.targetValue * 0.85;
  }
}

/**
 * Pure engine evaluating daily boxes, consecutive streaks, freeze protection, and the three Flame states.
 */
export class StreakEngine {
  /**
   * Maps Akeel's existing UserGoal list and meal DayRecords into daily completion checks for streak evaluation.
   */
  public static buildMapFromNutritionData(
    dates: string[],
    nutritionGoals: UserGoal[],
    recordsByDate: Map<string, DayRecord>,
    todayISO: string = getTodayISO()
  ): DayChecksByDateMap {
    const result: DayChecksByDateMap = {};
    if (nutritionGoals.length === 0) {
      return result;
    }

    const candidateDates = new Set<string>(dates);
    for (const recDate of recordsByDate.keys()) {
      candidateDates.add(recDate);
    }

    for (const dateISO of candidateDates) {
      if (dateISO > todayISO) continue;

      const eligibleGoals = nutritionGoals.filter((g) => {
        let goalStartDate = g.createdDateStr;
        if (!goalStartDate && typeof g.createdAt === 'number' && Number.isFinite(g.createdAt)) {
          const parsedDate = new Date(g.createdAt);
          if (!Number.isNaN(parsedDate.getTime())) {
            goalStartDate = formatDateToISO(parsedDate);
          }
        }
        return !goalStartDate || goalStartDate <= dateISO;
      });
      if (eligibleGoals.length === 0) continue;

      const record = recordsByDate.get(dateISO);
      const hasLoggedMeals = Boolean(record && record.totalCalories > 0);

      // Leave today empty until the user actually logs meals for today.
      if (!hasLoggedMeals && dateISO >= todayISO) {
        continue;
      }

      result[dateISO] = eligibleGoals.map((goal) => ({
        completed: record ? isNutritionGoalAchieved(goal, record) : false,
      }));
    }

    return result;
  }

  /**
   * Evaluates a single day's box CSS class according to completion, freeze protection, and whether the day has ended.
   */
  public static evaluateDay(
    dateISO: string,
    checks: DayGoalCheck[],
    todayISO: string = getTodayISO(),
    frozenDates: ReadonlySet<string> | string[] = []
  ): DayEvaluationResult {
    const frozenSet = toFrozenSet(frozenDates);
    const isFrozen = frozenSet.has(dateISO);
    const isEnded = dateISO < todayISO;
    const hasGoals = checks.length > 0;
    const allCompleted = hasGoals && checks.every((item) => item.completed);

    if (allCompleted) {
      return {
        date: dateISO,
        boxClass: 'day-box--active',
        hasGoals: true,
        allCompleted: true,
        isEnded,
        isFrozen,
      };
    }

    // Freeze protection prevents an ended or missed day from turning into day-box--failed.
    if (isFrozen) {
      // [PART 4 HOOK]: SpiderWeb protection/recovery state can combine with frozen day metadata here.
      return {
        date: dateISO,
        boxClass: 'day-box',
        hasGoals,
        allCompleted: false,
        isEnded,
        isFrozen: true,
      };
    }

    if (!hasGoals) {
      return {
        date: dateISO,
        boxClass: 'day-box--empty',
        hasGoals: false,
        allCompleted: false,
        isEnded,
        isFrozen: false,
      };
    }

    if (isEnded) {
      return {
        date: dateISO,
        boxClass: 'day-box--failed',
        hasGoals: true,
        allCompleted: false,
        isEnded: true,
        isFrozen: false,
      };
    }

    return {
      date: dateISO,
      boxClass: 'day-box',
      hasGoals: true,
      allCompleted: false,
      isEnded: false,
      isFrozen: false,
    };
  }

  /**
   * Formats the consecutive streak text shown next to .streak-number.
   */
  public static formatStreakText(streakCount: number, locale: 'ar' | 'en' = 'ar'): string {
    if (locale === 'en') {
      return `${streakCount} consecutive flames!`;
    }
    return `${streakCount} شعلات متتابعة!`;
  }

  /**
   * Computes consecutive active streak days (bridging frozen days) and selects the Flame icon state.
   */
  public static computeStreak(
    checksByDate: DayChecksByDateMap,
    todayISO: string = getTodayISO(),
    locale: 'ar' | 'en' = 'ar',
    frozenDates: ReadonlySet<string> | string[] = []
  ): StreakComputationResult {
    const frozenSet = toFrozenSet(frozenDates);

    const recordedDates = Object.keys(checksByDate)
      .filter((dateISO) => dateISO <= todayISO && (checksByDate[dateISO]?.length ?? 0) > 0)
      .sort((a, b) => (a > b ? -1 : a < b ? 1 : 0));

    let hasEverRegistered = false;
    let hasEverCompleted = false;

    for (const dateISO of recordedDates) {
      const checks = checksByDate[dateISO] ?? [];
      if (checks.length > 0) {
        hasEverRegistered = true;
      }
      const evaluation = StreakEngine.evaluateDay(dateISO, checks, todayISO, frozenSet);
      if (evaluation.boxClass === 'day-box--active') {
        hasEverCompleted = true;
      }
    }

    const todayChecks = checksByDate[todayISO] ?? [];
    const todayEval = StreakEngine.evaluateDay(todayISO, todayChecks, todayISO, frozenSet);

    let streakCount = 0;
    let isProtected = todayEval.isFrozen;

    // Start from today if completed, otherwise yesterday while today is still open.
    let cursorISO = todayEval.boxClass === 'day-box--active' ? todayISO : addDaysISO(todayISO, -1);

    // [PART 4 HOOK]: SpiderWeb idle-day detection and freeze-to-clear-web recovery will hook into this chronological scan.
    const earliestDate = recordedDates[recordedDates.length - 1];

    while (earliestDate && cursorISO >= earliestDate) {
      const dayChecks = checksByDate[cursorISO] ?? [];
      const evalResult = StreakEngine.evaluateDay(cursorISO, dayChecks, todayISO, frozenSet);

      if (evalResult.boxClass === 'day-box--active') {
        streakCount += 1;
        cursorISO = addDaysISO(cursorISO, -1);
        continue;
      }

      if (evalResult.isFrozen) {
        // Frozen day protects the streak from resetting to 0 and bridges across without incrementing.
        isProtected = true;
        cursorISO = addDaysISO(cursorISO, -1);
        continue;
      }

      // Any non-frozen, non-completed past day breaks the streak back to 0.
      break;
    }

    const flameState: FlameIconState =
      streakCount > 0 ? 'flame' : hasEverCompleted ? 'ash' : 'logs';

    const flameClass: FlameIconClass =
      flameState === 'flame'
        ? 'streak-icon--flame'
        : flameState === 'ash'
        ? 'streak-icon--ash'
        : 'streak-icon--logs';

    return {
      streakCount,
      streakText: StreakEngine.formatStreakText(streakCount, locale),
      flameState,
      flameClass,
      hasEverRegistered,
      hasEverCompleted,
      isProtected,
    };
  }
}
