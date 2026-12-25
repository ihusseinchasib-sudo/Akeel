import type { CalorieCalculationResult, FoodDish, MacroNutrients } from '../types';

export interface SavedMeal {
  id: string;
  name: string;
  calories: number;
  nutrients: MacroNutrients;
  dishes?: FoodDish[];
  summary?: string;
  notes?: string;
  image?: string;
  inputKey?: string;
  needsBackgroundCalc?: boolean;
  createdAt: number;
}

export interface SaveMealInput {
  name: string;
  calories: number;
  nutrients: MacroNutrients;
  dishes?: FoodDish[];
  summary?: string;
  notes?: string;
  image?: string;
  inputKey?: string;
  needsBackgroundCalc?: boolean;
}

export interface MealMatchQuery {
  id?: string;
  name?: string;
  notes?: string;
  inputKey?: string;
}

const STORAGE_KEY = 'akeel_saved_meals';

export function normalizeMealText(text?: string | null): string {
  return String(text || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function getPhotosSignature(photos?: string[]): string {
  if (!Array.isArray(photos) || photos.length === 0) return '';
  return photos
    .filter((p) => typeof p === 'string' && p.length > 0)
    .map((p) => `${p.length}:${p.slice(0, 32)}:${p.slice(-32)}`)
    .join('|');
}

export function buildMealInputKey(notes?: string | null, photos?: string[]): string {
  const normNotes = normalizeMealText(notes);
  const photoSig = getPhotosSignature(photos);
  if (!normNotes && !photoSig) return '';
  return `${normNotes}::${photoSig}`;
}

export function deriveSavedMealTitle(notes?: string | null, fallbackName?: string | null): string {
  const trimmed = String(notes || '').trim();
  if (trimmed) {
    const firstLine = trimmed.split('\n')[0].trim();
    if (firstLine.length > 60) {
      return `${firstLine.slice(0, 57)}...`;
    }
    return firstLine;
  }
  const fallback = String(fallbackName || '').trim();
  return fallback || 'وجبة محفوظة';
}

// Saved meals are managed purely by user actions - no pre-seeded default items
export function getSavedMeals(): SavedMeal[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Filter out any legacy pre-seeded default items
    const cleaned = parsed.filter(
      (m) => m && m.id && !m.id.startsWith('default_meal_')
    );
    if (cleaned.length !== parsed.length) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
    }
    return cleaned;
  } catch (err) {
    console.warn('[SavedMealsService] Failed to load saved meals:', err);
    return [];
  }
}

export function saveMealsList(meals: SavedMeal[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(meals));
    window.dispatchEvent(new CustomEvent('akeel_saved_meals_changed', { detail: meals }));
  } catch (err) {
    console.warn('[SavedMealsService] Failed to persist saved meals:', err);
  }
}

function isMealMatch(meal: SavedMeal, query: MealMatchQuery): boolean {
  if (query.id && meal.id === query.id) {
    return true;
  }

  if (query.inputKey && meal.inputKey && query.inputKey === meal.inputKey) {
    return true;
  }

  const qNotes = normalizeMealText(query.notes);
  const qName = normalizeMealText(query.name);
  const mNotes = normalizeMealText(meal.notes);
  const mName = normalizeMealText(meal.name);

  if (qNotes) {
    const qDerived = normalizeMealText(deriveSavedMealTitle(query.notes));
    if (mNotes && mNotes === qNotes) return true;
    if (mName && (mName === qNotes || (qDerived && mName === qDerived))) return true;
    if (mNotes) {
      const mDerived = normalizeMealText(deriveSavedMealTitle(meal.notes));
      if (qDerived && mDerived === qDerived && mNotes === qNotes) return true;
    }
  }

  if (qName) {
    const qNameDerived = normalizeMealText(deriveSavedMealTitle(query.name));
    const mNotesDerived = mNotes ? normalizeMealText(deriveSavedMealTitle(meal.notes)) : '';

    // Avoid false positive when both have different non-empty inputKeys
    if (query.inputKey && meal.inputKey && query.inputKey !== meal.inputKey && !qNotes) {
      return false;
    }

    if (mNotes && (mNotes === qName || (mNotesDerived && mNotesDerived === qName))) {
      return true;
    }

    // For photo-only or legacy meals without notes, match exact normalized name
    if (!qNotes && !mNotes && mName) {
      if (mName === qName || (qNameDerived && mName === qNameDerived)) {
        return true;
      }
    } else if (mName && (mName === qName || (qNameDerived && mName === qNameDerived))) {
      if (!qNotes || !mNotes || mNotes === qNotes) {
        return true;
      }
    }
  }

  return false;
}

export function findMatchingSavedMeal(query: MealMatchQuery): SavedMeal | undefined {
  const current = getSavedMeals();
  return current.find((m) => isMealMatch(m, query));
}

