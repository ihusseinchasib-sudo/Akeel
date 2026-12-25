import type { CalorieCalculationResult } from '../types';
import type { EffectiveLanguage } from './settings';
import {
  buildMealInputKey,
  updateSavedMealWithCalculation,
} from './savedMealsService';

const resolvedCalculationCache = new Map<string, CalorieCalculationResult>();
const inFlightCalculations = new Map<string, Promise<CalorieCalculationResult>>();

export function getCalculationCacheKey(
  notes: string,
  photos: string[],
  language: EffectiveLanguage
): string {
  const identity = buildMealInputKey(notes, photos);
  return `${identity}::${language}`;
}

export function getCachedMealCalculation(
  notes: string,
  photos: string[],
  language: EffectiveLanguage
): CalorieCalculationResult | null {
  const key = getCalculationCacheKey(notes, photos, language);
  return resolvedCalculationCache.get(key) || null;
}

function createAbortError(): Error {
  const err = new Error('Aborted');
  err.name = 'AbortError';
  return err;
}

function raceWithAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    return Promise.reject(createAbortError());
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      reject(createAbortError());
    };
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (val) => {
        signal.removeEventListener('abort', onAbort);
        resolve(val);
      },
      (err) => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      }
    );
  });
}

function getDefaultCalculationError(language: EffectiveLanguage): string {
  if (language === 'ku') {
    return 'نەتوانرا کالۆری هەژمار بکرێت. تکایە دووبارە هەوڵ بدەرەوە.';
  }
  if (language === 'fa') {
    return 'محاسبه کالری انجام نشد. لطفاً دوباره تلاش کنید.';
  }
  if (language === 'tk') {
    return 'کالورینی حاساپلاپ بولمادی. باغلانیشیغی بارلاپ تازەدەن سینانیشیڭ.';
  }
  if (language === 'en') {
    return 'Unable to calculate calories. Please check your network and try again.';
  }
  return 'تعذر حساب السعرات الحرارية. يرجى التحقق من الاتصال والمحاولة مرة أخرى.';
}

async function fetchCalculationWithRetries(
  notes: string,
  photos: string[],
  language: EffectiveLanguage,
  options: { maxRetries?: number } = {},
  retryCount = 0
): Promise<CalorieCalculationResult> {
  const maxRetries = options.maxRetries ?? 1;
  const timeoutMs = photos.length > 0 ? 48000 : 25000;
  const attemptController = new AbortController();
  const timeoutId = setTimeout(() => {
    attemptController.abort();
  }, timeoutMs);

  try {
    const response = await fetch('/api/calculate-calories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: attemptController.signal,
      body: JSON.stringify({
        images: photos,
        notes,
        language,
      }),
    });

    clearTimeout(timeoutId);

    const data = await response.json().catch(() => ({}));

    if (!response.ok || !data.success) {
      if (
        retryCount < maxRetries &&
        (response.status === 502 ||
          response.status === 503 ||
          response.status === 504 ||
          response.status === 429)
      ) {
        const retryAfterSec = Number(response.headers.get('Retry-After'));
        const delayMs =
          Number.isFinite(retryAfterSec) && retryAfterSec > 0 && retryAfterSec <= 5
            ? retryAfterSec * 1000
            : 1800;
        await new Promise((r) => setTimeout(r, delayMs));
        return fetchCalculationWithRetries(notes, photos, language, options, retryCount + 1);
      }
      throw new Error(data.error || getDefaultCalculationError(language));
    }

    const raw = data.data as CalorieCalculationResult;
    const isFood = raw.isFood !== false;
    return {
      isFood,
      estimatedCalories: isFood ? Math.max(0, Math.round(Number(raw.estimatedCalories) || 0)) : 0,
      summary: raw.summary || '',
      dishes: Array.isArray(raw.dishes)
        ? raw.dishes.map((d) => ({
            name: d.name || '',
            portion: d.portion || '',
            calories: isFood ? Math.max(0, Math.round(Number(d.calories) || 0)) : 0,
          }))
        : [],
      nutrients: isFood
        ? {
            protein: Math.max(0, Math.round((Number(raw.nutrients?.protein) || 0) * 10) / 10),
            carbs: Math.max(0, Math.round((Number(raw.nutrients?.carbs) || 0) * 10) / 10),
            fat: Math.max(0, Math.round((Number(raw.nutrients?.fat) || 0) * 10) / 10),
          }
        : { protein: 0, carbs: 0, fat: 0 },
    };
  } catch (fetchErr: any) {
    clearTimeout(timeoutId);

    if (fetchErr?.name === 'AbortError') {
      throw new Error(getDefaultCalculationError(language));
    }

    const isNetworkIssue =
      fetchErr?.name === 'TypeError' ||
      fetchErr?.message?.includes('Failed to fetch') ||
      fetchErr?.message?.includes('NetworkError') ||
      fetchErr?.message?.includes('network');

    if (retryCount < maxRetries && isNetworkIssue) {
      await new Promise((r) => setTimeout(r, 1500));
      return fetchCalculationWithRetries(notes, photos, language, options, retryCount + 1);
    }

    throw fetchErr;
  }
}

