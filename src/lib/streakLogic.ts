import type { Day, DayStatus } from '../types/day';
import type { UserState } from '../types/user';
import type { Week } from '../types/week';
import { addDaysISO, daysBetween, getDayOfWeekFromISO, getTodayISO, getWeekRange } from './date';

/**
 * Creates an empty Day object for a given ISO date string.
 */
export function createEmptyDay(date: string): Day {
  return {
    date,
    dayOfWeek: getDayOfWeekFromISO(date),
    goals: [],
    status: 'idle',
    isFrozen: false,
  };
}

/**
 * Builds a 7-day Week starting at startDate, preserving any matching existing days.
 */
export function createWeekFromStart(startDate: string, existingDays: Day[] = []): Week {
  const byDate = new Map<string, Day>();
  for (const day of existingDays) {
    byDate.set(day.date, day);
  }

  const days: Day[] = [];
  for (let i = 0; i < 7; i++) {
    const date = addDaysISO(startDate, i);
    const existing = byDate.get(date);
    if (existing) {
      days.push({
        ...existing,
        dayOfWeek: getDayOfWeekFromISO(date),
      });
    } else {
      days.push(createEmptyDay(date));
    }
  }

  return {
    startDate,
    days,
  };
}

/**
 * Creates the initial UserState for a new user.
 */
export function createInitialUserState(locale: 'ar' | 'en' = 'ar'): UserState {
  return {
    locale,
    streakCount: 0,
    longestStreak: 0,
    lastCompletedDate: null,
    firstActiveDate: null,
    freezeCount: 0,
    totalFlamesEarned: 0,
    firstCompletionFreezeAwarded: false,
  };
}

/**
 * Computes the effective DayStatus based on goals and current date.
 */
export function computeDayStatus(day: Day, todayISO: string = getTodayISO()): DayStatus {
  if (day.goals.length === 0) {
    return 'idle';
  }
  if (day.goals.every((goal) => goal.completed)) {
    return 'completed';
  }
  if (day.date < todayISO) {
    return 'failed';
  }
  return 'active';
}

/**
 * Resolves the effective status of a Day while keeping explicit failed/completed markers consistent.
 */
function resolveDayStatus(day: Day, todayISO: string): DayStatus {
  if (day.goals.length > 0) {
    return computeDayStatus(day, todayISO);
  }
  if (day.status === 'failed' || day.status === 'completed') {
    return day.status;
  }
  return 'idle';
}

/**
 * Traces consecutive completed days backward from today to compute the active streak count.
 */
export function recomputeStreak(
  user: UserState,
  week: Week,
  todayISO: string = getTodayISO()
): number {
  const daysUpToToday = week.days
    .filter((day) => day.date <= todayISO)
    .sort((a, b) => (a.date > b.date ? -1 : a.date < b.date ? 1 : 0));

  if (daysUpToToday.length === 0) {
    return 0;
  }

  let weekStreakCount = 0;
  let hitBreak = false;

  for (const day of daysUpToToday) {
    const status = resolveDayStatus(day, todayISO);
    const isToday = day.date === todayISO;

    if (status === 'completed') {
      weekStreakCount += 1;
      continue;
    }

    if (isToday && (status === 'active' || status === 'idle')) {
      // Today is still in progress and has not failed yet; keep checking earlier days.
      continue;
    }

    if (day.isFrozen) {
      // A frozen day bridges the streak without incrementing or breaking it.
      continue;
    }

    // Any non-frozen missed/failed or past idle day breaks the streak chain.
    hitBreak = true;
    break;
  }

  // First-ever completion case: no prior active date and today was just completed.
  if (user.firstActiveDate === null) {
    return weekStreakCount;
  }

  if (hitBreak) {
    return weekStreakCount;
  }

  // No break occurred inside the current week; check if a pre-week streak connects cleanly.
  if (user.lastCompletedDate === null || user.streakCount <= 0) {
    return weekStreakCount;
  }

  if (user.lastCompletedDate < week.startDate) {
    const gap = daysBetween(user.lastCompletedDate, week.startDate);
    if (gap === 1) {
      return user.streakCount + weekStreakCount;
    }
    return weekStreakCount;
  }

  // lastCompletedDate is inside the current week; avoid double-counting days already in week.days.
  const completedUpToLast = daysUpToToday.filter(
    (d) => d.date <= (user.lastCompletedDate ?? '') && resolveDayStatus(d, todayISO) === 'completed'
  ).length;
  const carriedPreWeek = Math.max(0, user.streakCount - completedUpToLast);
  return carriedPreWeek + weekStreakCount;
}

/**
 * Awards 1 freeze item once when the user completes all goals for their very first day.
 */
export function awardFreezeIfFirstCompletion(
  user: UserState,
  day: Day,
  todayISO: string = getTodayISO()
): UserState {
  const status = resolveDayStatus(day, todayISO);
  const isFirstEverCompletion =
    status === 'completed' &&
    !user.firstCompletionFreezeAwarded &&
    (user.firstActiveDate === null || user.lastCompletedDate === null || user.totalFlamesEarned === 0);

  if (!isFirstEverCompletion) {
    return user;
  }

  return {
    ...user,
    freezeCount: user.freezeCount + 1,
    firstCompletionFreezeAwarded: true,
  };
}

/**
 * Resets streakCount to 0 if a full day passed without completion and without a freeze,
 * while leaving historical Day records intact.
 */
export function resetStreakIfMissed(
  user: UserState,
  week: Week,
  todayISO: string = getTodayISO()
): UserState {
  const dayByDate = new Map<string, Day>();
  for (const day of week.days) {
    dayByDate.set(day.date, day);
  }

  // 1. Check any explicit past un-frozen failed day after lastCompletedDate (or any time if no lastCompletedDate).
  for (const day of week.days) {
    if (day.date >= todayISO) continue;
    if (user.lastCompletedDate && day.date <= user.lastCompletedDate) continue;
    const status = resolveDayStatus(day, todayISO);
    if (status === 'failed' && !day.isFrozen) {
      return user.streakCount === 0 ? user : { ...user, streakCount: 0 };
    }
  }

  // 2. If there is a recorded lastCompletedDate older than yesterday, verify every intermediate day was completed or frozen.
  if (user.lastCompletedDate && user.lastCompletedDate < todayISO) {
    const gap = daysBetween(user.lastCompletedDate, todayISO);
    if (gap > 1) {
      for (let offset = 1; offset < gap; offset++) {
        const intermediateISO = addDaysISO(user.lastCompletedDate, offset);
        const day = dayByDate.get(intermediateISO);
        if (!day) {
          return user.streakCount === 0 ? user : { ...user, streakCount: 0 };
        }
        const status = resolveDayStatus(day, todayISO);
        if (status !== 'completed' && !day.isFrozen) {
          return user.streakCount === 0 ? user : { ...user, streakCount: 0 };
        }
      }
    }
  }

  return user;
}

/**
 * Creates a fresh Week spanning the 7-day range containing todayISO.
 */
export function createCurrentWeek(todayISO: string = getTodayISO()): Week {
  const { startDate } = getWeekRange(todayISO);
  return createWeekFromStart(startDate);
}
