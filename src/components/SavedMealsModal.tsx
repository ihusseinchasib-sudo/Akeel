import { useState, useEffect, useMemo, useRef } from 'react';
import {
  Bookmark,
  X,
  Search,
  Plus,
  Trash2,
  Flame,
  Info,
  CheckCircle2,
} from 'lucide-react';
import {
  getSavedMeals,
  deleteSavedMeal,
  type SavedMeal,
} from '../services/savedMealsService';
import type { EffectiveLanguage } from '../services/settings';

interface SavedMealsModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: 'picker' | 'manager';
  onSelectMeal?: (meal: SavedMeal) => void;
  effectiveLanguage?: EffectiveLanguage;
  isRTL?: boolean;
}

const MODAL_COPY: Record<
  EffectiveLanguage,
  {
    title: string;
    pickerDesc: string;
    managerDesc: string;
    closeAria: string;
    searchPlaceholder: string;
    noSearchMatch: string;
    noMealsYet: string;
    emptyHint: string;
    calUnit: string;
    textNote: string;
    viewDetails: string;
    deleteTitle: string;
    proteinShort: string;
    carbsShort: string;
    fatShort: string;
    protein: string;
    carbs: string;
    fat: string;
    savedDescReady: string;
    selected: string;
    add: string;
    footerHint: string;
    close: string;
    totalCalories: string;
    dishesTitle: string;
    deleteBtn: string;
    addToCurrent: string;
    deleteModalTitle: string;
    deleteModalDesc: (name: string) => string;
    cancel: string;
    confirmDelete: string;
    dateLocale: string;
  }