function runSharedCalculation(
  notes: string,
  photos: string[],
  language: EffectiveLanguage,
  savedMealId?: string,
  options?: { maxRetries?: number }
): Promise<CalorieCalculationResult> {
  const cacheKey = getCalculationCacheKey(notes, photos, language);
  const inputKey = buildMealInputKey(notes, photos);

  const cached = resolvedCalculationCache.get(cacheKey);
  if (cached) {
    // Ensure any matching saved meal reflects the cached calculation
    updateSavedMealWithCalculation(
      { id: savedMealId, notes, inputKey, name: notes.trim() },
      cached,
      { image: photos[0] }
    );
    return Promise.resolve(cached);
  }

  const existingFlight = inFlightCalculations.get(cacheKey);
  if (existingFlight) {
    if (savedMealId) {
      existingFlight
        .then((res) => {
          updateSavedMealWithCalculation(
            { id: savedMealId, notes, inputKey, name: notes.trim() },
            res,
            { image: photos[0] }
          );
        })
        .catch(() => {});
    }
    return existingFlight;
  }

  const photosSnapshot = [...photos];
  const requestPromise = fetchCalculationWithRetries(notes, photosSnapshot, language, options)
    .then((resultData) => {
      if (resolvedCalculationCache.size >= 100) {
        const oldestKey = resolvedCalculationCache.keys().next().value;
        if (oldestKey) resolvedCalculationCache.delete(oldestKey);
      }
      resolvedCalculationCache.set(cacheKey, resultData);
      updateSavedMealWithCalculation(
        { id: savedMealId, notes, inputKey, name: notes.trim() },
        resultData,
        { image: photosSnapshot[0] }
      );
      return resultData;
    })
    .finally(() => {
      inFlightCalculations.delete(cacheKey);
    });

  inFlightCalculations.set(cacheKey, requestPromise);
  return requestPromise;
}

/**
 * Triggers a completely silent background calorie/macro calculation for a saved meal.
 * Never throws or surfaces errors to the user; caches result so clicking Calculate
 * shows the exact same calculation seamlessly.
 */
export async function triggerSilentBackgroundCalculation(
  notes: string,
  photos: string[],
  language: EffectiveLanguage,
  savedMealId?: string
): Promise<CalorieCalculationResult | null> {
  if (!notes.trim() && photos.length === 0) return null;
  try {
    return await runSharedCalculation(notes, photos, language, savedMealId, { maxRetries: 0 });
  } catch {
    // Silent background failure: foreground Calculate will still fetch cleanly on demand
    return null;
  }
}

/**
 * Foreground calculation entry point used by useCalorieCalculator.
 * Automatically reuses any cached or in-flight background calculation for identical input.
 */
export async function requestMealCalculation(params: {
  notes: string;
  photos: string[];
  language: EffectiveLanguage;
  signal?: AbortSignal;
}): Promise<CalorieCalculationResult> {
  const sharedPromise = runSharedCalculation(
    params.notes,
    params.photos,
    params.language
  );
  return raceWithAbort(sharedPromise, params.signal);
}