export function addSavedMeal(mealData: SaveMealInput): SavedMeal {
  const current = getSavedMeals();
  const trimmedName = deriveSavedMealTitle(mealData.notes, mealData.name);

  const existingIndex = current.findIndex((m) =>
    isMealMatch(m, {
      name: mealData.name || trimmedName,
      notes: mealData.notes,
      inputKey: mealData.inputKey,
    })
  );

  if (existingIndex >= 0) {
    const existing = current[existingIndex];
    const hasIncomingCalc = Math.round(mealData.calories || 0) > 0 || (mealData.dishes?.length || 0) > 0;

    const updatedItem: SavedMeal = {
      ...existing,
      name:
        trimmedName && trimmedName !== 'وجبة محفوظة'
          ? trimmedName
          : existing.name,
      calories: hasIncomingCalc
        ? Math.max(0, Math.round(mealData.calories || 0))
        : existing.calories,
      nutrients: hasIncomingCalc
        ? {
            protein: Math.max(0, Math.round(mealData.nutrients?.protein || 0)),
            carbs: Math.max(0, Math.round(mealData.nutrients?.carbs || 0)),
            fat: Math.max(0, Math.round(mealData.nutrients?.fat || 0)),
          }
        : existing.nutrients,
      dishes:
        mealData.dishes && mealData.dishes.length > 0
          ? mealData.dishes
          : existing.dishes || [],
      summary: mealData.summary || existing.summary || '',
      notes: mealData.notes?.trim() ? mealData.notes : existing.notes || '',
      image: mealData.image || existing.image,
      inputKey: mealData.inputKey || existing.inputKey,
      needsBackgroundCalc: hasIncomingCalc
        ? false
        : mealData.needsBackgroundCalc ?? existing.needsBackgroundCalc,
      createdAt: existing.createdAt || Date.now(),
    };

    current[existingIndex] = updatedItem;
    saveMealsList([...current]);
    return updatedItem;
  }

  const newMeal: SavedMeal = {
    id: `saved_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    name: trimmedName,
    calories: Math.max(0, Math.round(mealData.calories || 0)),
    nutrients: {
      protein: Math.max(0, Math.round(mealData.nutrients?.protein || 0)),
      carbs: Math.max(0, Math.round(mealData.nutrients?.carbs || 0)),
      fat: Math.max(0, Math.round(mealData.nutrients?.fat || 0)),
    },
    dishes: mealData.dishes || [],
    summary: mealData.summary || '',
    notes: mealData.notes || '',
    image: mealData.image,
    inputKey: mealData.inputKey,
    needsBackgroundCalc: Boolean(mealData.needsBackgroundCalc),
    createdAt: Date.now(),
  };

  const updated = [newMeal, ...current];
  saveMealsList(updated);
  return newMeal;
}

export function updateSavedMealWithCalculation(
  target: MealMatchQuery,
  result: CalorieCalculationResult,
  options?: { image?: string }
): SavedMeal | null {
  const current = getSavedMeals();
  const idx = current.findIndex((m) => isMealMatch(m, target));
  if (idx < 0) return null;

  const existing = current[idx];
  const dishTitle = result.dishes?.[0]?.name?.trim();
  const hasNotes = Boolean(existing.notes && existing.notes.trim().length > 0);

  const updatedItem: SavedMeal = {
    ...existing,
    name: !hasNotes && dishTitle ? dishTitle : existing.name,
    calories: Math.max(0, Math.round(result.estimatedCalories || 0)),
    nutrients: {
      protein: Math.max(0, Math.round(result.nutrients?.protein || 0)),
      carbs: Math.max(0, Math.round(result.nutrients?.carbs || 0)),
      fat: Math.max(0, Math.round(result.nutrients?.fat || 0)),
    },
    dishes: Array.isArray(result.dishes) ? result.dishes : existing.dishes || [],
    summary: result.summary || existing.summary || '',
    image: existing.image || options?.image,
    inputKey: existing.inputKey || target.inputKey,
    needsBackgroundCalc: false,
  };

  const next = [...current];
  next[idx] = updatedItem;
  saveMealsList(next);
  return updatedItem;
}

export function deleteSavedMeal(id: string): void {
  const current = getSavedMeals();
  const updated = current.filter((m) => m.id !== id);
  saveMealsList(updated);
}

export function isMealSaved(
  queryOrName: string | MealMatchQuery,
  _legacyCalories?: number
): boolean {
  if (!queryOrName) return false;
  if (typeof queryOrName === 'string') {
    if (!queryOrName.trim()) return false;
    return Boolean(findMatchingSavedMeal({ name: queryOrName, notes: queryOrName }));
  }
  const hasAny =
    Boolean(queryOrName.id) ||
    Boolean(queryOrName.inputKey) ||
    Boolean(queryOrName.notes && queryOrName.notes.trim()) ||
    Boolean(queryOrName.name && queryOrName.name.trim());
  if (!hasAny) return false;
  return Boolean(findMatchingSavedMeal(queryOrName));
}

export function toggleSaveMeal(mealData: SaveMealInput): { saved: boolean; meal?: SavedMeal } {
  const existing = findMatchingSavedMeal({
    name: mealData.name,
    notes: mealData.notes,
    inputKey: mealData.inputKey,
  });

  if (existing) {
    deleteSavedMeal(existing.id);
    return { saved: false };
  } else {
    const created = addSavedMeal(mealData);
    return { saved: true, meal: created };
  }
}