> = {
  ar: {
    title: 'الأكلات المحفوظة',
    pickerDesc: 'اضغط على أي أكلة لنسخ نصها إلى وصف الوجبة (ويمكنك إضافة وجبة أخرى)',
    managerDesc: 'عرض تفاصيل وجباتك المفضلة والمحفوظة وحذفها',
    closeAria: 'إغلاق',
    searchPlaceholder: 'ابحث باسم الأكلة أو المكونات...',
    noSearchMatch: 'لم يتم العثور على أكلات مطابقة لبحثك',
    noMealsYet: 'لا توجد أكلات محفوظة حتى الآن',
    emptyHint: 'عند قياس أي وجبة مستقبلاً، اضغط على زر الحفظ لحفظها هنا والوصول إليها بسرعة في أي وقت.',
    calUnit: 'سعرة',
    textNote: 'وصفة نصية',
    viewDetails: 'عرض التفاصيل',
    deleteTitle: 'حذف من المحفوظات',
    proteinShort: 'بروتين',
    carbsShort: 'كارب',
    fatShort: 'دهون',
    protein: 'بروتين',
    carbs: 'كارب',
    fat: 'دهون',
    savedDescReady: 'محفوظة من الوصف • جاهزة للإضافة',
    selected: 'تم الاختيار',
    add: 'إضافة',
    footerHint: 'لحفظ أي وجبة: اضغط زر الحفظ في شاشة السعرات',
    close: 'إغلاق',
    totalCalories: 'إجمالي السعرات الحرارية',
    dishesTitle: 'تفاصيل المكونات والأصناف:',
    deleteBtn: 'حذف',
    addToCurrent: 'إضافة إلى الوجبة الحالية',
    deleteModalTitle: 'حذف من الأكلات المحفوظة؟',
    deleteModalDesc: (name) => `هل أنت متأكد من حذف "${name}" من قائمتك المحفوظة؟`,
    cancel: 'إلغاء',
    confirmDelete: 'تأكيد الحذف',
    dateLocale: 'ar-EG',
  },
  en: {
    title: 'Saved Meals',
    pickerDesc: 'Tap any meal to copy its text into your meal description',
    managerDesc: 'View details and manage your saved favorite meals',
    closeAria: 'Close',
    searchPlaceholder: 'Search by meal name or dishes...',
    noSearchMatch: 'No matching saved meals found',
    noMealsYet: 'No saved meals yet',
    emptyHint: 'After measuring any meal, tap the bookmark save button to access it quickly anytime.',
    calUnit: 'kcal',
    textNote: 'Text note',
    viewDetails: 'View details',
    deleteTitle: 'Delete',
    proteinShort: 'P',
    carbsShort: 'C',
    fatShort: 'F',
    protein: 'Protein',
    carbs: 'Carbs',
    fat: 'Fat',
    savedDescReady: 'Saved description • Ready to insert',
    selected: 'Selected',
    add: 'Add',
    footerHint: 'To save meals: tap bookmark in results',
    close: 'Close',
    totalCalories: 'Total Calories',
    dishesTitle: 'Dishes & Portions:',
    deleteBtn: 'Delete',
    addToCurrent: 'Add to current meal',
    deleteModalTitle: 'Delete from Saved Meals?',
    deleteModalDesc: (name) => `Are you sure you want to remove "${name}"?`,
    cancel: 'Cancel',
    confirmDelete: 'Confirm Delete',
    dateLocale: 'en-US',
  },
  fa: {
    title: 'غذاهای ذخیره‌شده',
    pickerDesc: 'روی هر غذا بزنید تا متن آن به توضیحات وعده اضافه شود',
    managerDesc: 'مشاهده جزئیات و مدیریت غذاهای محبوب ذخیره‌شده',
    closeAria: 'بستن',
    searchPlaceholder: 'جستجو با نام غذا یا مواد تشکیل‌دهنده...',
    noSearchMatch: 'غذای مطابقی با جستجوی شما پیدا نشد',
    noMealsYet: 'هنوز غذایی ذخیره نشده است',
    emptyHint: 'پس از محاسبه هر وعده، دکمه نشانک را بزنید تا همیشه سریع به آن دسترسی داشته باشید.',
    calUnit: 'کالری',
    textNote: 'یادداشت متنی',
    viewDetails: 'مشاهده جزئیات',
    deleteTitle: 'حذف از ذخیره‌شده‌ها',
    proteinShort: 'پروتئین',
    carbsShort: 'کربو',
    fatShort: 'چربی',
    protein: 'پروتئین',
    carbs: 'کربوهیدرات',
    fat: 'چربی',
    savedDescReady: 'ذخیره‌شده از توضیحات • آماده افزودن',
    selected: 'انتخاب شد',
    add: 'افزودن',
    footerHint: 'برای ذخیره: دکمه نشانک را در صفحه نتیجه بزنید',
    close: 'بستن',
    totalCalories: 'مجموع کالری',
    dishesTitle: 'جزئیات مواد و اقلام:',
    deleteBtn: 'حذف',
    addToCurrent: 'افزودن به وعده فعلی',
    deleteModalTitle: 'حذف از غذاهای ذخیره‌شده؟',
    deleteModalDesc: (name) => `آیا از حذف «${name}» مطمئن هستید؟`,
    cancel: 'انصراف',
    confirmDelete: 'تأیید حذف',
    dateLocale: 'fa-IR',
  },
  ku: {
    title: 'خواردنە پاشەکەوتکراوەکان',
    pickerDesc: 'گرتە لە هەر خواردنێک بکە بۆ زیادکردنی دەقەکەی بۆ وەسفی ژەمەکە',
    managerDesc: 'بینینی وردەکاری و بەڕێوەبردنی ژەمە پاشەکەوتکراوەکان',
    closeAria: 'داخستن',
    searchPlaceholder: 'گەڕان بە ناوی خواردن یان پێکهاتەکان...',
    noSearchMatch: 'هیچ خواردنێکی گونجاو نەدۆزرایەوە',
    noMealsYet: 'هێشتا هیچ خواردنێک پاشەکەوت نەکراوە',
    emptyHint: 'دوای هەژمارکردنی هەر ژەمێک، دوگمەی پاشەکەوت دابگرە بۆ دەستگەیشتنی خێرا.',
    calUnit: 'کالۆری',
    textNote: 'تێبینی دەقی',
    viewDetails: 'بینینی وردەکاری',
    deleteTitle: 'سڕینەوە لە پاشەکەوتکراوەکان',
    proteinShort: 'پڕۆتین',
    carbsShort: 'کارب',
    fatShort: 'چەوری',
    protein: 'پڕۆتین',
    carbs: 'کاربۆهیدرات',
    fat: 'چەوری',
    savedDescReady: 'پاشەکەوتکراو لە وەسف • ئامادەیە بۆ زیادکردن',
    selected: 'هەڵبژێردرا',
    add: 'زیادکردن',
    footerHint: 'بۆ پاشەکەوتکردن: دوگمەی پاشەکەوت لە ئەنجامەکان دابگرە',
    close: 'داخستن',
    totalCalories: 'کۆی گشتی کالۆری',
    dishesTitle: 'وردەکاری پێکهاتەکان:',
    deleteBtn: 'سڕینەوە',
    addToCurrent: 'زیادکردن بۆ ژەمی ئێستا',
    deleteModalTitle: 'سڕینەوە لە پاشەکەوتکراوەکان؟',
    deleteModalDesc: (name) => `ئایا دڵنیایت لە سڕینەوەی "${name}"؟`,
    cancel: 'پاشگەزبوونەوە',
    confirmDelete: 'سڕینەوە',
    dateLocale: 'ckb-IQ',
  },
  tk: {
    title: 'یاددا ساقلانان ناهارلار',
    pickerDesc: 'ناهارنیڭ تەکستینی دۆشۆندیریشە قوشماق ئۆچین ایسلان ناهاراڭیزا باسیڭ',
    managerDesc: 'یاددا ساقلانان هالایان ناهارلاریڭیزی گۆرۆڭ وە دولاندیریڭ',
    closeAria: 'یاپ',
    searchPlaceholder: 'ناهارنیڭ آدی یا-دا دۆزۆملەری بویونچا گۆزلە...',
    noSearchMatch: 'گۆزلەگیڭیزە لایق ناهار تاپیلمادی',
    noMealsYet: 'ئەنتەک یاددا ساقلانان ناهار یوق',
    emptyHint: 'ایسلەندیک ناهاری ئۆلچانیڭیزدەن سوڭ، ایسلەندیک واقت چالت تاپماق ئۆچین بەللیک دۆومەسینە باسیڭ.',
    calUnit: 'کالوری',
    textNote: 'تەکست بەللیگی',
    viewDetails: 'جیکمە-جیکلیکلری گۆر',
    deleteTitle: 'پوز',
    proteinShort: 'پ',
    carbsShort: 'ک',
    fatShort: 'ی',
    protein: 'پروتئین',
    carbs: 'کارب',
    fat: 'یاغ',
    savedDescReady: 'دۆشۆندیریشدەن ساقلاندی • قوشماغا تایار',
    selected: 'سایلاندی',
    add: 'قوش',
    footerHint: 'ساقلاماق ئۆچین: نەتیجە صاحیپاسیندا بەللیک دۆومەسینە باسیڭ',
    close: 'یاپ',
    totalCalories: 'جەمی کالوری',
    dishesTitle: 'دۆزۆملەر وە بۆلەکلەر:',
    deleteBtn: 'پوز',
    addToCurrent: 'حاضیرکی ناهارا قوش',
    deleteModalTitle: 'یاددا ساقلانانلاردان پوزمالیمی؟',
    deleteModalDesc: (name) => `«${name}» ناهارینی ساناودان پوزماق ایسلەیارسیڭیزمی؟`,
    cancel: 'یاتیر',
    confirmDelete: 'پوزماغی تاسدیقلا',
    dateLocale: 'ar-EG',
  },
};

