import type { CalorieCalculationResult } from '../types';

function getApiErrorCopy(language: string) {
  if (language === 'ku') {
    return {
      empty: 'تکایە سەرەتا وەسفی ژەم یان پێکهاتەکان بنووسە',
      failed: 'نەتوانرا کالۆری پێکهاتەکان هەژمار بکرێت.',
    };
  }
  if (language === 'fa') {
    return {
      empty: 'لطفاً ابتدا توضیحات وعده یا ترکیبات را بنویسید',
      failed: 'محاسبه کالری ترکیبات واردشده امکان‌پذیر نبود.',
    };
  }
  if (language === 'tk') {
    return {
      empty: 'ایلکی بیلەن ناهارنیڭ دۆشۆندیریشینی یا-دا دۆزۆمینی یازیڭ',
      failed: 'گیریزیلەن دۆزۆملەریڭ کالوریسینی حاساپلاپ بولمادی.',
    };
  }
  if (language === 'en') {
    return {
      empty: 'Please describe the meal or ingredients first',
      failed: 'Unable to calculate calories for the provided ingredients.',
    };
  }
  return {
    empty: 'يرجى كتابة وصف الوجبة أو المكونات أولاً',
    failed: 'تعذر حساب السعرات الحرارية للمكونات المدخلة.',
  };
}

export async function calculateMealFromText(
  notes: string,
  images: string[] = [],
  signal?: AbortSignal,
  language: string = 'ar'
): Promise<CalorieCalculationResult> {
  const errCopy = getApiErrorCopy(language);
  const trimmed = notes.trim();
  if (!trimmed && images.length === 0) {
    throw new Error(errCopy.empty);
  }

  const requestBody = JSON.stringify({
    images,
    notes: trimmed,
    language,
  });

  let response: Response | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    response = await fetch('/api/calculate-calories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: requestBody,
    });

    if (
      attempt === 0 &&
      (response.status === 503 || response.status === 502 || response.status === 429)
    ) {
      const retryAfterSec = Number(response.headers.get('Retry-After'));
      const delayMs =
        Number.isFinite(retryAfterSec) && retryAfterSec > 0 && retryAfterSec <= 5
          ? retryAfterSec * 1000
          : 1500;
      await new Promise<void>((resolve, reject) => {
        if (signal?.aborted) {
          reject(new DOMException('Aborted', 'AbortError'));
          return;
        }
        const timer = setTimeout(() => {
          signal?.removeEventListener('abort', onAbort);
          resolve();
        }, delayMs);
        const onAbort = () => {
          clearTimeout(timer);
          reject(new DOMException('Aborted', 'AbortError'));
        };
        signal?.addEventListener('abort', onAbort, { once: true });
      });
      continue;
    }
    break;
  }

  const data = await response!.json().catch(() => ({}));

  if (!response!.ok || !data.success || !data.data) {
    throw new Error(data.error || errCopy.failed);
  }

  const isFood = data.data.isFood !== false;

  return {
    estimatedCalories: isFood ? Math.max(0, Math.round(Number(data.data.estimatedCalories) || 0)) : 0,
    summary: data.data.summary || '',
    dishes: Array.isArray(data.data.dishes)
      ? data.data.dishes.map((dish: any) => ({
          name: dish?.name || '',
          portion: dish?.portion || '',
          calories: isFood ? Math.max(0, Math.round(Number(dish?.calories) || 0)) : 0,
        }))
      : [],
    nutrients: isFood
      ? {
          protein: Math.max(0, Math.round((Number(data.data.nutrients?.protein) || 0) * 10) / 10),
          carbs: Math.max(0, Math.round((Number(data.data.nutrients?.carbs) || 0) * 10) / 10),
          fat: Math.max(0, Math.round((Number(data.data.nutrients?.fat) || 0) * 10) / 10),
        }
      : { protein: 0, carbs: 0, fat: 0 },
    isFood,
  };
}
