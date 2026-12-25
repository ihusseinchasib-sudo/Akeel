import { useState, useRef, useEffect, type ComponentType } from 'react';
import { Check, ArrowRight, ArrowLeft, Sun, Moon, Coffee, UtensilsCrossed } from 'lucide-react';
import { BreakfastIcon } from './BreakfastIcon';
import type { MealCategory } from '../types';
import { TRANSLATIONS, type EffectiveLanguage } from '../services/settings';

interface MealCategorySelectorProps {
  calories: number;
  onSelectCategory: (category: MealCategory) => void;
  onBack: () => void;
  effectiveLanguage?: EffectiveLanguage;
  isRTL?: boolean;
  isEditing?: boolean;
  initialCategory?: MealCategory | null;
}

export function MealCategorySelector({
  calories,
  onSelectCategory,
  onBack,
  effectiveLanguage = 'ar',
  isRTL = true,
  isEditing = false,
  initialCategory = null,
}: MealCategorySelectorProps) {
  const [selectedCategory, setSelectedCategory] = useState<MealCategory | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const selectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (selectTimerRef.current) clearTimeout(selectTimerRef.current);
    };
  }, []);

  const t = TRANSLATIONS[effectiveLanguage] || TRANSLATIONS.ar;

  const categories: { id: MealCategory; label: string; icon: ComponentType<{ className?: string }>; desc: string }[] = [
    { id: 'breakfast', label: t.breakfast, icon: BreakfastIcon, desc: t.breakfastDesc },
    { id: 'lunch', label: t.lunch, icon: Sun, desc: t.lunchDesc },
    { id: 'dinner', label: t.dinner, icon: Moon, desc: t.dinnerDesc },
    { id: 'snack', label: t.snack, icon: Coffee, desc: t.snackDesc },
  ];

  const handleSelect = (catId: MealCategory) => {
    setSelectedCategory(catId);
    setShowSuccess(true);
    if (selectTimerRef.current) clearTimeout(selectTimerRef.current);
    selectTimerRef.current = setTimeout(() => {
      selectTimerRef.current = null;
      onSelectCategory(catId);
    }, 750);
  };

  const title = isEditing
    ? t.confirmMealCategoryTitle ||
      (effectiveLanguage === 'ku'
        ? 'پشتڕاستکردنەوەی پۆلی ژەم'
        : effectiveLanguage === 'fa'
        ? 'تأیید دسته‌بندی وعده غذایی'
        : effectiveLanguage === 'tk'
        ? 'ناهار بۆلۆمچەسینی تاسدیقلاڭ'
        : effectiveLanguage === 'ar'
        ? 'تأكيد تصنيف الوجبة'
        : 'Confirm Meal Category')
    : t.selectMealCategoryTitle;

  const subtitle = isEditing
    ? t.confirmMealCategorySub ||
      (effectiveLanguage === 'ku'
        ? 'پۆلێک هەڵبژێرە بۆ پشتڕاستکردنەوە و پاشەکەوتکردن (بەیانیان، نیوەڕوان، ئێواران، سووکەژەم)'
        : effectiveLanguage === 'fa'
        ? 'دسته‌بندی را برای تأیید ذخیره انتخاب کنید (صبحانه، ناهار، شام، میان‌وعده)'
        : effectiveLanguage === 'tk'
        ? 'یاددا ساقلاماق ئۆچین بۆلۆم سایلاڭ (ارتیرلیک، گۆنورتانلیق، آقشاملیق، یەڭیل ناهارلار)'
        : effectiveLanguage === 'ar'
        ? 'اختر الفئة لتأكيد حفظ الوجبة (الريوق، الغداء، العشاء، وجبات خفيفة)'
        : 'Select category to confirm (Breakfast, Lunch, Dinner, Snack)')
    : t.selectMealCategorySub;

  return (
    <div
      id="meal-category-selector"
      dir={isRTL ? 'rtl' : 'ltr'}
      className="relative min-h-screen w-full overflow-x-hidden flex flex-col bg-gradient-to-b from-[#f3f7ec] via-[#ebf2df] to-[#e1ebd2] dark:from-[#0a1606] dark:via-[#0b1707] dark:to-[#071104] text-[#17250e] dark:text-[#f2f6eb] transition-colors"
    >
      {/* Lightweight GPU-isolated atmospheric glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden isolate"
      >
        <div
          className="absolute -top-6 -left-8 w-52 h-52 rounded-full blur-xl transform-gpu opacity-75 dark:opacity-90"
          style={{
            background:
              'radial-gradient(circle, rgba(146, 214, 58, 0.34) 0%, rgba(122, 188, 42, 0.14) 50%, transparent 74%)',
          }}
        />
        <div
          className="absolute top-[45%] -right-10 w-48 h-48 rounded-full blur-xl transform-gpu opacity-65 dark:opacity-80"
          style={{
            background:
              'radial-gradient(circle, rgba(114, 176, 40, 0.24) 0%, rgba(86, 140, 26, 0.08) 52%, transparent 74%)',
          }}
        />
      </div>

      {/* Main Content Container */}
      <div className="relative z-10 w-full max-w-lg mx-auto flex-1 flex flex-col px-4 safe-area-page-pt safe-area-page-pb sm:px-6">
        {/* Top Header */}
        <header className="flex items-center justify-between gap-2 mb-5">
          <div
            className="w-11 h-11 rounded-[15px] shrink-0 flex items-center justify-center bg-[#e8f1d8] dark:bg-[#192613]/95 border border-[#c7d7b3] dark:border-[#3c5128] shadow-[inset_0_1px_0_rgba(184,238,94,0.22),0_4px_12px_rgba(0,0,0,0.08)]"
            aria-hidden="true"
          >
            <UtensilsCrossed className="w-[21px] h-[21px] text-[#558c16] dark:text-[#b4ee62]" strokeWidth={2} />
          </div>

          <div className="flex-1 text-center px-1 min-w-0">
            <h1 className="font-bold text-[18px] sm:text-[20px] leading-tight tracking-tight text-[#17250e] dark:text-[#f4f7ef] truncate">
              {title}
            </h1>
            <p className="text-[11.5px] sm:text-xs text-[#5d6e4e] dark:text-[#96a388] mt-1 leading-snug line-clamp-2">
              {subtitle} ({(calories || 0).toLocaleString('en-US')} {t.calories})
            </p>
          </div>

          <button
            id="btn-back-category"
            type="button"
            onClick={onBack}
            disabled={showSuccess}
            aria-label={t.back}
            title={t.back}
            className="w-11 h-11 rounded-full shrink-0 flex items-center justify-center bg-white/85 dark:bg-[#162310]/95 hover:bg-white dark:hover:bg-[#1e2f16] border border-[#c7d7b3] dark:border-[#4b6430] text-[#17250e] dark:text-[#f2f6eb] shadow-[inset_0_1px_0_rgba(184,238,94,0.24),0_4px_14px_rgba(0,0,0,0.16)] active:scale-95 transition cursor-pointer disabled:opacity-50"
          >
            {isRTL ? (
              <ArrowLeft className="w-[19px] h-[19px]" strokeWidth={2.2} />
            ) : (
              <ArrowRight className="w-[19px] h-[19px]" strokeWidth={2.2} />
            )}
          </button>
        </header>

        {showSuccess ? (
          <div
            id="success-confirmation"
            className="my-auto py-14 px-6 rounded-[26px] bg-white/90 dark:bg-gradient-to-br dark:from-[#263a19]/92 dark:to-[#111b0b]/96 border border-[#ccd9ba] dark:border-[#3d5328] shadow-[inset_0_1px_0_rgba(188,236,96,0.24),0_14px_34px_rgba(4,9,2,0.5)] flex flex-col items-center justify-center space-y-4 animate-in fade-in zoom-in-95 duration-200"
          >
            <div className="w-16 h-16 rounded-full bg-gradient-to-b from-[#d8f374] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e] flex items-center justify-center shadow-[0_8px_24px_rgba(186,232,72,0.38)] animate-bounce">
              <Check className="w-8 h-8 stroke-[3]" />
            </div>
            <div className="text-center space-y-1">
              <h4 className="font-extrabold text-lg text-[#17250e] dark:text-[#f4f7ef]">{t.done}</h4>
              <p className="text-xs text-[#5d6e4e] dark:text-[#b4bea9]">
                {isEditing ? t.mealUpdatedSuccess || t.mealAddedSuccess : t.mealAddedSuccess}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {categories.map((cat) => {
              const Icon = cat.icon;
              const isSelected = selectedCategory === cat.id;
              const isOriginal = initialCategory === cat.id;

              return (
                <button
                  key={cat.id}
                  id={`btn-select-category-${cat.id}`}
                  type="button"
                  onClick={() => handleSelect(cat.id)}
                  className={`relative overflow-hidden p-4 sm:p-5 rounded-[24px] border transition-all flex flex-col items-start justify-between min-h-[122px] group cursor-pointer ${
                    isSelected
                      ? 'bg-gradient-to-b from-[#d8f374] via-[#c7eb5d] to-[#b4e44e] text-[#0c1506] border-[#ecfe9e] shadow-[0_10px_28px_rgba(186,232,72,0.3)] scale-[0.985]'
                      : isOriginal && !selectedCategory
                      ? 'bg-[#edf7da] dark:bg-gradient-to-br dark:from-[#293d1b]/95 dark:to-[#172410]/95 border-[#8bc930] dark:border-[#9ee042]/70 text-[#17250e] dark:text-[#f4f7ef] shadow-[inset_0_1px_0_rgba(188,236,96,0.28),0_10px_24px_rgba(4,9,2,0.35)]'
                      : 'bg-white/88 dark:bg-gradient-to-br dark:from-[#223417]/92 dark:via-[#15210e]/95 dark:to-[#111a0b]/96 border-[#ccd9ba] dark:border-[#3a4f26] text-[#17250e] dark:text-[#f2f6eb] hover:border-[#8bc930] dark:hover:border-[#6fa835] shadow-[0_10px_24px_rgba(32,52,18,0.05)] dark:shadow-[inset_0_1px_0_rgba(186,236,92,0.2),0_12px_28px_rgba(4,9,2,0.48)]'
                  } ${isRTL ? 'text-right' : 'text-left'}`}
                >
                  <div className="flex items-center justify-between w-full mb-3">
                    <div
                      className={`p-2.5 rounded-[14px] transition ${
                        isSelected
                          ? 'bg-[#0c1506]/10 text-[#0c1506]'
                          : 'bg-[#e8f1d8] dark:bg-[#1f2f16] border border-[#c7d7b3] dark:border-[#425a2b] text-[#558c16] dark:text-[#b4ee62] group-hover:scale-105'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>

                    <div className="flex items-center gap-1.5">
                      {isOriginal && (
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border transition ${
                            isSelected
                              ? 'bg-[#0c1506]/15 text-[#0c1506] border-[#0c1506]/20'
                              : 'bg-[#d6f09e]/60 dark:bg-[#a3e635]/15 text-[#38660a] dark:text-[#c5ef56] border-[#9fd648]/50'
                          }`}
                        >
                          {t.currentRecordedCategory ||
                            (effectiveLanguage === 'fa'
                              ? 'ثبت‌شده فعلی'
                              : effectiveLanguage === 'tk'
                              ? 'حاضیرکی بۆلۆم'
                              : effectiveLanguage === 'ar'
                              ? 'المسجلة حالياً'
                              : 'Current Category')}
                        </span>
                      )}
                      {isSelected && (
                        <div className="p-1 rounded-full bg-[#0c1506] text-[#c7eb5d]">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="block font-extrabold text-sm sm:text-base">{cat.label}</span>
                    <span
                      className={`block text-[11px] mt-0.5 ${
                        isSelected
                          ? 'text-[#0c1506]/80 font-medium'
                          : 'text-[#607250] dark:text-[#9ca890]'
                      }`}
                    >
                      {cat.desc}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
