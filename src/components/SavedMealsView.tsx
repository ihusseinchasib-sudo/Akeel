import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Bookmark,
  Search,
  Trash2,
  Flame,
  ChevronDown,
  ChevronUp,
  Plus,
  CheckCircle2,
  Calendar,
  X,
  Sparkles,
} from 'lucide-react';
import {
  getSavedMeals,
  deleteSavedMeal,
  type SavedMeal,
} from '../services/savedMealsService';
import { triggerSilentBackgroundCalculation } from '../services/mealCalculationService';
import { TRANSLATIONS, type EffectiveLanguage } from '../services/settings';
import { AppLogo } from './AppLogo';
import type { MealCategory } from '../types';

interface SavedMealsViewProps {
  onBack: () => void;
  onLogMealToToday: (meal: SavedMeal, category: MealCategory) => void;
  onMeasureMeal?: (meal: SavedMeal) => void;
  effectiveLanguage?: EffectiveLanguage;
  isRTL?: boolean;
}

const VIEW_COPY: Record<
  EffectiveLanguage,
  {
    headerTitle: string;
    searchPlaceholder: string;
    loggedSuccess: (name: string) => string;
    searchCount: (n: number) => string;
    totalCount: (n: number) => string;
    tapBookmarkHint: string;
    noSearchMatch: string;
    noMealsYet: string;
    emptyDesc: string;
    dishesCount: string;
    calUnit: string;
    textNote: string;
    deleteTitle: string;
    protein: string;
    carbs: string;
    fat: string;
    hideDishes: string;
    showDishes: string;
    logToToday: string;
    openInCalc: string;
    openInDescCalc: string;
    logMealTitle: string;
    selectCategoryPrompt: string;
    cancel: string;
    deleteModalTitle: string;
    deleteModalDesc: (name: string) => string;
    confirmDelete: string;
    dateLocale: string;
  }