export function SavedMealsModal({
  isOpen,
  onClose,
  mode = 'picker',
  onSelectMeal,
  effectiveLanguage = 'ar',
  isRTL = true,
}: SavedMealsModalProps) {
  const copy = MODAL_COPY[effectiveLanguage] || MODAL_COPY.ar;
  const [meals, setMeals] = useState<SavedMeal[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMealForDetail, setSelectedMealForDetail] = useState<SavedMeal | null>(null);
  const [mealToDelete, setMealToDelete] = useState<SavedMeal | null>(null);
  const [appliedFeedback, setAppliedFeedback] = useState<string | null>(null);
  const applyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (applyTimerRef.current) clearTimeout(applyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setAppliedFeedback(null);
    setMeals(getSavedMeals());

    const handleUpdate = () => {
      setMeals(getSavedMeals());
    };

    window.addEventListener('akeel_saved_meals_changed', handleUpdate);
    return () => window.removeEventListener('akeel_saved_meals_changed', handleUpdate);
  }, [isOpen]);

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

  if (!isOpen) return null;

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

  const handleSelect = (meal: SavedMeal) => {
    if (onSelectMeal) {
      setAppliedFeedback(meal.name);
      if (applyTimerRef.current) clearTimeout(applyTimerRef.current);
      applyTimerRef.current = setTimeout(() => {
        applyTimerRef.current = null;
        onSelectMeal(meal);
        onClose();
      }, 250);
    } else {
      setSelectedMealForDetail(meal);
    }
  };

  const handleDeleteConfirm = () => {
    if (mealToDelete) {
      deleteSavedMeal(mealToDelete.id);
      if (selectedMealForDetail?.id === mealToDelete.id) {
        setSelectedMealForDetail(null);
      }
      setMealToDelete(null);
    }
  };

  return (
    <div
      id="saved-meals-modal-overlay"
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center px-3 sm:px-5 safe-area-modal-p animate-in fade-in duration-200"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      <div className="w-full max-w-lg max-h-[90vh] bg-[#f7faf2] dark:bg-gradient-to-b dark:from-[#1d2c14] dark:to-[#101a0a] rounded-[28px] border border-[#c7d7b3] dark:border-[#3c5128] shadow-2xl flex flex-col overflow-hidden text-[#17250e] dark:text-[#f2f6eb]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#d8e4c7] dark:border-[#2e401f] flex items-center justify-between gap-3 bg-[#eff5e6]/80 dark:bg-[#172410]/90">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[13px] bg-[#e6f2cf] dark:bg-[#223516] border border-[#c0d59d] dark:border-[#3e5428] flex items-center justify-center text-[#558c16] dark:text-[#b4ee62]">
              <Bookmark className="w-5 h-5 fill-none" />
            </div>
            <div>
              <h3 className="font-bold text-base sm:text-lg text-[#17250e] dark:text-[#f4f7ef] flex items-center gap-2">
                <span>{copy.title}</span>
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-[#c5ef56]/30 dark:bg-[#a3e635]/20 text-[#3c6f0a] dark:text-[#c5ef56]">
                  {meals.length}
                </span>
              </h3>
              <p className="text-xs text-[#5d6e4e] dark:text-[#96a388]">
                {mode === 'picker' ? copy.pickerDesc : copy.managerDesc}
              </p>
            </div>
          </div>

          <button
            id="btn-close-saved-meals"
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center bg-white/80 dark:bg-[#192613] border border-[#c7d7b3] dark:border-[#3c5128] text-[#5d6e4e] dark:text-[#cdd6c1] hover:text-[#17250e] dark:hover:text-white transition cursor-pointer"
            aria-label={copy.closeAria}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Bar */}
        <div className="p-3.5 sm:p-4 border-b border-[#d8e4c7] dark:border-[#2e401f]">
          <div className="relative">
            <Search
              className={`w-4 h-4 absolute top-1/2 -translate-y-1/2 text-[#647754] dark:text-[#8fa07f] ${
                isRTL ? 'right-3.5' : 'left-3.5'
              }`}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className={`w-full py-2.5 rounded-[16px] bg-white dark:bg-[#162210] border border-[#c7d7b3] dark:border-[#364a24] text-xs sm:text-sm text-[#17250e] dark:text-[#f2f6eb] placeholder:text-[#7c8c6c] dark:placeholder:text-[#8b9880] focus:outline-none focus:border-[#78b824] dark:focus:border-[#a2dd46] ${
                isRTL ? 'pr-10 pl-3.5' : 'pl-10 pr-3.5'
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className={`absolute top-1/2 -translate-y-1/2 p-1 text-[#667757] dark:text-[#98a48c] ${
                  isRTL ? 'left-3' : 'right-3'
                }`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Meals List */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-2.5">
          {filteredMeals.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#e6f2cf] dark:bg-[#1f3016] border border-[#c0d59d] dark:border-[#3e5428] mx-auto flex items-center justify-center text-[#558c16] dark:text-[#b4ee62]">
                <Bookmark className="w-6 h-6 stroke-[1.6]" />
              </div>
              <p className="text-xs sm:text-sm font-bold text-[#17250e] dark:text-[#eef3e6]">
                {searchQuery ? copy.noSearchMatch : copy.noMealsYet}
              </p>
              <p className="text-[11px] text-[#5d6e4e] dark:text-[#98a48c] max-w-xs mx-auto">
                {copy.emptyHint}
              </p>
            </div>
          ) : (
            filteredMeals.map((meal) => {
              const isApplied = appliedFeedback === meal.name;
              const roundedCalories = Math.round(Math.max(0, meal.calories || 0));
              return (
                <div
                  key={meal.id}
                  id={`saved-meal-card-${meal.id}`}
                  className={`w-full text-start p-3.5 sm:p-4 rounded-[20px] border transition-all flex flex-col gap-2.5 relative group ${
                    isApplied
                      ? 'bg-[#e1f4ba] dark:bg-[#253b16] border-[#8bc930] shadow-sm'
                      : 'bg-white dark:bg-[#182411]/90 hover:border-[#8bc930] border-[#c9d7b5] dark:border-[#354924]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div
                      onClick={() => handleSelect(meal)}
                      className="flex-1 cursor-pointer min-w-0 pe-1"
                    >
                      <h4 className="font-bold text-sm sm:text-base text-[#17250e] dark:text-[#f4f7ef] leading-snug line-clamp-2 hover:text-[#4b8511] dark:hover:text-[#bef264] transition-colors">
                        {meal.name}
                      </h4>
                      {meal.summary && (
                        <p className="text-[11px] text-[#5d6e4e] dark:text-[#98a48c] mt-0.5 line-clamp-1">
                          {meal.summary}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="py-1 px-2.5 rounded-full bg-[#e6f2cf] dark:bg-[#243817] text-[#457b10] dark:text-[#bef264] border border-[#bfd59a] dark:border-[#415c29] font-mono font-bold text-xs flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5 text-[#5b9b13] dark:text-[#b4ee62]" />
                        {roundedCalories > 0 ? (
                          <>
                            <span>{roundedCalories.toLocaleString('en-US')}</span>
                            <span className="text-[10px] font-sans font-normal opacity-80">
                              {copy.calUnit}
                            </span>
                          </>
                        ) : (
                          <span className="text-[10px] font-sans font-bold">
                            {copy.textNote}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedMealForDetail(meal);
                        }}
                        className="p-1.5 rounded-full text-[#667757] dark:text-[#98a48c] hover:text-[#17250e] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
                        title={copy.viewDetails}
                      >
                        <Info className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMealToDelete(meal);
                        }}
                        className="p-1.5 rounded-full text-[#667757] dark:text-[#98a48c] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
                        title={copy.deleteTitle}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Macronutrients Row */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#d9e4c8] dark:border-[#2c3d1e]">
                    {roundedCalories > 0 ||
                    meal.nutrients?.protein ||
                    meal.nutrients?.carbs ||
                    meal.nutrients?.fat ? (
                      <div className="flex items-center gap-1.5 text-[11px] font-mono flex-wrap">
                        <span className="px-2 py-0.5 rounded-full bg-[#e6f2cf] dark:bg-[#213315] text-[#457b10] dark:text-[#a8e84e]">
                          {copy.proteinShort}: <strong className="font-bold">{roundMacro(meal.nutrients?.protein)}g</strong>
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/12 dark:bg-amber-950/45 text-amber-800 dark:text-[#f3c64f]">
                          {copy.carbsShort}: <strong className="font-bold">{roundMacro(meal.nutrients?.carbs)}g</strong>
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-orange-500/12 dark:bg-orange-950/45 text-orange-800 dark:text-[#ec8f4e]">
                          {copy.fatShort}: <strong className="font-bold">{roundMacro(meal.nutrients?.fat)}g</strong>
                        </span>
                      </div>
                    ) : (
                      <span className="text-[11px] text-[#5d6e4e] dark:text-[#98a48c]">
                        {copy.savedDescReady}
                      </span>
                    )}

                    {mode === 'picker' && (
                      <button
                        type="button"
                        onClick={() => handleSelect(meal)}
                        className="text-xs font-extrabold py-1.5 px-3.5 rounded-full bg-gradient-to-b from-[#d8f374] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/80 shadow-xs transition flex items-center gap-1 active:scale-95 cursor-pointer shrink-0"
                      >
                        {isApplied ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{copy.selected}</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            <span>{copy.add}</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-3.5 sm:p-4 border-t border-[#d8e4c7] dark:border-[#2e401f] bg-[#eff5e6]/80 dark:bg-[#172410]/90 flex items-center justify-between text-xs text-[#5d6e4e] dark:text-[#98a48c]">
          <span>{copy.footerHint}</span>
          <button
            type="button"
            onClick={onClose}
            className="py-1.5 px-4 rounded-full border border-[#c7d7b3] dark:border-[#3c5128] bg-white dark:bg-[#1e2d15] text-[#17250e] dark:text-[#eef3e6] font-bold cursor-pointer"
          >
            {copy.close}
          </button>
        </div>
      </div>

      {/* Detail Modal */}
      {selectedMealForDetail && (
        <div
          id="saved-meal-detail-modal"
          className="fixed inset-0 z-60 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div className="w-full max-w-md bg-[#f7faf2] dark:bg-gradient-to-b dark:from-[#1d2c14] dark:to-[#101a0a] rounded-[28px] border border-[#c7d7b3] dark:border-[#3c5128] p-5 sm:p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-[#d8e4c7] dark:border-[#2e401f] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-[12px] bg-[#e6f2cf] dark:bg-[#223516] text-[#558c16] dark:text-[#b4ee62]">
                  <Bookmark className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-base sm:text-lg text-[#17250e] dark:text-[#f4f7ef] leading-tight">
                    {selectedMealForDetail.name}
                  </h4>
                  <span className="text-[11px] text-[#667757] dark:text-[#96a388]">
                    {formatDateSafe(selectedMealForDetail.createdAt)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMealForDetail(null)}
                className="p-1.5 rounded-full text-[#667757] dark:text-[#98a48c] hover:text-[#17250e] dark:hover:text-white cursor-pointer"
                aria-label={copy.closeAria}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 rounded-[20px] bg-[#e6f2cf] dark:bg-[#223516] border border-[#bfd59a] dark:border-[#415c29] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="w-5 h-5 text-[#5b9b13] dark:text-[#b4ee62]" />
                <span className="text-xs font-bold text-[#17250e] dark:text-[#eef3e6]">
                  {copy.totalCalories}
                </span>
              </div>
              <span className="font-mono text-xl font-black text-[#457b10] dark:text-[#bef264]">
                {Math.round(Math.max(0, selectedMealForDetail.calories || 0)).toLocaleString('en-US')}{' '}
                <span className="text-xs font-normal font-sans">{copy.calUnit}</span>
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-[16px] bg-white dark:bg-[#172310] border border-[#c9d7b5] dark:border-[#344823]">
                <span className="block text-[10px] text-[#558c16] dark:text-[#a8e84e] font-bold mb-0.5">
                  {copy.protein}
                </span>
                <span className="text-sm font-bold text-[#17250e] dark:text-[#f2f6eb] font-mono">
                  {roundMacro(selectedMealForDetail.nutrients?.protein)}g
                </span>
              </div>
              <div className="p-2.5 rounded-[16px] bg-white dark:bg-[#172310] border border-[#c9d7b5] dark:border-[#344823]">
                <span className="block text-[10px] text-[#9b7a12] dark:text-[#f3c64f] font-bold mb-0.5">
                  {copy.carbs}
                </span>
                <span className="text-sm font-bold text-[#17250e] dark:text-[#f2f6eb] font-mono">
                  {roundMacro(selectedMealForDetail.nutrients?.carbs)}g
                </span>
              </div>
              <div className="p-2.5 rounded-[16px] bg-white dark:bg-[#172310] border border-[#c9d7b5] dark:border-[#344823]">
                <span className="block text-[10px] text-[#b45b18] dark:text-[#ec8f4e] font-bold mb-0.5">
                  {copy.fat}
                </span>
                <span className="text-sm font-bold text-[#17250e] dark:text-[#f2f6eb] font-mono">
                  {roundMacro(selectedMealForDetail.nutrients?.fat)}g
                </span>
              </div>
            </div>

            {selectedMealForDetail.dishes && selectedMealForDetail.dishes.length > 0 && (
              <div className="space-y-1.5">
                <span className="block text-xs font-bold text-[#536643] dark:text-[#b4c1a6]">
                  {copy.dishesTitle}
                </span>
                <div className="divide-y divide-[#d9e4c8] dark:divide-[#29381e] border border-[#c9d7b5] dark:border-[#324225] rounded-[18px] overflow-hidden bg-white dark:bg-[#172310]">
                  {selectedMealForDetail.dishes.map((dish, idx) => (
                    <div key={idx} className="p-2.5 flex items-center justify-between text-xs">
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
              </div>
            )}

            {selectedMealForDetail.summary && (
              <div className="p-3 rounded-[16px] bg-white dark:bg-[#172310] border border-[#c9d7b5] dark:border-[#324225] text-xs text-[#4f6140] dark:text-[#cbd6be] leading-relaxed">
                {selectedMealForDetail.summary}
              </div>
            )}

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setMealToDelete(selectedMealForDetail);
                }}
                className="py-2.5 px-4 rounded-full border border-red-300 dark:border-red-800/60 text-red-600 dark:text-red-400 hover:bg-red-500/10 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>{copy.deleteBtn}</span>
              </button>

              {onSelectMeal && (
                <button
                  type="button"
                  onClick={() => {
                    handleSelect(selectedMealForDetail);
                    setSelectedMealForDetail(null);
                  }}
                  className="flex-1 py-2.5 px-4 rounded-full bg-gradient-to-b from-[#d8f374] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/85 text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{copy.addToCurrent}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {mealToDelete && (
        <div
          id="confirm-delete-saved-meal-modal"
          className="fixed inset-0 z-70 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div className="w-full max-w-sm bg-white dark:bg-gradient-to-b dark:from-[#1d2c14] dark:to-[#111b0b] rounded-[26px] border border-[#ccd9ba] dark:border-[#3c5128] p-5 shadow-2xl space-y-3.5 text-center">
            <div className="w-12 h-12 rounded-2xl bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20 mx-auto flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-bold text-base text-[#17250e] dark:text-[#f4f7ef] mb-1">
                {copy.deleteModalTitle}
              </h4>
              <p className="text-xs text-[#5d6e4e] dark:text-[#a2af95]">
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
}
