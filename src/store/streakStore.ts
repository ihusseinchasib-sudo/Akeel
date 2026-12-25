import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Day } from '../types/day';
import type { UserState } from '../types/user';
import type { Week } from '../types/week';
import { getTodayISO, getWeekRange } from '../lib/date';
import {
  SHUALATI_SCHEMA_VERSION,
  SHUALATI_STORAGE_KEY,
  createShualatiPersistStorage,
  type PersistedStreakSlice,
} from '../lib/persistence';
import {
  awardFreezeIfFirstCompletion,
  computeDayStatus,
  createCurrentWeek,
  createInitialUserState,
  createWeekFromStart,
  recomputeStreak,
  resetStreakIfMissed,
} from '../lib/streakLogic';

// Re-export pure streak rule functions so consumers can import them from the store module directly.
export {
  computeDayStatus,
  recomputeStreak,
  awardFreezeIfFirstCompletion,
  resetStreakIfMissed,
};

export interface StreakStoreActions {
  setLocale: (locale: 'ar' | 'en') => void;
  addGoal: (date: string, text: string) => void;
  toggleGoal: (date: string, goalId: string) => void;
  removeGoal: (date: string, goalId: string) => void;
  freezeDay: (date: string) => boolean;
  syncForToday: (todayISO?: string) => void;
  resetStreakData: () => void;
}

export type StreakStoreState = PersistedStreakSlice & StreakStoreActions;

/**
 * Generates a unique goal identifier without external dependencies.
 */
