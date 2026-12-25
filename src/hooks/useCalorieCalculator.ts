import { useState, useRef, useCallback, useMemo } from 'react';
import type { MealItem, MealCategory, CalorieCalculationResult } from '../types';
import type { EffectiveLanguage } from '../services/settings';
import { requestMealCalculation } from '../services/mealCalculationService';

const DRAFT_STORAGE_KEY = 'akeel_active_meal_draft';

export interface ActiveDraftData {
  notes: string;
  photos: string[];
  calculationResult: CalorieCalculationResult | null;
  editingItemId: string | null;
  editingItemDateStr?: string | null;
  editingItemTimestamp?: number | null;
  preselectedCategory: MealCategory | null;
  timestamp: number;
}

let inMemoryDraft: ActiveDraftData | null = null;
let saveDraftDebounceTimer: ReturnType<typeof setTimeout> | null = null;

export function loadSavedDraft(): ActiveDraftData | null {
  if (inMemoryDraft) return inMemoryDraft;
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      inMemoryDraft = {
        notes: typeof parsed.notes === 'string' ? parsed.notes : '',
        photos: Array.isArray(parsed.photos) ? parsed.photos : [],
        calculationResult: parsed.calculationResult || null,
        editingItemId: typeof parsed.editingItemId === 'string' ? parsed.editingItemId : null,
        editingItemDateStr: typeof parsed.editingItemDateStr === 'string' ? parsed.editingItemDateStr : null,
        editingItemTimestamp: typeof parsed.editingItemTimestamp === 'number' ? parsed.editingItemTimestamp : null,
        preselectedCategory: parsed.preselectedCategory || null,
        timestamp: parsed.timestamp || Date.now(),
      };
      return inMemoryDraft;
    }
  } catch (e) {
    console.warn('[Draft] Failed to parse saved draft', e);
  }
  return null;
}

export function flushDraftToStorageImmediate() {
  if (saveDraftDebounceTimer) {
    clearTimeout(saveDraftDebounceTimer);
    saveDraftDebounceTimer = null;
  }
  if (!inMemoryDraft || typeof window === 'undefined') return;

  const hasContent =
    (inMemoryDraft.notes && inMemoryDraft.notes.trim().length > 0) ||
    (inMemoryDraft.photos && inMemoryDraft.photos.length > 0) ||
    inMemoryDraft.calculationResult !== null;

  if (hasContent) {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(inMemoryDraft));
    } catch (quotaErr) {
      const fallback = { ...inMemoryDraft, photos: [] };
      try {
        localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(fallback));
      } catch (e) {}
    }
  } else {
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch (e) {}
  }
}

// Ensure pending draft changes are flushed if page is closed
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    flushDraftToStorageImmediate();
  });
}

export function saveDraftToStorage(draftUpdate: Partial<ActiveDraftData>, immediate = false) {
  if (typeof window === 'undefined') return;
  try {
    const current = inMemoryDraft || loadSavedDraft() || {
      notes: '',
      photos: [],
      calculationResult: null,
      editingItemId: null,
      preselectedCategory: null,
      timestamp: Date.now(),
    };
    const updated: ActiveDraftData = {
      ...current,
      ...draftUpdate,
      timestamp: Date.now(),
    };
    inMemoryDraft = updated;

    if (saveDraftDebounceTimer) {
      clearTimeout(saveDraftDebounceTimer);
      saveDraftDebounceTimer = null;
    }

    if (immediate) {
      flushDraftToStorageImmediate();
    } else {
      // Debounce writing to localStorage so fast typing NEVER stalls or freezes the main thread
      saveDraftDebounceTimer = setTimeout(() => {
        flushDraftToStorageImmediate();
        saveDraftDebounceTimer = null;
      }, 350);
    }
  } catch (e) {
    console.warn('[Draft] Failed to persist draft to localStorage', e);
  }
}

export function clearSavedDraftStorage() {
  if (saveDraftDebounceTimer) {
    clearTimeout(saveDraftDebounceTimer);
    saveDraftDebounceTimer = null;
  }
  inMemoryDraft = null;
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch (e) {}
}