> = {
  ar: {
    headerTitle: 'وجباتي المحفوظة',
    searchPlaceholder: 'ابحث في أكلاتك المحفوظة أو المكونات...',
    loggedSuccess: (name) => `تم تسجيل "${name}" بنجاح في وجبات اليوم!`,
    searchCount: (n) => `نتائج البحث: ${n} وجبة`,
    totalCount: (n) => `إجمالي الوجبات المحفوظة: ${n}`,
    tapBookmarkHint: 'اضغط أيقونة الحفظ عند قياس أي طبق',
    noSearchMatch: 'لم يتم العثور على أكلات مطابقة لبحثك',
    noMealsYet: 'لا توجد وجبات محفوظة بعد',
    emptyDesc: 'يمكنك حفظ أي وجبة تقوم بقياسها في شاشة النتيجة لتظهر هنا، وتتمكن من تسجيلها بضغطة زر واحدة في أي وقت دون الحاجة لإعادة التصوير أو الحساب.',
    dishesCount: 'أصناف',
    calUnit: 'سعرة',
    textNote: 'وصفة نصية',
    deleteTitle: 'حذف من المحفوظات',
    protein: 'بروتين',
    carbs: 'كارب',
    fat: 'دهون',
    hideDishes: 'إخفاء تفاصيل الأصناف',
    showDishes: 'عرض تفاصيل الأصناف والمكونات',
    logToToday: 'تسجيل في وجبات اليوم',
    openInCalc: 'فتح في شاشة الحساب',
    openInDescCalc: 'فتح في وصف الوجبة للحساب',
    logMealTitle: 'تسجيل الوجبة',
    selectCategoryPrompt: 'اختر تصنيف الوجبة لإضافتها إلى اليوم:',
    cancel: 'إلغاء',
    deleteModalTitle: 'حذف من وجباتي المحفوظة؟',
    deleteModalDesc: (name) => `هل أنت متأكد من حذف "${name}"؟ لن تتمكن من استعادتها.`,
    confirmDelete: 'تأكيد الحذف',
    dateLocale: 'ar-EG',
  },
  en: {
    headerTitle: 'My Saved Meals',
    searchPlaceholder: 'Search saved meals or ingredients...',
    loggedSuccess: (name) => `Successfully logged "${name}" to today's meals!`,
    searchCount: (n) => `Search results: ${n} meals`,
    totalCount: (n) => `Total saved meals: ${n}`,
    tapBookmarkHint: 'Tap bookmark icon when measuring',
    noSearchMatch: 'No matching meals found',
    noMealsYet: 'No saved meals yet',
    emptyDesc: 'Save any meal when measuring to quickly log it anytime with a single tap.',
    dishesCount: 'dishes',
    calUnit: 'kcal',
    textNote: 'Text note',
    deleteTitle: 'Delete',
    protein: 'Protein',
    carbs: 'Carbs',
    fat: 'Fat',
    hideDishes: 'Hide dish details',
    showDishes: 'Show dish details',
    logToToday: 'Log to Today',
    openInCalc: 'Open in Calculator',
    openInDescCalc: 'Open in Description to Calculate',
    logMealTitle: 'Log Meal',
    selectCategoryPrompt: 'Select meal category for today:',
    cancel: 'Cancel',
    deleteModalTitle: 'Delete from Saved Meals?',
    deleteModalDesc: (name) => `Are you sure you want to remove "${name}"?`,
    confirmDelete: 'Confirm Delete',
    dateLocale: 'en-US',
  },
  fa: {
    headerTitle: 'غذاهای ذخیره‌شده من',
    searchPlaceholder: 'جستجو در غذاهای ذخیره‌شده یا مواد...',
    loggedSuccess: (name) => `«${name}» با موفقیت در وعده‌های امروز ثبت شد!`,
    searchCount: (n) => `نتایج جستجو: ${n} وعده`,
    totalCount: (n) => `مجموع غذاهای ذخیره‌شده: ${n}`,
    tapBookmarkHint: 'هنگام اندازه‌گیری روی دکمه نشانک بزنید',
    noSearchMatch: 'غذای مطابقی پیدا نشد',
    noMealsYet: 'هنوز غذایی ذخیره نشده است',
    emptyDesc: 'می‌توانید هر وعده‌ای را که محاسبه می‌کنید ذخیره کنید تا هر زمان با یک لمس در وعده‌های امروز ثبت شود.',
    dishesCount: 'مورد',
    calUnit: 'کالری',
    textNote: 'یادداشت متنی',
    deleteTitle: 'حذف',
    protein: 'پروتئین',
    carbs: 'کربو',
    fat: 'چربی',
    hideDishes: 'پنهان کردن جزئیات اقلام',
    showDishes: 'نمایش جزئیات اقلام و مواد',
    logToToday: 'ثبت در وعده‌های امروز',
    openInCalc: 'باز کردن در ماشین‌حساب',
    openInDescCalc: 'باز کردن در توضیحات برای محاسبه',
    logMealTitle: 'ثبت وعده',
    selectCategoryPrompt: 'دسته‌بندی وعده را برای امروز انتخاب کنید:',
    cancel: 'انصراف',
    deleteModalTitle: 'حذف از غذاهای ذخیره‌شده؟',
    deleteModalDesc: (name) => `آیا از حذف «${name}» مطمئن هستید؟ این عمل قابل بازگشت نیست.`,
    confirmDelete: 'تأیید حذف',
    dateLocale: 'fa-IR',
  },
  ku: {
    headerTitle: 'ژەمە پاشەکەوتکراوەکانم',
    searchPlaceholder: 'گەڕان لە ژەمە پاشەکەوتکراوەکان یان پێکهاتەکان...',
    loggedSuccess: (name) => `"${name}" بە سەرکەوتوویی لە ژەمەکانی ئەمڕۆدا تۆمارکرا!`,
    searchCount: (n) => `ئەنجامی گەڕان: ${n} ژەم`,
    totalCount: (n) => `کۆی ژەمە پاشەکەوتکراوەکان: ${n}`,
    tapBookmarkHint: 'لە کاتی هەژمارکردندا دوگمەی پاشەکەوت دابگرە',
    noSearchMatch: 'هیچ خواردنێکی گونجاو نەدۆزرایەوە',
    noMealsYet: 'هێشتا هیچ ژەمێک پاشەکەوت نەکراوە',
    emptyDesc: 'دەتوانیت هەر ژەمێک هەژماری دەکەیت لێرە پاشەکەوتی بکەیت و بە یەک گرتە تۆماری بکەیتەوە.',
    dishesCount: 'بەش',
    calUnit: 'کالۆری',
    textNote: 'تێبینی دەقی',
    deleteTitle: 'سڕینەوە',
    protein: 'پڕۆتین',
    carbs: 'کارب',
    fat: 'چەوری',
    hideDishes: 'شاردنەوەی وردەکاری بەشەکان',
    showDishes: 'پیشاندانی وردەکاری پێکهاتەکان',
    logToToday: 'تۆمارکردن لە ژەمەکانی ئەمڕۆ',
    openInCalc: 'کردنەوە لە هەژمارکەر',
    openInDescCalc: 'کردنەوە لە وەسفی ژەم بۆ هەژمارکردن',
    logMealTitle: 'تۆمارکردنی ژەم',
    selectCategoryPrompt: 'پۆلی ژەمەکە بۆ ئەمڕۆ هەڵبژێرە:',
    cancel: 'پاشگەزبوونەوە',
    deleteModalTitle: 'سڕینەوە لە ژەمە پاشەکەوتکراوەکان؟',
    deleteModalDesc: (name) => `ئایا دڵنیایت لە سڕینەوەی "${name}"؟`,
    confirmDelete: 'سڕینەوە',
    dateLocale: 'ckb-IQ',
  },
  tk: {
    headerTitle: 'یاددا ساقلانان ناهارلاریم',
    searchPlaceholder: 'یاددا ساقلانان ناهارلاری یا-دا دۆزۆملەری گۆزلە...',
    loggedSuccess: (name) => `«${name}» شو گۆنکی ناهارلارا ئۆستۆنلۆکلی قوشولدی!`,
    searchCount: (n) => `گۆزلەگ نەتیجەلەری: ${n} ناهار`,
    totalCount: (n) => `جەمی یاددا ساقلانان: ${n}`,
    tapBookmarkHint: 'ئۆلچانیڭیزدە بەللیک نیشانینا باسیڭ',
    noSearchMatch: 'گۆزلەگیڭیزە لایق ناهار تاپیلمادی',
    noMealsYet: 'ئەنتەک یاددا ساقلانان ناهار یوق',
    emptyDesc: 'ایسلەندیک واقت بیر گئزەک باسیپ قوشماق ئۆچین ئۆلچان ناهاریڭیزی شو یەردە ساقلاپ بیلەرسیڭیز.',
    dishesCount: 'گۆرنۆش',
    calUnit: 'کالوری',
    textNote: 'تەکست بەللیگی',
    deleteTitle: 'پوز',
    protein: 'پروتئین',
    carbs: 'کارب',
    fat: 'یاغ',
    hideDishes: 'دۆزۆملەری گیزلە',
    showDishes: 'دۆزۆملەری وە بۆلەکلەری گۆرکەز',
    logToToday: 'شو گۆنکی ناهارلارا قوش',
    openInCalc: 'حاساپلایجیدا آچ',
    openInDescCalc: 'حاساپلاماق ئۆچین دۆشۆندیریشدە آچ',
    logMealTitle: 'ناهارنی یاز',
    selectCategoryPrompt: 'شو گۆن ئۆچین ناهار گۆرنۆشینی سایلاڭ:',
    cancel: 'یاتیر',
    deleteModalTitle: 'یاددا ساقلانانلاردان پوزمالیمی؟',
    deleteModalDesc: (name) => `«${name}» ناهارینی پوزماق ایسلەیارسیڭیزمی؟ ایزینا قایتاریپ بولماز.`,
    confirmDelete: 'پوزماغی تاسدیقلا',
    dateLocale: 'ar-EG',
  },
};

