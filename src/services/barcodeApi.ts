import type { CalorieCalculationResult } from '../types';
import type { EffectiveLanguage } from './settings';

export interface BarcodeMacroValues {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface BarcodeProductInfo {
  barcode: string;
  productName: string;
  brand: string;
  imageUrl?: string;
  quantityLabel?: string;
  servingSizeLabel?: string;
  packageGrams?: number;
  defaultGrams: number;
  nutriscoreGrade?: string;
  hasNutritionData: boolean;
  per100g: BarcodeMacroValues;
  perServing?: BarcodeMacroValues & { grams: number };
}

export interface BarcodeLookupResponse {
  success: boolean;
  found: boolean;
  product?: BarcodeProductInfo;
  error?: string;
}

/**
 * Expands an 8-digit UPC-E barcode (starting with 0 or 1) to its 12-digit UPC-A equivalent.
 */
export function expandUpcEToUpcA(upcE: string): string | null {
  if (!/^[01]\d{7}$/.test(upcE)) return null;
  const ns = upcE[0];
  const d1 = upcE[1];
  const d2 = upcE[2];
  const d3 = upcE[3];
  const d4 = upcE[4];
  const d5 = upcE[5];
  const d6 = upcE[6];
  const check = upcE[7];

  let body11 = '';
  if (d6 === '0' || d6 === '1' || d6 === '2') {
    body11 = `${ns}${d1}${d2}${d6}0000${d3}${d4}${d5}`;
  } else if (d6 === '3') {
    body11 = `${ns}${d1}${d2}${d3}00000${d4}${d5}`;
  } else if (d6 === '4') {
    body11 = `${ns}${d1}${d2}${d3}${d4}00000${d5}`;
  } else {
    body11 = `${ns}${d1}${d2}${d3}${d4}${d5}0000${d6}`;
  }

  return `${body11}${check}`;
}

/**
 * Validates GS1 check digit for EAN-8, UPC-A (12), EAN-13, and GTIN-14.
 * Also rejects degenerate all-identical-digit codes (e.g. 00000000).
 */
export function isValidGtinChecksum(rawCode: string): boolean {
  const digits = rawCode.replace(/\D/g, '');
  if (![8, 12, 13, 14].includes(digits.length)) {
    return false;
  }

  // Reject all identical digits such as 00000000 or 1111111111111
  if (/^(\d)\1+$/.test(digits)) {
    return false;
  }

  const nums = digits.split('').map(Number);
  const checkDigit = nums[nums.length - 1];
  const body = nums.slice(0, -1);

  let sum = 0;
  for (let i = body.length - 1, posFromRight = 0; i >= 0; i--, posFromRight++) {
    sum += body[i] * (posFromRight % 2 === 0 ? 3 : 1);
  }

  const computed = (10 - (sum % 10)) % 10;
  return computed === checkDigit;
}

/**
 * Checks if a scanned string looks like a valid food product barcode.
 */
export function normalizeScannedBarcode(raw: string): string {
  return (raw || '').trim().replace(/\s+/g, '');
}

export function isAcceptableBarcodeFormat(
  raw: string,
  strictRetailOnly = true
): {
  valid: boolean;
  isGtinVerified: boolean;
  cleaned: string;
} {
  const cleaned = normalizeScannedBarcode(raw);
  if (!cleaned) {
    return { valid: false, isGtinVerified: false, cleaned: '' };
  }

  // Reject degenerate all-identical sequences
  if (/^(.)\1+$/.test(cleaned)) {
    return { valid: false, isGtinVerified: false, cleaned };
  }

  // 8-digit EAN-8 or UPC-E
  if (/^\d{8}$/.test(cleaned)) {
    if (isValidGtinChecksum(cleaned)) {
      return { valid: true, isGtinVerified: true, cleaned };
    }
    const expanded = expandUpcEToUpcA(cleaned);
    if (expanded && isValidGtinChecksum(expanded)) {
      return { valid: true, isGtinVerified: true, cleaned: expanded };
    }
    return { valid: false, isGtinVerified: false, cleaned };
  }

  // Standard retail food barcodes (UPC-A, EAN-13, GTIN-14)
  if (/^\d{12}$|^\d{13}$|^\d{14}$/.test(cleaned)) {
    const isGtinVerified = isValidGtinChecksum(cleaned);
    return { valid: isGtinVerified, isGtinVerified, cleaned };
  }

  // Only allow non-GTIN codes for manual/photo fallback when strictRetailOnly is false
  if (!strictRetailOnly && /^[A-Za-z0-9\-]{6,24}$/.test(cleaned)) {
    return { valid: true, isGtinVerified: false, cleaned };
  }

  return { valid: false, isGtinVerified: false, cleaned };
}

function roundMacro(val: number): number {
  return Math.max(0, Math.round(val * 10) / 10);
}

/**
 * Computes calories and macronutrients for a target gram/ml quantity.
 */
export function computeMacrosForGrams(
  product: BarcodeProductInfo,
  grams: number
): BarcodeMacroValues {
  const safeGrams = Math.max(1, Number.isFinite(grams) ? grams : 100);

  // Use exact per-serving values if serving exists and matches requested grams
  if (
    product.perServing &&
    product.perServing.grams > 0 &&
    Math.abs(safeGrams - product.perServing.grams) < 0.01
  ) {
    return {
      calories: Math.max(0, Math.round(product.perServing.calories)),
      protein: roundMacro(product.perServing.protein),
      carbs: roundMacro(product.perServing.carbs),
      fat: roundMacro(product.perServing.fat),
    };
  }

  const hasPer100gValues =
    product.per100g.calories > 0 ||
    product.per100g.protein > 0 ||
    product.per100g.carbs > 0 ||
    product.per100g.fat > 0;

  if (hasPer100gValues) {
    const factor = safeGrams / 100;
    return {
      calories: Math.max(0, Math.round(product.per100g.calories * factor)),
      protein: roundMacro(product.per100g.protein * factor),
      carbs: roundMacro(product.per100g.carbs * factor),
      fat: roundMacro(product.per100g.fat * factor),
    };
  }

  if (product.perServing && product.perServing.grams > 0) {
    const factor = safeGrams / product.perServing.grams;
    return {
      calories: Math.max(0, Math.round(product.perServing.calories * factor)),
      protein: roundMacro(product.perServing.protein * factor),
      carbs: roundMacro(product.perServing.carbs * factor),
      fat: roundMacro(product.perServing.fat * factor),
    };
  }

  return { calories: 0, protein: 0, carbs: 0, fat: 0 };
}

/**
 * Converts a scanned barcode product + selected weight into the app's CalorieCalculationResult.
 */
export function buildCalculationResultFromBarcode(
  product: BarcodeProductInfo,
  grams: number,
  language: EffectiveLanguage
): CalorieCalculationResult {
  const safeGrams = Math.max(1, Math.round(grams));
  const macros = computeMacrosForGrams(product, safeGrams);
  const fullName = product.brand
    ? `${product.productName} (${product.brand})`
    : product.productName;

  const isLiquid =
    Boolean(product.quantityLabel && /ml|لتر|مليلتر|\bl\b/i.test(product.quantityLabel)) ||
    Boolean(product.servingSizeLabel && /ml|مليلتر/i.test(product.servingSizeLabel));

  const unitLabel =
    language === 'en'
      ? isLiquid
        ? 'ml'
        : 'g'
      : language === 'tk'
      ? isLiquid
        ? 'مل'
        : 'گرام'
      : language === 'fa'
      ? isLiquid
        ? 'میلی‌لیتر'
        : 'گرم'
      : language === 'ku'
      ? isLiquid
        ? 'مل'
        : 'گرام'
      : isLiquid
      ? 'مل'
      : 'جم';

  const portionText = `${safeGrams} ${unitLabel}`;

  const summary =
    language === 'en'
      ? `Scanned product via barcode (${product.barcode}): ${fullName} — ${portionText}, providing ${macros.calories} kcal.`
      : language === 'tk'
      ? `بارکود آرقالی اوقیلان ئۆنۆم (${product.barcode}): ${fullName} — ${portionText}، ${macros.calories} کالوری.`
      : language === 'fa'
      ? `محصول اسکن‌شده با بارکد (${product.barcode}): ${fullName} به مقدار ${portionText} با ${macros.calories} کالری.`
      : language === 'ku'
      ? `بەرهەمی خوێنراوە بە بارکۆد (${product.barcode}): ${fullName} بە بڕی ${portionText} کە ${macros.calories} کالۆری تێدایە.`
      : `منتج مقروء بالباركود (${product.barcode}): ${fullName} بكمية ${portionText} يحتوي على ${macros.calories} سعرة حرارية.`;

  return {
    isFood: true,
    estimatedCalories: macros.calories,
    summary,
    dishes: [
      {
        name: fullName,
        portion: portionText,
        calories: macros.calories,
      },
    ],
    nutrients: {
      protein: macros.protein,
      carbs: macros.carbs,
      fat: macros.fat,
    },
  };
}

export async function lookupBarcodeProduct(
  barcode: string,
  language: EffectiveLanguage,
  signal?: AbortSignal
): Promise<BarcodeLookupResponse> {
  const cleaned = normalizeScannedBarcode(barcode);
  if (!cleaned) {
    return { success: false, found: false, error: 'Invalid barcode' };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 14000);

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeoutId);
      throw new DOMException('Aborted', 'AbortError');
    }
    signal.addEventListener('abort', onExternalAbort);
  }

  try {
    const res = await fetch(
      `/api/barcode/${encodeURIComponent(cleaned)}?lang=${encodeURIComponent(language)}`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      }
    );

    const data = (await res.json().catch(() => null)) as BarcodeLookupResponse | null;
    if (!res.ok) {
      return {
        success: false,
        found: false,
        error: data?.error || `HTTP ${res.status}`,
      };
    }

    return (
      data || {
        success: false,
        found: false,
      }
    );
  } finally {
    clearTimeout(timeoutId);
    if (signal) {
      signal.removeEventListener('abort', onExternalAbort);
    }
  }
}
