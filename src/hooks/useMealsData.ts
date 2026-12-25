import { useState, useEffect, useCallback, useRef } from 'react';
import type { DayRecord, MealItem, MealCategory } from '../types';
import {
  getTodayDateString,
  getDayRecord,
  getHistoryRecords,
  addMealItem,
  removeMealItem,
  saveFullDayRecord,
  checkMidnightRollover,
  formatCustomArabicDate,
  parseDateStr,
} from '../services/db';
import { syncWidgetData } from '../services/widgetManager';

export function useMealsData() {
  const [currentDayRecord, setCurrentDayRecord] = useState<DayRecord>(() => {
    const todayStr = getTodayDateString();
    const d = parseDateStr(todayStr);
    const { dayName, formattedDateLabel } = formatCustomArabicDate(d);
    return {
      dateStr: todayStr,
      dayName,
      formattedDateLabel,
      totalCalories: 0,
      meals: { breakfast: [], lunch: [], dinner: [], snack: [] },
      updatedAt: Date.now(),
    };
  });

  const [historyRecords, setHistoryRecords] = useState<DayRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const isLoadingRef = useRef(false);
  const lastLoadTimeRef = useRef(0);

  const refreshData = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && now - lastLoadTimeRef.current < 600) {
      return;
    }
    if (isLoadingRef.current) return;

    try {
      isLoadingRef.current = true;
      lastLoadTimeRef.current = now;
      setIsLoading(true);

      const rolloverRes = await checkMidnightRollover();
      if (rolloverRes?.currentDay) {
        setCurrentDayRecord(rolloverRes.currentDay);
      } else {
        const todayStr = getTodayDateString();
        const rec = await getDayRecord(todayStr);
        if (rec) setCurrentDayRecord(rec);
      }

      const history = await getHistoryRecords(force);
      if (Array.isArray(history)) {
        setHistoryRecords((prev) => (prev === history ? prev : history));
      }
    } catch (err) {
      console.warn('[useMealsData] Fallback data loading:', err);
    } finally {
      isLoadingRef.current = false;
      setIsLoading(false);
    }
  }, []);

  // Set up listeners for visibility, focus, and midnight interval
  useEffect(() => {
    refreshData(true);

    const interval = setInterval(() => {
      refreshData();
    }, 60000);

    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        refreshData();
      }
    };

    const handlePageShow = (e: PageTransitionEvent) => {
      if (e.persisted || (typeof document !== 'undefined' && document.visibilityState === 'visible')) {
        refreshData();
      }
    };

    window.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleVisibility);
    window.addEventListener('pageshow', handlePageShow);

    return () => {
      clearInterval(interval);
      window.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleVisibility);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [refreshData]);

  // Keep Widget storage and broadcast channel synchronized with current day record
  useEffect(() => {
    if (currentDayRecord) {
      syncWidgetData(currentDayRecord);
    }
  }, [currentDayRecord]);

  // Safe meal operations
  const saveMeal = async (item: MealItem): Promise<DayRecord> => {
    try {
      const updated = await addMealItem(item);
      setCurrentDayRecord(updated);
      return updated;
    } catch (err) {
      console.error('[useMealsData] saveMeal failed:', err);
      // Optimistic local update fallback
      const updatedMeals = { ...currentDayRecord.meals };
      const allCats: MealCategory[] = ['breakfast', 'lunch', 'dinner', 'snack'];
      for (const cat of allCats) {
        if (cat === item.category) {
          updatedMeals[cat] = [
            ...(updatedMeals[cat] || []).filter((m) => m.id !== item.id),
            item,
          ];
        } else if (updatedMeals[cat]) {
          updatedMeals[cat] = updatedMeals[cat].filter((m) => m.id !== item.id);
        }
      }
      const newTotal = allCats.reduce(
        (sum, cat) => sum + (updatedMeals[cat] || []).reduce((s, m) => s + (m.calories || 0), 0),
        0
      );
      const optimisticRecord: DayRecord = {
        ...currentDayRecord,
        meals: updatedMeals,
        totalCalories: newTotal,
        updatedAt: Date.now(),
      };
      setCurrentDayRecord(optimisticRecord);
      return optimisticRecord;
    }
  };

  const deleteMeal = async (item: MealItem): Promise<DayRecord | null> => {
    try {
      const updated = await removeMealItem(item.id, item.dateStr, item.category);
      setCurrentDayRecord(updated);
      return updated;
    } catch (err) {
      console.error('[useMealsData] deleteMeal failed:', err);
      const updatedMeals = {
        ...currentDayRecord.meals,
        [item.category]: (currentDayRecord.meals[item.category] || []).filter((m) => m.id !== item.id),
      };
      const newTotal = (['breakfast', 'lunch', 'dinner', 'snack'] as MealCategory[]).reduce(
        (sum, cat) => sum + (updatedMeals[cat] || []).reduce((s, m) => s + (m.calories || 0), 0),
        0
      );
      const optimisticRecord: DayRecord = {
        ...currentDayRecord,
        meals: updatedMeals,
        totalCalories: newTotal,
        updatedAt: Date.now(),
      };
      setCurrentDayRecord(optimisticRecord);
      return optimisticRecord;
    }
  };

  const updatePastDayRecord = async (
    dateStr: string,
    meals: DayRecord['meals'],
    removedItemIds: string[] = []
  ): Promise<DayRecord> => {
    const updated = await saveFullDayRecord(dateStr, meals, removedItemIds);
    await refreshData(true);
    return updated;
  };

  return {
    currentDayRecord,
    historyRecords,
    isLoading,
    refreshData,
    saveMeal,
    deleteMeal,
    updatePastDayRecord,
  };
}
