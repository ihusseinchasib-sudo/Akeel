import { useState, useEffect, useRef } from 'react';
import {
  Check,
  Edit3,
  Flame,
  AlertCircle,
  ShieldAlert,
  Bookmark,
  BookmarkCheck,
  X,
} from 'lucide-react';
import type { CalorieCalculationResult } from '../types';
import { TRANSLATIONS, type EffectiveLanguage } from '../services/settings';
import {
  buildMealInputKey,
  deriveSavedMealTitle,
  isMealSaved,
  toggleSaveMeal,
} from '../services/savedMealsService';

interface CalorieResultViewProps {
  result?: CalorieCalculationResult | null;
  photos: string[];
  notes?: string;
  effectiveLanguage?: EffectiveLanguage;
  isRTL?: boolean;
  onEdit: () => void;
  onComplete: () => void;
}

export function CalorieResultView({
  result,
  photos,
  notes = '',
  effectiveLanguage = 'ar',
  isRTL = true,
  onEdit,
  onComplete,
}: CalorieResultViewProps) {
  const t = TRANSLATIONS[effectiveLanguage] || TRANSLATIONS.ar;
  const isFood = result ? result.isFood !== false : true;
  const estimatedCalories = Math.round(Math.max(0, result?.estimatedCalories || 0));

  const trimmedNotes = notes?.trim() || '';
  const defaultCalculatedLabel =
    effectiveLanguage === 'ku'
      ? 'ژەمی هەژمارکراو'
      : effectiveLanguage === 'fa'
      ? 'وعده محاسبه‌شده'
      : effectiveLanguage === 'tk'
      ? 'حاساپلانان ناهار'
      : effectiveLanguage === 'en'
      ? 'Calculated Meal'
      : 'وجبة محسوبة';
  const fallbackDishName =
    (result?.dishes && result.dishes[0]?.name) || defaultCalculatedLabel;
  const displayTitle = deriveSavedMealTitle(trimmedNotes, fallbackDishName);
  const mealMatchName = trimmedNotes || fallbackDishName;
  const inputKey = buildMealInputKey(trimmedNotes, photos);

  const [isSaved, setIsSaved] = useState(() =>
    result
      ? isMealSaved({ name: mealMatchName, notes: trimmedNotes, inputKey })
      : false
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isLongPressRef = useRef(false);

  // Always execute hooks unconditionally before early return
  useEffect(() => {
    if (!result) return;
    const checkSaved = () =>
      isMealSaved({ name: mealMatchName, notes: trimmedNotes, inputKey });

    setIsSaved(checkSaved());
    const handleUpdate = () => {
      setIsSaved(checkSaved());
    };
    window.addEventListener('akeel_saved_meals_changed', handleUpdate);
    return () => {
      window.removeEventListener('akeel_saved_meals_changed', handleUpdate);
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [result, mealMatchName, trimmedNotes, inputKey]);

  if (!result) return null;

  const handleToggleSave = () => {
    const res = toggleSaveMeal({
      name: displayTitle,
      calories: estimatedCalories,
      nutrients: result.nutrients || { protein: 0, carbs: 0, fat: 0 },
      dishes: result.dishes || [],
      summary: result.summary,
      notes: trimmedNotes,
      image: photos[0],
      inputKey,
    });
    setIsSaved(res.saved);
    if (res.saved) {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try {
          navigator.vibrate([40, 30, 40]);
        } catch {
          // ignore
        }
      }
      const msg =
        effectiveLanguage === 'ku'
          ? 'خواردنەکە لە پاشەکەوتکراوەکان پارێزرا'
          : effectiveLanguage === 'fa'
          ? 'غذا در غذاهای ذخیره‌شده ذخیره شد'
          : effectiveLanguage === 'tk'
          ? 'ناهار یاددا ساقلانانلارا قوشولدی'
          : effectiveLanguage === 'en'
          ? 'Meal saved to saved meals'
          : 'تم حفظ الأكلة في الأكلات المحفوظة بنجاح';
      setToastMessage(msg);
    } else {
      const msg =
        effectiveLanguage === 'ku'
          ? 'لە پاشەکەوتکراوەکان سڕایەوە'
          : effectiveLanguage === 'fa'
          ? 'از غذاهای ذخیره‌شده حذف شد'
          : effectiveLanguage === 'tk'
          ? 'یاددا ساقلانان ناهارلاردان آیریلدی'
          : effectiveLanguage === 'en'
          ? 'Removed from saved meals'
          : 'تمت إزالة الأكلة من المحفوظات';
      setToastMessage(msg);
    }
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3000);
  };

  const handlePressStart = () => {
    isLongPressRef.current = false;
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      longPressTimerRef.current = null;
      isLongPressRef.current = true;
      handleToggleSave();
    }, 350);
  };

  const handlePressEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleClick = () => {
    if (isLongPressRef.current) {
      isLongPressRef.current = false;
      return;
    }
    handleToggleSave();
  };

  return (
    <div
      id="calorie-result-view"
      dir={isRTL ? 'rtl' : 'ltr'}
      className="relative min-h-screen w-full overflow-x-hidden flex flex-col bg-gradient-to-b from-[#f3f7ec] via-[#ebf2df] to-[#e1ebd2] dark:from-[#0a1606] dark:via-[#0b1707] dark:to-[#071104] text-[#17250e] dark:text-[#f2f6eb] transition-colors"
    >
      {/* Lightweight GPU-isolated atmospheric blur glow layers */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden isolate"
      >
        <div
          className="absolute -top-6 -left-8 w-52 h-52 rounded-full blur-xl transform-gpu opacity-75 dark:opacity-90"
          style={{
            background: isFood
              ? 'radial-gradient(circle, rgba(146, 214, 58, 0.32) 0%, rgba(122, 188, 42, 0.12) 50%, transparent 74%)'
              : 'radial-gradient(circle, rgba(217, 152, 34, 0.24) 0%, rgba(168, 114, 22, 0.08) 50%, transparent 74%)',
          }}
        />
        <div
          className="absolute top-[45%] -right-10 w-48 h-48 rounded-full blur-xl transform-gpu opacity-65 dark:opacity-80"
          style={{
            background:
              'radial-gradient(circle, rgba(114, 176, 40, 0.22) 0%, rgba(86, 140, 26, 0.08) 52%, transparent 74%)',
          }}
        />
      </div>

      {/* Main Content Container */}
      <div className="relative z-10 w-full max-w-lg mx-auto flex-1 flex flex-col px-4 safe-area-page-pt safe-area-page-pb sm:px-6">
        {/* Top Floating Header Bar */}
        <header className="flex items-center justify-end gap-2 mb-5">
          {/* End side: Hollow Bookmark Save Button inside clean squircle */}
          <button
            id="btn-result-bookmark-save"
            type="button"
            onClick={handleClick}
            onPointerDown={(e) => {
              if (e.pointerType === 'mouse' && e.button !== 0) return;
              handlePressStart();
            }}
            onPointerUp={handlePressEnd}
            onPointerLeave={handlePressEnd}
            onPointerCancel={handlePressEnd}
            onContextMenu={(e) => e.preventDefault()}
            title={
              isSaved
                ? effectiveLanguage === 'ku'
                  ? 'پاشەکەوتکراوە (بۆ لابردن دابگرە)'
                  : effectiveLanguage === 'fa'
                  ? 'ذخیره شده (برای لغو ضربه بزنید)'
                  : effectiveLanguage === 'tk'
                  ? 'یاددا ساقلاندی (آییرماق ئۆچین باسیڭ)'
                  : effectiveLanguage === 'en'
                  ? 'Saved (click to unsave)'
                  : 'محفوظة في الأكلات (اضغط أو اضغط مطولاً للإلغاء)'
                : effectiveLanguage === 'ku'
                ? 'پاشەکەوتکردنی ژەم'
                : effectiveLanguage === 'fa'
                ? 'ذخیره غذا'
                : effectiveLanguage === 'tk'
                ? 'ناهارنی یاددا ساقلا'
                : effectiveLanguage === 'en'
                ? 'Save meal (tap or long-press)'
                : 'حفظ الأكلة (اضغط أو اضغط مطولاً للحفظ)'
            }
            aria-label={
              isSaved
                ? effectiveLanguage === 'ku'
                  ? 'پاشەکەوتکراو'
                  : effectiveLanguage === 'fa'
                  ? 'ذخیره‌شده'
                  : effectiveLanguage === 'tk'
                  ? 'یاددا ساقلاندی'
                  : effectiveLanguage === 'en'
                  ? 'Saved'
                  : 'محفوظة'
                : effectiveLanguage === 'ku'
                ? 'پاشەکەوتکردنی ژەم'
                : effectiveLanguage === 'fa'
                ? 'ذخیره غذا'
                : effectiveLanguage === 'tk'
                ? 'ناهارنی یاددا ساقلا'
                : effectiveLanguage === 'en'
                ? 'Save meal'
                : 'حفظ الأكلة'
            }
            className={`w-11 h-11 rounded-[15px] flex items-center justify-center border transition-all cursor-pointer select-none touch-manipulation active:scale-90 focus:outline-none ${
              isSaved
                ? 'bg-amber-500/15 dark:bg-amber-950/50 border-amber-400/60 dark:border-amber-500/50 shadow-[0_4px_14px_rgba(245,158,11,0.2)]'
                : 'bg-white/85 dark:bg-[#172410]/95 border-[#c7d7b3] dark:border-[#3e5428] hover:border-[#8bc930] shadow-[inset_0_1px_0_rgba(184,238,94,0.18)]'
            }`}
          >
            <Bookmark
              className={`w-5 h-5 transition-all duration-200 stroke-[1.9] ${
                isSaved
                  ? 'fill-amber-500 text-amber-500 stroke-amber-500 dark:fill-amber-400 dark:text-amber-400 dark:stroke-amber-400 scale-105'
                  : 'fill-none text-[#5d6e4e] dark:text-[#cdd6c1] hover:text-[#17250e] dark:hover:text-white'
              }`}
            />
          </button>
        </header>

        {/* Toast confirmation banner */}
        {toastMessage && (
          <div
            id="toast-meal-saved"
            className="mb-4 px-4 py-3 rounded-[20px] bg-gradient-to-r from-[#d8f374] to-[#bce652] text-[#0c1506] font-extrabold text-xs flex items-center justify-between border border-[#ecfe9e] shadow-[0_8px_20px_rgba(186,232,72,0.28)] animate-in fade-in slide-in-from-top-2 duration-200"
          >
            <div className="flex items-center gap-2">
              <BookmarkCheck className="w-4 h-4 shrink-0" />
              <span>{toastMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="p-1 hover:opacity-75 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* HERO CARD: Total Calories / Analysis Banner */}
        <section
          className={`relative isolate overflow-hidden rounded-[26px] p-5 sm:p-6 mb-4 text-center border ${
            isFood
              ? 'bg-white/88 dark:bg-gradient-to-br dark:from-[#263a19]/92 dark:via-[#16230f]/95 dark:to-[#111b0b]/96 border-[#ccd9ba] dark:border-[#3d5328] shadow-[0_12px_30px_rgba(32,52,18,0.06)] dark:shadow-[inset_0_1px_0_rgba(188,236,96,0.24),0_14px_34px_rgba(4,9,2,0.56)]'
              : 'bg-white/90 dark:bg-gradient-to-br dark:from-[#2c2512]/90 dark:via-[#1b1a0c]/95 dark:to-[#12160a]/96 border-amber-300/70 dark:border-amber-700/50 shadow-[0_12px_30px_rgba(32,52,18,0.06)] dark:shadow-[inset_0_1px_0_rgba(251,191,36,0.2),0_14px_34px_rgba(4,9,2,0.56)]'
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-8 -left-8 w-40 h-40 rounded-full blur-xl transform-gpu opacity-70 dark:opacity-90"
            style={{
              background: isFood
                ? 'radial-gradient(circle, rgba(168, 228, 72, 0.32) 0%, rgba(140, 206, 52, 0.1) 54%, transparent 74%)'
                : 'radial-gradient(circle, rgba(245, 158, 11, 0.25) 0%, rgba(217, 119, 6, 0.08) 54%, transparent 74%)',
            }}
          />

          <div className="relative z-10 flex flex-col items-center">
            {isFood ? (
              <div className="w-14 h-14 rounded-[18px] bg-[#e6f2cf] dark:bg-[#233617] border border-[#c0d59d] dark:border-[#4b672f] flex items-center justify-center mb-3.5 shadow-[inset_0_1px_0_rgba(200,242,108,0.25)]">
                <Flame className="w-7 h-7 text-[#5ea112] dark:text-[#b4ee62]" />
              </div>
            ) : (
              <div className="w-14 h-14 rounded-[18px] bg-amber-50 dark:bg-[#2e200a] border border-amber-200 dark:border-amber-700/70 flex items-center justify-center mb-3.5 shadow-[inset_0_1px_0_rgba(251,191,36,0.2)]">
                <ShieldAlert className="w-7 h-7 text-amber-600 dark:text-amber-400" />
              </div>
            )}

            <p className="text-xs sm:text-[13px] font-bold text-[#556845] dark:text-[#b4bea9] mb-2">
              {isFood ? t.estimatedMealCalories : t.inedibleAnalysisTitle}
            </p>

            <div className="flex items-baseline justify-center gap-2">
              <span
                id="estimated-calories-number"
                className={`text-4xl sm:text-5xl font-black tracking-tight tabular-nums leading-none ${
                  isFood
                    ? 'text-[#5a9a12] dark:text-[#bef264]'
                    : 'text-[#17250e] dark:text-[#f5f7f0]'
                }`}
              >
                {estimatedCalories.toLocaleString('en-US')}
              </span>
              <span className="text-sm sm:text-base font-bold text-[#5d6e4e] dark:text-[#a8e84e]/85">
                {t.caloriesKcal}
              </span>
            </div>
          </div>
        </section>

        {/* Non-food Warning Banner */}
        {!isFood && (
          <div className="mb-4 p-4 rounded-[22px] bg-amber-50/95 dark:bg-gradient-to-br dark:from-[#3d2509]/85 dark:to-[#241606]/95 border border-amber-300/80 dark:border-amber-600/55 shadow-[inset_0_1px_0_rgba(251,191,36,0.18)] flex items-start gap-3 text-xs">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <span className="font-bold block text-amber-900 dark:text-amber-300 mb-0.5">
                {t.inedibleDetected}
              </span>
              <span className="text-amber-800/90 dark:text-amber-100/85">
                {t.inedibleExplanation}
              </span>
            </div>
          </div>
        )}

        {/* Rational Summary */}
        {result.summary && (
          <div className="mb-4 p-4 sm:p-5 rounded-[24px] bg-white/88 dark:bg-gradient-to-br dark:from-[#1f3015]/92 dark:to-[#131d0d]/95 border border-[#ccd9ba] dark:border-[#384d25] shadow-[0_8px_22px_rgba(32,52,18,0.05)] dark:shadow-[inset_0_1px_0_rgba(182,235,96,0.16),0_10px_26px_rgba(4,9,2,0.45)]">
            <p className="text-xs sm:text-[13.5px] text-[#28391a] dark:text-[#dde5d2] leading-relaxed font-medium">
              {result.summary}
            </p>
          </div>
        )}

        {/* Food Items / Item Breakdown */}
        {result.dishes && result.dishes.length > 0 && (
          <section className="mb-4 rounded-[24px] p-4 sm:p-5 bg-white/88 dark:bg-gradient-to-br dark:from-[#213316]/90 dark:to-[#131e0d]/95 border border-[#ccd9ba] dark:border-[#394e26] shadow-[0_10px_24px_rgba(32,52,18,0.05)] dark:shadow-[inset_0_1px_0_rgba(182,235,96,0.18),0_12px_28px_rgba(4,9,2,0.48)]">
            <h4 className="text-xs font-bold text-[#536643] dark:text-[#b4c1a6] mb-3">
              {isFood ? t.portionsBreakdown : t.itemBreakdown}
            </h4>
            <div className="rounded-[18px] overflow-hidden bg-[#f4f8ee] dark:bg-[#182313]/95 border border-[#c9d7b5] dark:border-[#324225] divide-y divide-[#d9e4c8] dark:divide-[#29381e]">
              {result.dishes.map((dish, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between px-3.5 py-3 text-xs sm:text-sm gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <span className="font-bold text-[#17250e] dark:text-[#eef3e6] block">
                      {dish.name}
                    </span>
                    {dish.portion && (
                      <span className="block text-[11px] text-[#667757] dark:text-[#96a388]">
                        {dish.portion}
                      </span>
                    )}
                  </div>
                  <div className="px-2.5 py-1 rounded-full bg-[#e6f2cf] dark:bg-[#243817] border border-[#c3d79e] dark:border-[#3f5929] font-mono font-bold text-xs text-[#4b8511] dark:text-[#b4ee62] shrink-0">
                    {Math.round(Math.max(0, dish.calories || 0)).toLocaleString('en-US')} {t.calories}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Macronutrients 3-Column Olive-Glass Cards */}
        {result.nutrients && (
          <div className="mb-5 grid grid-cols-3 gap-2.5 text-center">
            <div className="p-3 rounded-[20px] bg-white/88 dark:bg-gradient-to-b dark:from-[#213316]/90 dark:to-[#131e0d]/95 border border-[#ccd9ba] dark:border-[#394e26] shadow-[inset_0_1px_0_rgba(182,235,96,0.16)]">
              <span className="block text-[11px] text-[#558c16] dark:text-[#a8e84e] font-bold mb-1">
                {t.protein}
              </span>
              <span className="text-sm sm:text-base font-extrabold text-[#17250e] dark:text-[#f2f6eb] font-mono tabular-nums">
                {(Math.round(Math.max(0, result.nutrients.protein || 0) * 10) / 10).toLocaleString('en-US')}g
              </span>
            </div>

            <div className="p-3 rounded-[20px] bg-white/88 dark:bg-gradient-to-b dark:from-[#213316]/90 dark:to-[#131e0d]/95 border border-[#ccd9ba] dark:border-[#394e26] shadow-[inset_0_1px_0_rgba(182,235,96,0.16)]">
              <span className="block text-[11px] text-[#9b7a12] dark:text-[#f3c64f] font-bold mb-1">
                {t.carbs}
              </span>
              <span className="text-sm sm:text-base font-extrabold text-[#17250e] dark:text-[#f2f6eb] font-mono tabular-nums">
                {(Math.round(Math.max(0, result.nutrients.carbs || 0) * 10) / 10).toLocaleString('en-US')}g
              </span>
            </div>

            <div className="p-3 rounded-[20px] bg-white/88 dark:bg-gradient-to-b dark:from-[#213316]/90 dark:to-[#131e0d]/95 border border-[#ccd9ba] dark:border-[#394e26] shadow-[inset_0_1px_0_rgba(182,235,96,0.16)]">
              <span className="block text-[11px] text-[#b45b18] dark:text-[#ec8f4e] font-bold mb-1">
                {t.fat}
              </span>
              <span className="text-sm sm:text-base font-extrabold text-[#17250e] dark:text-[#f2f6eb] font-mono tabular-nums">
                {(Math.round(Math.max(0, result.nutrients.fat || 0) * 10) / 10).toLocaleString('en-US')}g
              </span>
            </div>
          </div>
        )}

        {/* Photos Preview Thumbnails */}
        {photos.length > 0 && (
          <div className="mb-5 p-4 rounded-[22px] bg-white/85 dark:bg-[#172310]/90 border border-[#ccd9ba] dark:border-[#354924]">
            <span className="block text-xs font-bold text-[#556845] dark:text-[#b4c1a6] mb-2.5">
              {t.analyzedPhotos} ({photos.length}):
            </span>
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {photos.map((img, i) => (
                <img
                  key={i}
                  src={img}
                  alt={`${t.analyzedPhotos} ${i + 1}`}
                  className="w-14 h-14 rounded-2xl object-cover border border-[#c7d7b3] dark:border-[#3d5229] shrink-0"
                />
              ))}
            </div>
          </div>
        )}

        {/* Bottom Dual Action Pills */}
        <div className="mt-auto pt-2 flex items-center gap-3">
          <button
            id="btn-result-complete"
            type="button"
            onClick={onComplete}
            className="flex-1 py-3.5 px-5 rounded-full bg-gradient-to-b from-[#d8f374] via-[#c7eb5d] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/85 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(186,232,72,0.28)] hover:brightness-105 active:scale-[0.98] transition cursor-pointer"
          >
            <Check className="w-4 h-4 stroke-[2.5]" />
            <span>{isFood ? t.complete : t.saveAsZeroKcal}</span>
          </button>

          <button
            id="btn-result-edit"
            type="button"
            onClick={onEdit}
            className="flex-1 py-3.5 px-5 rounded-full bg-white/88 dark:bg-gradient-to-b dark:from-[#232d1b]/95 dark:to-[#172011]/95 hover:bg-white dark:hover:from-[#2a3621] border border-[#c7d6b3] dark:border-[#3e502d] text-[#17250e] dark:text-[#eef2e6] text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] active:scale-[0.98] transition cursor-pointer"
          >
            <Edit3 className="w-4 h-4" />
            <span>{t.editInput}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