function generateGoalId(): string {
  return `goal_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Creates the initial state slice for the Shualati store.
 */
export function createInitialStoreSnapshot(todayISO: string = getTodayISO()): PersistedStreakSlice {
  return {
    user: createInitialUserState('ar'),
    currentWeek: createCurrentWeek(todayISO),
  };
}

/**
 * Updates a specific day inside a Week and refreshes its computed DayStatus.
 */
function mapWeekDay(
  week: Week,
  date: string,
  todayISO: string,
  updater: (day: Day) => Day
): { nextWeek: Week; updatedDay: Day | null } {
  let updatedDay: Day | null = null;
  const nextDays = week.days.map((day) => {
    if (day.date !== date) return day;
    const candidate = updater(day);
    const finalized: Day = {
      ...candidate,
      status: computeDayStatus(candidate, todayISO),
    };
    updatedDay = finalized;
    return finalized;
  });

  return {
    nextWeek: { ...week, days: nextDays },
    updatedDay,
  };
}

/**
 * Central Zustand store for Shualati streaks, weekly goals, freeze inventory, and localization.
 */
export const useStreakStore = create<StreakStoreState>()(
  persist(
    (set, get) => ({
      ...createInitialStoreSnapshot(),

      /**
       * Switches the active Shualati locale ('ar' or 'en').
       */
      setLocale: (locale) => {
        set((state) => ({
          user: {
            ...state.user,
            locale,
          },
        }));
      },

      /**
       * Adds a new goal to a day in currentWeek and recomputes status and streak.
       */
      addGoal: (date, text) => {
        const trimmed = text.trim();
        if (!trimmed) return;
        const todayISO = getTodayISO();

        set((state) => {
          const { nextWeek, updatedDay } = mapWeekDay(state.currentWeek, date, todayISO, (day) => ({
            ...day,
            goals: [
              ...day.goals,
              { id: generateGoalId(), text: trimmed, completed: false },
            ],
          }));

          if (!updatedDay) return state;

          const firstActiveDate = state.user.firstActiveDate ?? date;
          let nextUser: UserState = {
            ...state.user,
            firstActiveDate,
          };

          const streakCount = recomputeStreak(nextUser, nextWeek, todayISO);
          nextUser = {
            ...nextUser,
            streakCount,
            longestStreak: Math.max(nextUser.longestStreak, streakCount),
          };

          return {
            user: nextUser,
            currentWeek: nextWeek,
          };
        });
      },

      /**
       * Toggles goal completion for a day, awards first-completion freeze if applicable, and updates streak.
       */
      toggleGoal: (date, goalId) => {
        const todayISO = getTodayISO();

        set((state) => {
          const prevDay = state.currentWeek.days.find((d) => d.date === date);
          const wasCompleted = prevDay?.status === 'completed';

          const { nextWeek, updatedDay } = mapWeekDay(state.currentWeek, date, todayISO, (day) => ({
            ...day,
            goals: day.goals.map((goal) =>
              goal.id === goalId ? { ...goal, completed: !goal.completed } : goal
            ),
          }));

          if (!updatedDay) return state;

          let nextUser: UserState = {
            ...state.user,
            firstActiveDate: state.user.firstActiveDate ?? date,
          };

          if (updatedDay.status === 'completed' && !wasCompleted) {
            nextUser = awardFreezeIfFirstCompletion(nextUser, updatedDay, todayISO);
            nextUser = {
              ...nextUser,
              totalFlamesEarned: nextUser.totalFlamesEarned + 1,
            };
          }

          const newStreak = recomputeStreak(nextUser, nextWeek, todayISO);
          const latestCompletedDay = [...nextWeek.days]
            .filter((d) => computeDayStatus(d, todayISO) === 'completed')
            .sort((a, b) => (a.date > b.date ? -1 : a.date < b.date ? 1 : 0))[0];

          const lastCompletedDate =
            latestCompletedDay?.date ??
            (state.user.lastCompletedDate === date && updatedDay.status !== 'completed'
              ? null
              : state.user.lastCompletedDate);

          nextUser = {
            ...nextUser,
            streakCount: newStreak,
            longestStreak: Math.max(nextUser.longestStreak, newStreak),
            lastCompletedDate,
          };

          return {
            user: nextUser,
            currentWeek: nextWeek,
          };
        });
      },

      /**
       * Removes a goal from a given day and recomputes the day status and streak.
       */
      removeGoal: (date, goalId) => {
        const todayISO = getTodayISO();

        set((state) => {
          const { nextWeek, updatedDay } = mapWeekDay(state.currentWeek, date, todayISO, (day) => ({
            ...day,
            goals: day.goals.filter((goal) => goal.id !== goalId),
          }));

          if (!updatedDay) return state;

          const newStreak = recomputeStreak(state.user, nextWeek, todayISO);
          return {
            user: {
              ...state.user,
              streakCount: newStreak,
              longestStreak: Math.max(state.user.longestStreak, newStreak),
            },
            currentWeek: nextWeek,
          };
        });
      },

      /**
       * Applies one freeze item from user.freezeCount to protect a specific day.
       */
      freezeDay: (date) => {
        const current = get();
        if (current.user.freezeCount <= 0) {
          return false;
        }
        const targetDay = current.currentWeek.days.find((d) => d.date === date);
        if (!targetDay || targetDay.isFrozen) {
          return false;
        }

        const todayISO = getTodayISO();
        set((state) => {
          const { nextWeek } = mapWeekDay(state.currentWeek, date, todayISO, (day) => ({
            ...day,
            isFrozen: true,
          }));

          const nextUser: UserState = {
            ...state.user,
            freezeCount: Math.max(0, state.user.freezeCount - 1),
          };
          const recomputed = recomputeStreak(nextUser, nextWeek, todayISO);

          return {
            user: {
              ...nextUser,
              streakCount: recomputed,
            },
            currentWeek: nextWeek,
          };
        });

        return true;
      },

      /**
       * Synchronizes week boundaries and evaluates missed/failed day resets for todayISO.
       */
      syncForToday: (todayISO = getTodayISO()) => {
        set((state) => {
          const { startDate } = getWeekRange(todayISO);
          const refreshedExisting = state.currentWeek.days.map((day) => ({
            ...day,
            status: computeDayStatus(day, todayISO),
          }));

          const weekAfterMissCheck: Week = {
            ...state.currentWeek,
            days: refreshedExisting,
          };

          const userAfterMiss = resetStreakIfMissed(state.user, weekAfterMissCheck, todayISO);
          const rolledWeek =
            state.currentWeek.startDate === startDate
              ? weekAfterMissCheck
              : createWeekFromStart(startDate, refreshedExisting);

          return {
            user: userAfterMiss,
            currentWeek: rolledWeek,
          };
        });
      },

      /**
       * Resets the Shualati store back to its initial state.
       */
      resetStreakData: () => {
        set(createInitialStoreSnapshot());
      },
    }),
    {
      name: SHUALATI_STORAGE_KEY,
      version: SHUALATI_SCHEMA_VERSION,
      storage: createShualatiPersistStorage(),
      partialize: (state): PersistedStreakSlice => ({
        user: state.user,
        currentWeek: state.currentWeek,
      }),
    }
  )
);