export const SavedMealsView: React.FC<SavedMealsViewProps> = ({
  onLogMealToToday,
  onMeasureMeal,
  effectiveLanguage = 'ar',
  isRTL = true,
}) => {
  const t = TRANSLATIONS[effectiveLanguage] || TRANSLATIONS.ar;
  const copy = VIEW_COPY[effectiveLanguage] || VIEW_COPY.ar;

  const [meals, setMeals] = useState<SavedMeal[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedMealId, setExpandedMealId] = useState<string | null>(null);
  const [mealToDelete, setMealToDelete] = useState<SavedMeal | null>(null);
  const [mealToLog, setMealToLog] = useState<SavedMeal | null>(null);
  const [justLoggedFeedback, setJustLoggedFeedback] = useState<string | null>(null);

  const retriedIdsRef = useRef<Set<string>>(new Set());
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setMeals(getSavedMeals());

    const handleUpdate = () => {
      setMeals(getSavedMeals());
    };

    window.addEventListener('akeel_saved_meals_changed', handleUpdate);
    return () => {
      window.removeEventListener('akeel_saved_meals_changed', handleUpdate);
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  useEffect(() => {
    meals.forEach((meal) => {
      if (meal.needsBackgroundCalc && !retriedIdsRef.current.has(meal.id)) {
        retriedIdsRef.current.add(meal.id);
        void triggerSilentBackgroundCalculation(
          meal.notes || meal.name,
          meal.image ? [meal.image] : [],
          effectiveLanguage,
          meal.id
        );
      }
    });
  }, [meals, effectiveLanguage]);

  const filteredMeals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return meals;
    return meals.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.notes && m.notes.toLowerCase().includes(q)) ||
        (m.summary && m.summary.toLowerCase().includes(q)) ||
        (m.dishes && m.dishes.some((d) => d.name.toLowerCase().includes(q)))
    );
  }, [meals, searchQuery]);

  const handleDeleteConfirm = () => {
    if (mealToDelete) {
      deleteSavedMeal(mealToDelete.id);
      if (expandedMealId === mealToDelete.id) {
        setExpandedMealId(null);
      }
      setMealToDelete(null);
    }
  };

  const handleSelectCategoryAndLog = (category: MealCategory) => {
    if (!mealToLog) return;
    const targetMeal = mealToLog;
    setMealToLog(null);
    onLogMealToToday(targetMeal, category);
    setJustLoggedFeedback(targetMeal.name);
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => {
      setJustLoggedFeedback(null);
      feedbackTimerRef.current = null;
    }, 2500);
  };

  const formatDateSafe = (ts: number) => {
    try {
      return new Date(ts).toLocaleDateString(copy.dateLocale, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return new Date(ts).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    }
  };

  const roundMacro = (val?: number) => Math.round(Math.max(0, val || 0) * 10) / 10;

  return (
    <div
      id="saved-meals-full-screen"
      className="relative min-h-screen w-full overflow-x-hidden flex flex-col font-sans bg-gradient-to-b from-[#f3f7ec] via-[#ebf2df] to-[#e1ebd2] dark:from-[#0a1606] dark:via-[#0b1707] dark:to-[#071104] text-[#17250e] dark:text-[#f2f6eb] transition-colors"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      {/* Lightweight GPU-isolated atmospheric glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden isolate"
      >
        <div
          className="absolute -top-6 -left-8 w-52 h-52 rounded-full blur-xl transform-gpu opacity-70 dark:opacity-90"
          style={{
            background:
              'radial-gradient(circle, rgba(146, 214, 58, 0.3) 0%, rgba(122, 188, 42, 0.12) 50%, transparent 74%)',
          }}
        />
        <div
          className="absolute top-[42%] -right-10 w-48 h-48 rounded-full blur-xl transform-gpu opacity-60 dark:opacity-80"
          style={{
            background:
              'radial-gradient(circle, rgba(114, 176, 40, 0.22) 0%, rgba(86, 140, 26, 0.08) 52%, transparent 74%)',
          }}
        />
      </div>

      {/* Top Glass Header */}
      <header className="sticky top-0 z-30 safe-area-top bg-[#f3f7ec]/85 dark:bg-[#0a1606]/85 backdrop-blur-md border-b border-[#ccd9ba]/80 dark:border-[#2a3b1d]">
        <div className="max-w-xl mx-auto px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[12px] bg-[#e6f2cf] dark:bg-[#1e2f16] border border-[#c0d59d] dark:border-[#3e5428] flex items-center justify-center text-[#558c16] dark:text-[#b4ee62]">
              <Bookmark className="w-4 h-4 fill-current" />
            </div>
            <h1 className="font-extrabold text-base sm:text-lg text-[#17250e] dark:text-[#f4f7ef] leading-tight flex items-center gap-2">
              <span>{copy.headerTitle}</span>
              <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-[#c5ef56]/30 dark:bg-[#a3e635]/20 text-[#3c6f0a] dark:text-[#c5ef56] border border-[#9fd648]/40">
                {meals.length}
              </span>
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0" dir="ltr">
            <AppLogo size={38} />
            <span className="font-extrabold text-xl sm:text-2xl tracking-tight text-[#17250e] dark:text-[#f2f6eb] font-sans">
              Akeel
            </span>
          </div>
        </div>
      </header>

      {/* Main Content Body */}
      <main className="relative z-10 flex-1 max-w-xl w-full mx-auto p-4 sm:p-6 flex flex-col space-y-4 safe-area-main-pb">
        {/* Search Bar */}
        <div className="relative">
          <Search
            className={`w-4 h-4 absolute top-1/2 -translate-y-1/2 text-[#647754] dark:text-[#8fa07f] ${
              isRTL ? 'right-4' : 'left-4'
            }`}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={copy.searchPlaceholder}
            className={`w-full py-3.5 rounded-[20px] bg-white/88 dark:bg-[#172310]/95 border border-[#c7d7b3] dark:border-[#374c24] text-xs sm:text-sm text-[#17250e] dark:text-[#f2f6eb] placeholder:text-[#7c8c6c] dark:placeholder:text-[#8b9880] focus:outline-none focus:border-[#78b824] dark:focus:border-[#a2dd46] transition-colors shadow-[0_6px_18px_rgba(32,52,18,0.04)] dark:shadow-[inset_0_1px_0_rgba(182,235,96,0.12)] ${
              isRTL ? 'pr-11 pl-4' : 'pl-11 pr-4'
            }`}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className={`absolute top-1/2 -translate-y-1/2 p-1 text-[#667757] hover:text-[#17250e] dark:text-[#98a48c] dark:hover:text-white cursor-pointer ${
                isRTL ? 'left-3.5' : 'right-3.5'
              }`}
              aria-label={t.close}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Feedback Alert if just logged a meal */}
        {justLoggedFeedback && (
          <div className="p-3.5 rounded-[20px] bg-[#dff3b7] dark:bg-[#233816] border border-[#9bd346] dark:border-[#598b24] text-[#284d06] dark:text-[#c7f268] text-xs sm:text-sm font-bold flex items-center gap-2.5 shadow-[0_8px_20px_rgba(164,226,64,0.2)] animate-in fade-in duration-200">
            <CheckCircle2 className="w-5 h-5 text-[#52910d] dark:text-[#b4ee62] shrink-0" />
            <span>{copy.loggedSuccess(justLoggedFeedback)}</span>
          </div>
        )}

        {/* Meals Count Summary Banner */}
        <div className="flex items-center justify-between text-xs text-[#5d6e4e] dark:text-[#96a388] px-1">
          <span className="font-semibold">
            {searchQuery
              ? copy.searchCount(filteredMeals.length)
              : copy.totalCount(meals.length)}
          </span>
          <span className="text-[11px] opacity-85">{copy.tapBookmarkHint}</span>
        </div>

        {/* Empty State */}
        {filteredMeals.length === 0 ? (
          <div className="py-16 text-center space-y-4 bg-white/88 dark:bg-gradient-to-br dark:from-[#213316]/92 dark:to-[#121c0c]/96 rounded-[26px] border border-[#ccd9ba] dark:border-[#394e26] p-6 shadow-[0_12px_28px_rgba(32,52,18,0.06)] dark:shadow-[inset_0_1px_0_rgba(186,236,92,0.18),0_14px_34px_rgba(4,9,2,0.48)]">
            <div className="w-16 h-16 rounded-[20px] bg-[#e6f2cf] dark:bg-[#1f3016] border border-[#c0d59d] dark:border-[#3e5428] text-[#558c16] dark:text-[#b4ee62] mx-auto flex items-center justify-center">
              <Bookmark className="w-8 h-8 stroke-[1.6]" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-[#17250e] dark:text-[#f2f6eb]">
                {searchQuery ? copy.noSearchMatch : copy.noMealsYet}
              </h3>
              <p className="text-xs text-[#5d6e4e] dark:text-[#98a48c] max-w-sm mx-auto leading-relaxed">
                {copy.emptyDesc}
              </p>
            </div>
          </div>
        ) : (
          /* List of Saved Meals Cards */
          <div className="space-y-3.5">
            {filteredMeals.map((meal) => {
              const isExpanded = expandedMealId === meal.id;
              const formattedDate = formatDateSafe(meal.createdAt);
              const roundedCalories = Math.round(Math.max(0, meal.calories || 0));

              return (
                <div
                  key={meal.id}
                  id={`saved-meal-card-${meal.id}`}
                  className="bg-white/88 dark:bg-gradient-to-br dark:from-[#233617]/92 dark:via-[#15220e]/95 dark:to-[#101a0a]/96 rounded-[26px] border border-[#ccd9ba] dark:border-[#3b5026] p-4 sm:p-5 shadow-[0_10px_26px_rgba(32,52,18,0.06)] dark:shadow-[inset_0_1px_0_rgba(186,236,92,0.2),0_12px_30px_rgba(4,9,2,0.5)] transition-all hover:border-[#89c72e] dark:hover:border-[#6da533]"
                >
                  {/* Top Row: Title, Date, Calorie Badge, and Delete Button */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-extrabold text-base sm:text-lg text-[#17250e] dark:text-[#f4f7ef] leading-snug">
                        {meal.name}
                      </h3>
                      <div className="flex items-center gap-2 text-[11px] text-[#667757] dark:text-[#94a287] mt-1">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{formattedDate}</span>
                        {meal.dishes && meal.dishes.length > 0 && (
                          <>
                            <span>•</span>
                            <span>
                              {meal.dishes.length} {copy.dishesCount}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="py-1 px-3 rounded-full bg-[#e6f2cf] dark:bg-[#243817] text-[#457b10] dark:text-[#bef264] border border-[#bfd59a] dark:border-[#415c29] font-mono font-black text-xs sm:text-sm flex items-center gap-1.5">
                        <Flame className="w-3.5 h-3.5 text-[#5b9b13] dark:text-[#b4ee62]" />
                        {roundedCalories > 0 ? (
                          <>
                            <span>{roundedCalories.toLocaleString('en-US')}</span>
                            <span className="text-[10px] font-sans font-semibold opacity-90">
                              {copy.calUnit}
                            </span>
                          </>
                        ) : (
                          <span className="text-[11px] font-sans font-bold">
                            {copy.textNote}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setMealToDelete(meal)}
                        className="p-2 rounded-full text-[#6c7d5d] dark:text-[#98a48c] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
                        title={copy.deleteTitle}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Summary if available */}
                  {meal.summary && (
                    <p className="text-xs text-[#4f6140] dark:text-[#b4c1a6] mt-2.5 line-clamp-2 leading-relaxed">
                      {meal.summary}
                    </p>
                  )}

                  {/* Macronutrients Badges */}
                  <div className="flex items-center gap-2 mt-3 pt-3 border-t border-[#d8e4c7] dark:border-[#2c3d1e] flex-wrap">
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#e7f4cf] dark:bg-[#223516] text-[#4b8511] dark:text-[#a8e84e] border border-[#c3d99c] dark:border-[#3c5625] font-mono">
                      {copy.protein}: {roundMacro(meal.nutrients?.protein)}g
                    </span>
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-500/12 dark:bg-amber-950/45 text-amber-800 dark:text-[#f3c64f] border border-amber-400/35 dark:border-amber-700/45 font-mono">
                      {copy.carbs}: {roundMacro(meal.nutrients?.carbs)}g
                    </span>
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-orange-500/12 dark:bg-orange-950/45 text-orange-800 dark:text-[#ec8f4e] border border-orange-400/35 dark:border-orange-700/45 font-mono">
                      {copy.fat}: {roundMacro(meal.nutrients?.fat)}g
                    </span>
                  </div>

                  {/* Expandable Dishes Breakdown */}
                  {meal.dishes && meal.dishes.length > 0 && (
                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() => setExpandedMealId(isExpanded ? null : meal.id)}
                        className="text-xs font-semibold text-[#5b6d4c] hover:text-[#17250e] dark:text-[#a2b095] dark:hover:text-[#e6f0d8] flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <span>{isExpanded ? copy.hideDishes : copy.showDishes}</span>
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>

                      {isExpanded && (
                        <div className="mt-2.5 divide-y divide-[#d9e4c8] dark:divide-[#29381e] rounded-[18px] bg-[#f4f8ee] dark:bg-[#172212]/95 border border-[#c9d7b5] dark:border-[#324225] overflow-hidden p-2.5 space-y-1 animate-in fade-in duration-150">
                          {meal.dishes.map((dish, dIdx) => (
                            <div key={dIdx} className="flex items-center justify-between text-xs py-1.5 px-1.5">
                              <div>
                                <span className="font-bold text-[#17250e] dark:text-[#eef3e6] block">
                                  {dish.name}
                                </span>
                                {dish.portion && (
                                  <span className="text-[10px] text-[#667757] dark:text-[#96a388]">
                                    {dish.portion}
                                  </span>
                                )}
                              </div>
                              <span className="font-mono font-bold text-[#4b8511] dark:text-[#b4ee62]">
                                {Math.round(Math.max(0, dish.calories || 0)).toLocaleString('en-US')} {copy.calUnit}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="mt-4 pt-3.5 border-t border-[#d8e4c7] dark:border-[#2c3d1e] flex items-center gap-2.5">
                    {roundedCalories > 0 ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setMealToLog(meal)}
                          className="flex-1 py-2.5 px-4 rounded-full bg-gradient-to-b from-[#d8f374] via-[#c7eb5d] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/85 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-[0_6px_18px_rgba(186,232,72,0.22)] hover:brightness-105 transition active:scale-[0.98] cursor-pointer"
                        >
                          <Plus className="w-4 h-4 stroke-[2.5]" />
                          <span>{copy.logToToday}</span>
                        </button>

                        {onMeasureMeal && (
                          <button
                            type="button"
                            onClick={() => onMeasureMeal(meal)}
                            className="p-2.5 rounded-full bg-[#f4f8ee] dark:bg-[#1a2713] border border-[#c7d7b3] dark:border-[#3c5029] text-[#4c7f14] dark:text-[#b4ee62] hover:brightness-95 dark:hover:brightness-110 transition cursor-pointer"
                            title={copy.openInCalc}
                          >
                            <Sparkles className="w-4 h-4" />
                          </button>
                        )}
                      </>
                    ) : (
                      onMeasureMeal && (
                        <button
                          type="button"
                          onClick={() => onMeasureMeal(meal)}
                          className="flex-1 py-2.5 px-4 rounded-full bg-gradient-to-b from-[#d8f374] via-[#c7eb5d] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/85 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-[0_6px_18px_rgba(186,232,72,0.22)] hover:brightness-105 transition active:scale-[0.98] cursor-pointer"
                        >
                          <Sparkles className="w-4 h-4" />
                          <span>{copy.openInDescCalc}</span>
                        </button>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Category Selection Modal for Quick Logging */}
      {mealToLog && (
        <div
          id="select-category-for-saved-meal-modal"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          dir={isRTL ? 'rtl' : 'ltr'}
        >
          <div className="w-full max-w-sm bg-white dark:bg-gradient-to-b dark:from-[#1d2c14] dark:to-[#111b0b] rounded-[26px] border border-[#ccd9ba] dark:border-[#3c5128] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#d8e4c7] dark:border-[#2c3d1e] pb-3">
              <div>
                <h4 className="font-black text-base text-[#17250e] dark:text-[#f4f7ef]">
                  {copy.logMealTitle}
                </h4>
                <p className="text-xs text-[#5d6e4e] dark:text-[#98a48c] mt-0.5">
                  {mealToLog.name} ({Math.round(Math.max(0, mealToLog.calories || 0)).toLocaleString('en-US')} {copy.calUnit})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMealToLog(null)}
                className="p-1.5 rounded-full text-[#667757] hover:text-[#17250e] dark:text-[#98a48c] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                aria-label={t.close}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs font-bold text-[#4f6140] dark:text-[#cdd6c1]">
              {copy.selectCategoryPrompt}
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              {[
                { id: 'breakfast' as MealCategory, label: t.breakfast },
                { id: 'lunch' as MealCategory, label: t.lunch },
                { id: 'dinner' as MealCategory, label: t.dinner },
                { id: 'snack' as MealCategory, label: t.snack },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategoryAndLog(cat.id)}
                  className="p-3.5 rounded-[18px] border border-[#c7d7b3] dark:border-[#3b5028] bg-[#f4f8ee] dark:bg-[#172410] hover:border-[#8bc930] hover:bg-[#e5f3c8] dark:hover:bg-[#243917] text-[#17250e] dark:text-[#eef3e6] font-bold text-xs flex items-center justify-center transition active:scale-95 cursor-pointer"
                >
                  <span>{cat.label}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setMealToLog(null)}
              className="w-full py-2.5 rounded-full border border-[#c7d7b3] dark:border-[#3b5028] text-xs font-bold text-[#5d6e4e] dark:text-[#cdd6c1] hover:bg-black/5 dark:hover:bg-white/5 transition cursor-pointer"
            >
              {copy.cancel}
            </button>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {mealToDelete && (
        <div
          id="confirm-delete-saved-meal-modal"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          dir={isRTL ? 'rtl' : 'ltr'}
        >
          <div className="w-full max-w-sm bg-white dark:bg-gradient-to-b dark:from-[#1d2c14] dark:to-[#111b0b] rounded-[26px] border border-[#ccd9ba] dark:border-[#3c5128] p-5 shadow-2xl space-y-3.5 text-center">
            <div className="w-12 h-12 rounded-2xl bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20 mx-auto flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-extrabold text-base text-[#17250e] dark:text-[#f4f7ef] mb-1">
                {copy.deleteModalTitle}
              </h4>
              <p className="text-xs text-[#5d6e4e] dark:text-[#a2af95] leading-relaxed">
                {copy.deleteModalDesc(mealToDelete.name)}
              </p>
            </div>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setMealToDelete(null)}
                className="flex-1 py-2.5 px-3 rounded-full bg-[#f3f7ec] dark:bg-[#1e2c16] border border-[#c7d7b3] dark:border-[#3b5028] text-xs font-bold text-[#17250e] dark:text-[#eef3e6] transition cursor-pointer"
              >
                {copy.cancel}
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                className="flex-1 py-2.5 px-3 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition shadow-xs cursor-pointer"
              >
                {copy.confirmDelete}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