export function useCalorieCalculator(isRTL: boolean, effectiveLanguage: EffectiveLanguage = 'ar') {
  // Load initial draft from localStorage if available
  const initialDraft = useMemo(() => loadSavedDraft(), []);

  const [draftPhotos, setDraftPhotosState] = useState<string[]>(() => initialDraft?.photos || []);
  const [draftNotes, setDraftNotesState] = useState<string>(() => initialDraft?.notes || '');
  const [calculationResult, setCalculationResultState] = useState<CalorieCalculationResult | null>(
    () => initialDraft?.calculationResult || null
  );
  const [isCalculating, setIsCalculating] = useState(false);
  const [calculationError, setCalculationError] = useState<string | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(() => initialDraft?.editingItemId || null);
  const [editingItemDateStr, setEditingItemDateStr] = useState<string | null>(() => initialDraft?.editingItemDateStr || null);
  const [editingItemTimestamp, setEditingItemTimestamp] = useState<number | null>(() => initialDraft?.editingItemTimestamp || null);
  const [preselectedCategory, setPreselectedCategory] = useState<MealCategory | null>(
    () => initialDraft?.preselectedCategory || null
  );

  const abortControllerRef = useRef<AbortController | null>(null);

  // Setters that sync directly with persistent storage
  const setDraftNotes = useCallback((notes: string) => {
    setDraftNotesState(notes);
    saveDraftToStorage({ notes });
  }, []);

  const setDraftPhotos = useCallback((photos: string[]) => {
    setDraftPhotosState(photos);
    saveDraftToStorage({ photos });
  }, []);

  const setCalculationResult = useCallback((res: CalorieCalculationResult | null) => {
    setCalculationResultState(res);
    saveDraftToStorage({ calculationResult: res });
  }, []);

  const resetDraft = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setDraftPhotosState([]);
    setDraftNotesState('');
    setCalculationResultState(null);
    setIsCalculating(false);
    setCalculationError(null);
    setEditingItemId(null);
    setEditingItemDateStr(null);
    setEditingItemTimestamp(null);
    setPreselectedCategory(null);
    clearSavedDraftStorage();
  }, []);

  const cancelCalculation = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsCalculating(false);
  }, []);

  const startNewMeasurement = useCallback(
    (targetCategory?: MealCategory) => {
      // If there's already a draft, DO NOT wipe it out! Just set category if given
      if (targetCategory) {
        setPreselectedCategory(targetCategory);
        saveDraftToStorage({ preselectedCategory: targetCategory });
      }
    },
    []
  );

  const setExistingItemForEdit = useCallback((item: MealItem) => {
    setEditingItemId(item.id);
    setEditingItemDateStr(item.dateStr || null);
    setEditingItemTimestamp(item.timestamp || null);
    setDraftPhotosState(item.images || []);
    setDraftNotesState(item.notes || '');
    setPreselectedCategory(item.category);

    const initialResult: CalorieCalculationResult | null =
      item.summary || (item.dishes && item.dishes.length > 0)
        ? {
            estimatedCalories: item.calories,
            summary: item.summary || '',
            dishes: item.dishes || [],
            nutrients: item.nutrients || { protein: 0, carbs: 0, fat: 0 },
            relativeScaleAnalysis: item.relativeScaleAnalysis,
          }
        : null;

    setCalculationResultState(initialResult);

    saveDraftToStorage({
      editingItemId: item.id,
      editingItemDateStr: item.dateStr || null,
      editingItemTimestamp: item.timestamp || null,
      photos: item.images || [],
      notes: item.notes || '',
      preselectedCategory: item.category,
      calculationResult: initialResult,
    });
  }, []);

  const calculateCalories = useCallback(
    async (notesToSubmit: string): Promise<CalorieCalculationResult | null> => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsCalculating(true);
      setCalculationError(null);
      setDraftNotes(notesToSubmit);
      setCalculationResult(null);

      try {
        const resultData = await requestMealCalculation({
          notes: notesToSubmit,
          photos: draftPhotos,
          language: effectiveLanguage,
          signal: controller.signal,
        });

        if (!controller.signal.aborted) {
          setCalculationResult(resultData);
          setIsCalculating(false);
          return resultData;
        }
        return null;
      } catch (err: any) {
        if (controller.signal.aborted) {
          return null;
        }
        console.error('[useCalorieCalculator] Error:', err);
        const isNetworkErr =
          err?.name === 'AbortError' ||
          err?.message?.includes('Failed to fetch') ||
          err?.name === 'TypeError' ||
          err?.message?.includes('NetworkError');

        const netMsg =
          effectiveLanguage === 'ku'
            ? 'پەیوەندی ئینتەرنێت لاوازە یان جێگیر نییە. تکایە دووبارە هەوڵ بدەرەوە.'
            : effectiveLanguage === 'fa'
            ? 'ارتباط با اینترنت ضعیف یا ناپایدار است. لطفاً دوباره تلاش کنید.'
            : effectiveLanguage === 'tk'
            ? 'اینتەرنەت باغلانیشیغی قوشاق یا-دا دورنوقسیز گۆرۆنیار. تازەدەن سینانیشیڭ.'
            : effectiveLanguage === 'en'
            ? 'Network connection seems weak or unstable. Please try again.'
            : 'يبدو أن اتصال الإنترنت ضعيف أو غير مستقر. يرجى المحاولة مرة أخرى.';

        setCalculationError(
          isNetworkErr
            ? netMsg
            : err.message ||
                (effectiveLanguage === 'tk'
                  ? 'قاراشیلمادیق یالڭیشلیق یۆزە چیقدی.'
                  : isRTL
                  ? 'حدث خطأ غير متوقع أثناء الحساب.'
                  : 'An unexpected error occurred.')
        );
        setIsCalculating(false);
        return null;
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    },
    [draftPhotos, effectiveLanguage, isRTL, setCalculationResult, setDraftNotes]
  );

  const hasActiveDraft = useMemo(() => {
    return (
      draftNotes.trim().length > 0 ||
      draftPhotos.length > 0 ||
      calculationResult !== null
    );
  }, [draftNotes, draftPhotos, calculationResult]);

  const discardDraft = useCallback(() => {
    resetDraft();
  }, [resetDraft]);

  return {
    draftPhotos,
    setDraftPhotos,
    draftNotes,
    setDraftNotes,
    calculationResult,
    setCalculationResult,
    isCalculating,
    calculationError,
    setCalculationError,
    editingItemId,
    editingItemDateStr,
    editingItemTimestamp,
    preselectedCategory,
    setPreselectedCategory,
    resetDraft,
    discardDraft,
    hasActiveDraft,
    cancelCalculation,
    startNewMeasurement,
    setExistingItemForEdit,
    calculateCalories,
  };
}
