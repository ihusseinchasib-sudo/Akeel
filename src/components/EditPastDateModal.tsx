import { useState, useMemo, useRef } from 'react';
import {
  X,
  Calendar,
  Flame,
  Plus,
  Trash2,
  Edit3,
  Check,
  Coffee,
  Sun,
  Moon,
  Apple,
  AlertTriangle,
  Sparkles,
  RefreshCw,
  Camera,
  ImageIcon,
} from 'lucide-react';
import type { DayRecord, MealItem, MealCategory, DailyMealsState, CalorieCalculationResult } from '../types';
import { parseDateStr, formatCustomLocalizedDate } from '../services/db';
import { TRANSLATIONS, type EffectiveLanguage } from '../services/settings';
import { calculateMealFromText } from '../services/calorieApi';
import { processImageFiles } from '../utils/imageUtils';

interface EditPastDateModalProps {
  record: DayRecord;
  onClose: () => void;
  onSave: (updatedRecord: DayRecord, removedItemIds: string[]) => Promise<void>;
  effectiveLanguage?: EffectiveLanguage;
  isRTL?: boolean;
}

interface EditPastDateCopy {
  enterIngredientsOrPhoto: string;
  calcFailed: string;
  addedMealFallback: string;
  enterNotesOrPhoto: string;
  recalcFailed: string;
  editDataPrefix: string;
  addMeal: string;
  addIngredientsTo: (cat: string) => string;
  cancel: string;
  notesPlaceholder: string;
  deletePhoto: string;
  uploadPhoto: string;
  camera: string;
  hideManualEntry: string;
  manualCalorieEntry: string;
  calculating: string;
  calculateBtn: string;
  manualCaloriesLabel: string;
  addDirect: string;
  calculatedBadge: string;
  calculatedItems: string;
  editDescription: string;
  addToRecord: string;
  noItemsInSection: string;
  editMealDescLabel: string;
  confirmOrChangeCategory: string;
  addPhoto: string;
  cameraShort: string;
  hideManualEdit: string;
  manualEditCalories: string;
  recalculating: string;
  recalculateBtn: string;
  caloriesAndMacros: string;
  saveChanges: string;
  recordedMealFallback: string;
  edit: string;
  del: string;
  saveAndConfirm: string;
  exit: string;
  confirmTitle: string;
  confirmDesc: (dateLabel: string, caloriesStr: string, calUnit: string) => string;
  saving: string;
  yesSave: string;
  noGoBack: string;
  mealPhotoAlt: string;
  removeShort: string;
}

const EDIT_COPY: Record<EffectiveLanguage, EditPastDateCopy> = {
  ar: {
    enterIngredientsOrPhoto: 'يرجى كتابة المكونات أو إرفاق صورة أولاً',
    calcFailed: 'تعذر حساب السعرات والماكروز',
    addedMealFallback: 'وجبة مضافة',
    enterNotesOrPhoto: 'يرجى كتابة وصف الوجبة أو إرفاق صورة',
    recalcFailed: 'تعذر إعادة الحساب',
    editDataPrefix: 'تعديل بيانات:',
    addMeal: 'إضافة وجبة',
    addIngredientsTo: (cat) => `إضافة مكونات إلى ${cat}`,
    cancel: 'إلغاء',
    notesPlaceholder: 'اكتب تفاصيل الوجبة أو المكونات (أو التقط صورة للوجبة أدناه)',
    deletePhoto: 'حذف الصورة',
    uploadPhoto: 'إرفاق صورة من الجهاز',
    camera: 'التقاط بالكاميرا',
    hideManualEntry: 'إخفاء الإدخال اليدوي',
    manualCalorieEntry: 'إدخال رقم السعرات يدوياً',
    calculating: 'جارٍ الحساب...',
    calculateBtn: 'احسب السعرات والماكروز',
    manualCaloriesLabel: 'السعرات اليدوية:',
    addDirect: 'إضافة مباشرة',
    calculatedBadge: 'تم الحساب تلقائياً',
    calculatedItems: 'تفاصيل المكونات المحسوبة:',
    editDescription: 'تعديل الوصف وإعادة الحساب',
    addToRecord: 'إضافة إلى السجل',
    noItemsInSection: 'لا توجد عناصر مسجلة في هذا القسم.',
    editMealDescLabel: 'تعديل وصف أو مكونات الوجبة:',
    confirmOrChangeCategory: 'تأكيد أو تغيير الوجبة (ريوق، غداء، عشاء، وجبات خفيفة):',
    addPhoto: 'إضافة صورة',
    cameraShort: 'الكاميرا',
    hideManualEdit: 'إخفاء التعديل اليدوي',
    manualEditCalories: 'تعديل السعرات يدوياً',
    recalculating: 'جارٍ إعادة الحساب...',
    recalculateBtn: 'إعادة حساب السعرات والماكروز',
    caloriesAndMacros: 'السعرات والماكروز:',
    saveChanges: 'حفظ التعديل',
    recordedMealFallback: 'وجبة مسجلة',
    edit: 'تعديل',
    del: 'حذف',
    saveAndConfirm: 'حفظ وتأكيد',
    exit: 'خروج',
    confirmTitle: 'هل أنت متأكد من إجراء هذه التغييرات؟',
    confirmDesc: (dateLabel, caloriesStr, calUnit) =>
      `سيتم تحديث سجل ${dateLabel} بالسعرات الجديدة (${caloriesStr} ${calUnit}) والماكروز المحدثة.`,
    saving: 'جارٍ الحفظ...',
    yesSave: 'نعم واحفظ',
    noGoBack: 'لا وتراجع',
    mealPhotoAlt: 'صورة الوجبة',
    removeShort: 'حذف',
  },
  en: {
    enterIngredientsOrPhoto: 'Please enter ingredients or attach a photo first',
    calcFailed: 'Failed to calculate calories and macros',
    addedMealFallback: 'Added Meal',
    enterNotesOrPhoto: 'Please enter meal notes or attach a photo',
    recalcFailed: 'Recalculation failed',
    editDataPrefix: 'Edit Data:',
    addMeal: 'Add meal',
    addIngredientsTo: (cat) => `Add ingredients to ${cat}`,
    cancel: 'Cancel',
    notesPlaceholder: 'Enter meal description or attach photos below',
    deletePhoto: 'Delete photo',
    uploadPhoto: 'Upload photo',
    camera: 'Camera',
    hideManualEntry: 'Hide manual entry',
    manualCalorieEntry: 'Manual calorie entry',
    calculating: 'Calculating...',
    calculateBtn: 'Calculate Calories & Macros',
    manualCaloriesLabel: 'Manual Calories:',
    addDirect: 'Add',
    calculatedBadge: 'Calculated',
    calculatedItems: 'Calculated items:',
    editDescription: 'Edit description',
    addToRecord: 'Add to record',
    noItemsInSection: 'No items recorded in this section.',
    editMealDescLabel: 'Edit meal description:',
    confirmOrChangeCategory: 'Confirm or change meal category:',
    addPhoto: 'Add photo',
    cameraShort: 'Camera',
    hideManualEdit: 'Hide manual override',
    manualEditCalories: 'Manual override',
    recalculating: 'Recalculating...',
    recalculateBtn: 'Recalculate Calories',
    caloriesAndMacros: 'Calories & Macros:',
    saveChanges: 'Save changes',
    recordedMealFallback: 'Recorded meal',
    edit: 'Edit',
    del: 'Delete',
    saveAndConfirm: 'Save and Confirm',
    exit: 'Exit',
    confirmTitle: 'Are you sure you want to make these changes?',
    confirmDesc: (dateLabel, caloriesStr, calUnit) =>
      `Record for ${dateLabel} will be updated with new calories (${caloriesStr} ${calUnit}) and macros.`,
    saving: 'Saving...',
    yesSave: 'Yes, Save',
    noGoBack: 'No, Go Back',
    mealPhotoAlt: 'Meal photo',
    removeShort: 'Remove',
  },
  fa: {
    enterIngredientsOrPhoto: 'لطفاً ابتدا مواد تشکیل‌دهنده را بنویسید یا عکس پیوست کنید',
    calcFailed: 'محاسبه کالری و درشت‌مغذی‌ها انجام نشد',
    addedMealFallback: 'وعده اضافه‌شده',
    enterNotesOrPhoto: 'لطفاً شرح وعده را بنویسید یا عکس پیوست کنید',
    recalcFailed: 'محاسبه مجدد انجام نشد',
    editDataPrefix: 'ویرایش اطلاعات:',
    addMeal: 'افزودن وعده',
    addIngredientsTo: (cat) => `افزودن مواد به ${cat}`,
    cancel: 'لغو',
    notesPlaceholder: 'جزئیات وعده یا مواد را بنویسید (یا در پایین عکس بگیرید)',
    deletePhoto: 'حذف عکس',
    uploadPhoto: 'افزودن عکس از دستگاه',
    camera: 'گرفتن عکس با دوربین',
    hideManualEntry: 'پنهان کردن ورود دستی',
    manualCalorieEntry: 'وارد کردن کالری به‌صورت دستی',
    calculating: 'در حال محاسبه...',
    calculateBtn: 'محاسبه کالری و درشت‌مغذی‌ها',
    manualCaloriesLabel: 'کالری دستی:',
    addDirect: 'افزودن مستقیم',
    calculatedBadge: 'محاسبه خودکار انجام شد',
    calculatedItems: 'جزئیات موارد محاسبه‌شده:',
    editDescription: 'ویرایش شرح و محاسبه مجدد',
    addToRecord: 'افزودن به تاریخچه',
    noItemsInSection: 'موردی در این بخش ثبت نشده است.',
    editMealDescLabel: 'ویرایش شرح یا مواد وعده:',
    confirmOrChangeCategory: 'تأیید یا تغییر دسته‌بندی وعده:',
    addPhoto: 'افزودن عکس',
    cameraShort: 'دوربین',
    hideManualEdit: 'پنهان کردن ویرایش دستی',
    manualEditCalories: 'ویرایش دستی کالری',
    recalculating: 'در حال محاسبه مجدد...',
    recalculateBtn: 'محاسبه مجدد کالری و درشت‌مغذی‌ها',
    caloriesAndMacros: 'کالری و درشت‌مغذی‌ها:',
    saveChanges: 'ذخیره تغییرات',
    recordedMealFallback: 'وعده ثبت‌شده',
    edit: 'ویرایش',
    del: 'حذف',
    saveAndConfirm: 'ذخیره و تأیید',
    exit: 'خروج',
    confirmTitle: 'آیا از اعمال این تغییرات مطمئن هستید؟',
    confirmDesc: (dateLabel, caloriesStr, calUnit) =>
      `اطلاعات تاریخ ${dateLabel} با کالری جدید (${caloriesStr} ${calUnit}) و درشت‌مغذی‌های به‌روزرسانی‌شده ذخیره خواهد شد.`,
    saving: 'در حال ذخیره...',
    yesSave: 'بله و ذخیره کن',
    noGoBack: 'خیر و بازگشت',
    mealPhotoAlt: 'تصویر وعده',
    removeShort: 'حذف',
  },
  ku: {
    enterIngredientsOrPhoto: 'تکایە سەرەتا پێکهاتەکان بنووسە یان وێنەیەک هاوپێچ بکە',
    calcFailed: 'هەژمارکردنی کالۆری و ماکرۆ سەرکەوتوو نەبوو',
    addedMealFallback: 'ژەمی زیادکراو',
    enterNotesOrPhoto: 'تکایە وەسفی ژەمەکە بنووسە یان وێنەیەک هاوپێچ بکە',
    recalcFailed: 'دووبارە هەژمارکردنەوە سەرکەوتوو نەبوو',
    editDataPrefix: 'دەستکاریکردنی زانیاری:',
    addMeal: 'زیادکردنی ژەم',
    addIngredientsTo: (cat) => `زیادکردنی پێکهاتە بۆ ${cat}`,
    cancel: 'هەڵوەشاندنەوە',
    notesPlaceholder: 'وردەکاری ژەمەکە یان پێکهاتەکان بنووسە (یان لە خوارەوە وێنە بگرە)',
    deletePhoto: 'سڕینەوەی وێنە',
    uploadPhoto: 'هاوپێچکردنی وێنە لە ئامێر',
    camera: 'وێنەگرتن بە کامێرا',
    hideManualEntry: 'شاردنەوەی تۆماری دەستی',
    manualCalorieEntry: 'تۆمارکردنی کالۆری بە دەستی',
    calculating: 'هەژمار دەکرێت...',
    calculateBtn: 'هەژمارکردنی کالۆری و ماکرۆ',
    manualCaloriesLabel: 'کالۆری دەستی:',
    addDirect: 'زیادکردنی ڕاستەوخۆ',
    calculatedBadge: 'بە شێوەی خۆکار هەژمارکرا',
    calculatedItems: 'وردەکاری پێکهاتە هەژمارکراوەکان:',
    editDescription: 'دەستکاری وەسف و هەژمارکردنەوە',
    addToRecord: 'زیادکردن بۆ تۆمار',
    noItemsInSection: 'هیچ بڕگەیەک لەم بەشەدا تۆمار نەکراوە.',
    editMealDescLabel: 'دەستکاری وەسف یان پێکهاتەکانی ژەم:',
    confirmOrChangeCategory: 'دڵنیاکردنەوە یان گۆڕینی جۆری ژەم:',
    addPhoto: 'زیادکردنی وێنە',
    cameraShort: 'کامێرا',
    hideManualEdit: 'شاردنەوەی دەستکاری دەستی',
    manualEditCalories: 'دەستکاری کالۆری بە دەستی',
    recalculating: 'دووبارە هەژمار دەکرێتەوە...',
    recalculateBtn: 'دووبارە هەژمارکردنەوەی کالۆری و ماکرۆ',
    caloriesAndMacros: 'کالۆری و ماکرۆ:',
    saveChanges: 'پاشەکەوتکردنی گۆڕانکارییەکان',
    recordedMealFallback: 'ژەمی تۆمارکراو',
    edit: 'دەستکاری',
    del: 'سڕینەوە',
    saveAndConfirm: 'پاشەکەوتکردن و دڵنیاکردنەوە',
    exit: 'دەرچوون',
    confirmTitle: 'دڵنیایت لە ئەنجامدانی ئەم گۆڕانکارییانە؟',
    confirmDesc: (dateLabel, caloriesStr, calUnit) =>
      `تۆماری ${dateLabel} نوێ دەکرێتەوە بە کالۆری نوێ (${caloriesStr} ${calUnit}) و ماکرۆی نوێکراوە.`,
    saving: 'پاشەکەوت دەکرێت...',
    yesSave: 'بەڵێ، پاشەکەوتی بکە',
    noGoBack: 'نەخێر و گەڕانەوە',
    mealPhotoAlt: 'وێنەی ژەم',
    removeShort: 'سڕینەوە',
  },
  tk: {
    enterIngredientsOrPhoto: 'ایلکی بیلەن دۆزۆملەری یازیڭ یا-دا سورات قوشوڭ',
    calcFailed: 'کالوری وە ماکرولاری حاساپلاپ بولمادی',
    addedMealFallback: 'قوشولان ناهار',
    enterNotesOrPhoto: 'ناهارنیڭ دۆشۆندیریشینی یازیڭ یا-دا سورات قوشوڭ',
    recalcFailed: 'قایتادان حاساپلاپ بولمادی',
    editDataPrefix: 'ماغلوماتی ئۆیتگەت:',
    addMeal: 'ناهار قوش',
    addIngredientsTo: (cat) => `${cat} بۆلۆمینە دۆزۆم قوش`,
    cancel: 'یاتیر',
    notesPlaceholder: 'ناهارنیڭ یا-دا دۆزۆملەریڭ جیکمە-جیکلیگینی یازیڭ (یا-دا آشاقیدا سوراتا دۆشۆریڭ)',
    deletePhoto: 'سوراتی پوز',
    uploadPhoto: 'ئەنجامدان سورات قوش',
    camera: 'کامەرا بیلەن آل',
    hideManualEntry: 'ال بیلەن گیریزمەگی گیزلە',
    manualCalorieEntry: 'کالورینی ال بیلەن گیریزیڭ',
    calculating: 'حاساپلانیار...',
    calculateBtn: 'کالوری وە ماکرولاری حاساپلا',
    manualCaloriesLabel: 'ال بیلەن کالوری:',
    addDirect: 'گۆنی قوش',
    calculatedBadge: 'آوتوماتیک حاساپلاندی',
    calculatedItems: 'حاساپلانان دۆزۆملەر:',
    editDescription: 'دۆشۆندیریشی ئۆیتگەت وە قایتادان حاساپلا',
    addToRecord: 'یازغا قوش',
    noItemsInSection: 'بو بۆلۆمدە یازیلان زات یوق.',
    editMealDescLabel: 'ناهارنیڭ دۆشۆندیریشینی یا-دا دۆزۆملەرینی ئۆیتگەت:',
    confirmOrChangeCategory: 'ناهار گۆرنۆشینی تاسدیقلا یا-دا ئۆیتگەت:',
    addPhoto: 'سورات قوش',
    cameraShort: 'کامەرا',
    hideManualEdit: 'ال بیلەن ئۆیتگەتمەگی گیزلە',
    manualEditCalories: 'کالورینی ال بیلەن ئۆیتگەت',
    recalculating: 'قایتادان حاساپلانیار...',
    recalculateBtn: 'کالوری وە ماکرولاری قایتادان حاساپلا',
    caloriesAndMacros: 'کالوری وە ماکرولار:',
    saveChanges: 'ئۆیتگەشمەلەری یاددا ساقلا',
    recordedMealFallback: 'یازیلان ناهار',
    edit: 'ئۆیتگەت',
    del: 'پوز',
    saveAndConfirm: 'یاددا ساقلا وە تاسدیقلا',
    exit: 'چیق',
    confirmTitle: 'بو ئۆیتگەشمەلەری گیریزمەک ایسلەیارسیڭیزمی؟',
    confirmDesc: (dateLabel, caloriesStr, calUnit) =>
      `${dateLabel} یازگیسی تازە کالوریلار (${caloriesStr} ${calUnit}) وە تازەلەنەن ماکرولار بیلەن تازەلەنەر.`,
    saving: 'یاددا ساقلانیار...',
    yesSave: 'هاوا، یاددا ساقلا',
    noGoBack: 'یوق، ایزا قایت',
    mealPhotoAlt: 'ناهار سورتی',
    removeShort: 'پوز',
  },
};

const roundMacro = (v: number | undefined): number =>
  Math.round(Math.max(0, v || 0) * 10) / 10;

export function EditPastDateModal({
  record,
  onClose,
  onSave,
  effectiveLanguage = 'ar',
  isRTL = true,
}: EditPastDateModalProps) {
  const t = TRANSLATIONS[effectiveLanguage] || TRANSLATIONS.ar;
  const copy = EDIT_COPY[effectiveLanguage] || EDIT_COPY.ar;

  const [meals, setMeals] = useState<DailyMealsState>(() => ({
    breakfast: [...(record.meals.breakfast || [])],
    lunch: [...(record.meals.lunch || [])],
    dinner: [...(record.meals.dinner || [])],
    snack: [...(record.meals.snack || [])],
  }));

  const [removedItemIds, setRemovedItemIds] = useState<string[]>([]);

  const [addingCategory, setAddingCategory] = useState<MealCategory | null>(null);
  const [newMealNotes, setNewMealNotes] = useState('');
  const [newMealPhotos, setNewMealPhotos] = useState<string[]>([]);
  const [isProcessingNewPhotos, setIsProcessingNewPhotos] = useState(false);
  const [isCalculatingNew, setIsCalculatingNew] = useState(false);
  const [newCalculationResult, setNewCalculationResult] = useState<CalorieCalculationResult | null>(null);
  const [newMealError, setNewMealError] = useState<string | null>(null);
  const [manualOverrideAdd, setManualOverrideAdd] = useState(false);
  const [overrideCaloriesAdd, setOverrideCaloriesAdd] = useState<string>('');

  const newFileInputRef = useRef<HTMLInputElement | null>(null);
  const newCameraInputRef = useRef<HTMLInputElement | null>(null);

  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editItemCategory, setEditItemCategory] = useState<MealCategory>('breakfast');
  const [editItemNotes, setEditItemNotes] = useState('');
  const [editItemPhotos, setEditItemPhotos] = useState<string[]>([]);
  const [editItemCalories, setEditItemCalories] = useState<number>(0);
  const [editItemNutrients, setEditItemNutrients] = useState<{ protein: number; carbs: number; fat: number } | undefined>(undefined);
  const [isRecalculatingEdit, setIsRecalculatingEdit] = useState(false);
  const [editRecalculatedResult, setEditRecalculatedResult] = useState<CalorieCalculationResult | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [manualOverrideEdit, setManualOverrideEdit] = useState(false);
  const [manualCaloriesEditStr, setManualCaloriesEditStr] = useState<string>('');

  const editFileInputRef = useRef<HTMLInputElement | null>(null);
  const editCameraInputRef = useRef<HTMLInputElement | null>(null);

  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);
  const [showSaveConfirmModal, setShowSaveConfirmModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const currentTotalCalories = useMemo(() => {
    let sum = 0;
    for (const cat of ['breakfast', 'lunch', 'dinner', 'snack'] as MealCategory[]) {
      for (const item of meals[cat] || []) {
        sum += item.calories || 0;
      }
    }
    return Math.round(Math.max(0, sum));
  }, [meals]);

  const currentTotalMacros = useMemo(() => {
    let protein = 0;
    let carbs = 0;
    let fat = 0;
    for (const cat of ['breakfast', 'lunch', 'dinner', 'snack'] as MealCategory[]) {
      for (const item of meals[cat] || []) {
        if (item.nutrients) {
          protein += item.nutrients.protein || 0;
          carbs += item.nutrients.carbs || 0;
          fat += item.nutrients.fat || 0;
        }
      }
    }
    return {
      protein: roundMacro(protein),
      carbs: roundMacro(carbs),
      fat: roundMacro(fat),
    };
  }, [meals]);

  const parsedDate = useMemo(() => parseDateStr(record.dateStr), [record.dateStr]);
  const localizedDateLabel = useMemo(
    () => formatCustomLocalizedDate(parsedDate, effectiveLanguage).formattedDateLabel,
    [parsedDate, effectiveLanguage]
  );

  const categoriesConfig: {
    key: MealCategory;
    title: string;
    icon: typeof Coffee;
  }[] = [
    { key: 'breakfast', title: t.breakfast, icon: Coffee },
    { key: 'lunch', title: t.lunch, icon: Sun },
    { key: 'dinner', title: t.dinner, icon: Moon },
    { key: 'snack', title: t.snack, icon: Apple },
  ];

  const handleOpenAddMeal = (category: MealCategory) => {
    setAddingCategory(category);
    setNewMealNotes('');
    setNewMealPhotos([]);
    setNewCalculationResult(null);
    setNewMealError(null);
    setManualOverrideAdd(false);
    setOverrideCaloriesAdd('');
  };

  const handleCancelAddMeal = () => {
    setAddingCategory(null);
    setNewMealNotes('');
    setNewMealPhotos([]);
    setNewCalculationResult(null);
    setNewMealError(null);
    setManualOverrideAdd(false);
    setOverrideCaloriesAdd('');
  };

  const handleProcessNewPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsProcessingNewPhotos(true);
    try {
      const processed = await processImageFiles(files, newMealPhotos.length, 5);
      if (processed.length > 0) {
        setNewMealPhotos((prev) => [...prev, ...processed].slice(0, 5));
      }
    } catch (err) {
      console.error('Failed to process photos', err);
    } finally {
      setIsProcessingNewPhotos(false);
    }
  };

  const handleRemoveNewPhoto = (index: number) => {
    setNewMealPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCalculateNewMeal = async () => {
    const trimmed = newMealNotes.trim();
    if (!trimmed && newMealPhotos.length === 0) {
      setNewMealError(copy.enterIngredientsOrPhoto);
      return;
    }

    setIsCalculatingNew(true);
    setNewMealError(null);
    try {
      const result = await calculateMealFromText(trimmed, newMealPhotos, undefined, effectiveLanguage);
      setNewCalculationResult(result);
      setOverrideCaloriesAdd(String(Math.round(result.estimatedCalories || 0)));
    } catch (err: unknown) {
      setNewMealError(err instanceof Error && err.message ? err.message : copy.calcFailed);
    } finally {
      setIsCalculatingNew(false);
    }
  };

  const handleConfirmAddMeal = () => {
    if (!addingCategory) return;
    const notes = newMealNotes.trim() || copy.addedMealFallback;

    let finalCalories = 0;
    let finalNutrients = { protein: 0, carbs: 0, fat: 0 };
    let dishes = undefined;
    let summary = undefined;

    if (newCalculationResult) {
      finalCalories = manualOverrideAdd && overrideCaloriesAdd !== ''
        ? Math.max(0, parseInt(overrideCaloriesAdd, 10) || 0)
        : newCalculationResult.estimatedCalories;
      finalNutrients = newCalculationResult.nutrients;
      dishes = newCalculationResult.dishes;
      summary = newCalculationResult.summary;
    } else if (overrideCaloriesAdd !== '') {
      finalCalories = Math.max(0, parseInt(overrideCaloriesAdd, 10) || 0);
    }

    const newItem: MealItem = {
      id: `past_item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      category: addingCategory,
      calories: finalCalories,
      notes,
      images: newMealPhotos,
      nutrients: finalNutrients,
      dishes,
      summary,
      relativeScaleAnalysis: newCalculationResult?.relativeScaleAnalysis,
      timestamp: Date.now(),
      dateStr: record.dateStr,
    };

    setMeals((prev) => ({
      ...prev,
      [addingCategory]: [...(prev[addingCategory] || []), newItem],
    }));

    handleCancelAddMeal();
  };

  const handleStartEditItem = (item: MealItem) => {
    setEditingItemId(item.id);
    setEditItemCategory(item.category);
    setEditItemNotes(item.notes || '');
    setEditItemPhotos(item.images ? [...item.images] : []);
    setEditItemCalories(item.calories || 0);
    setEditItemNutrients(item.nutrients);
    setIsRecalculatingEdit(false);
    setEditRecalculatedResult(null);
    setEditError(null);
    setManualOverrideEdit(false);
    setManualCaloriesEditStr(String(item.calories || 0));
  };

  const handleCancelEditItem = () => {
    setEditingItemId(null);
    setEditItemNotes('');
    setEditItemPhotos([]);
    setEditRecalculatedResult(null);
    setEditError(null);
  };

  const handleProcessEditPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    try {
      const processed = await processImageFiles(files, editItemPhotos.length, 5);
      if (processed.length > 0) {
        setEditItemPhotos((prev) => [...prev, ...processed].slice(0, 5));
      }
    } catch (err) {
      console.error('Failed to process photos', err);
    }
  };

  const handleRemoveEditPhoto = (index: number) => {
    setEditItemPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const handleRecalculateEditItem = async () => {
    const trimmed = editItemNotes.trim();
    if (!trimmed && editItemPhotos.length === 0) {
      setEditError(copy.enterNotesOrPhoto);
      return;
    }

    setIsRecalculatingEdit(true);
    setEditError(null);
    try {
      const result = await calculateMealFromText(trimmed, editItemPhotos, undefined, effectiveLanguage);
      const roundedCal = Math.round(result.estimatedCalories || 0);
      setEditRecalculatedResult(result);
      setEditItemCalories(roundedCal);
      setEditItemNutrients(result.nutrients);
      setManualCaloriesEditStr(String(roundedCal));
    } catch (err: unknown) {
      setEditError(err instanceof Error && err.message ? err.message : copy.recalcFailed);
    } finally {
      setIsRecalculatingEdit(false);
    }
  };

  const handleConfirmEditItem = (sourceCategory: MealCategory, itemId: string) => {
    const targetCategory = editItemCategory || sourceCategory;
    const updatedNotes = editItemNotes.trim();
    const finalCalories = manualOverrideEdit && manualCaloriesEditStr !== ''
      ? Math.max(0, parseInt(manualCaloriesEditStr, 10) || 0)
      : Math.round(editItemCalories || 0);

    setMeals((prev) => {
      const sourceList = prev[sourceCategory] || [];
      const existingItem = sourceList.find((item) => item.id === itemId);
      if (!existingItem) return prev;

      const updatedItem: MealItem = {
        ...existingItem,
        category: targetCategory,
        notes: updatedNotes || existingItem.notes,
        calories: finalCalories,
        images: editItemPhotos,
        nutrients: editItemNutrients || existingItem.nutrients,
        dishes: editRecalculatedResult?.dishes || existingItem.dishes,
        summary: editRecalculatedResult?.summary || existingItem.summary,
        relativeScaleAnalysis: editRecalculatedResult?.relativeScaleAnalysis || existingItem.relativeScaleAnalysis,
      };

      if (targetCategory === sourceCategory) {
        return {
          ...prev,
          [sourceCategory]: sourceList.map((item) => (item.id === itemId ? updatedItem : item)),
        };
      } else {
        return {
          ...prev,
          [sourceCategory]: sourceList.filter((item) => item.id !== itemId),
          [targetCategory]: [...(prev[targetCategory] || []), updatedItem],
        };
      }
    });

    handleCancelEditItem();
  };

  const handleDeleteItem = (category: MealCategory, itemId: string) => {
    setRemovedItemIds((prev) => [...prev, itemId]);
    setMeals((prev) => ({
      ...prev,
      [category]: (prev[category] || []).filter((item) => item.id !== itemId),
    }));
  };

  const handleRequestSave = () => {
    setShowSaveConfirmModal(true);
  };

  const handleExecuteSave = async () => {
    setIsSaving(true);
    try {
      const updatedRecord: DayRecord = {
        ...record,
        meals,
        totalCalories: currentTotalCalories,
        updatedAt: Date.now(),
      };
      await onSave(updatedRecord, removedItemIds);
      setShowSaveConfirmModal(false);
      onClose();
    } catch (err) {
      console.error('Failed to save past date record', err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      id="edit-past-date-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs px-3 sm:px-4 safe-area-modal-p"
      onClick={onClose}
    >
      <div
        id="edit-past-date-modal-container"
        className="w-full max-w-xl max-h-[92vh] bg-[#f7faf2] dark:bg-gradient-to-b dark:from-[#1d2c14] dark:to-[#101a0a] rounded-[28px] overflow-hidden shadow-2xl border border-[#c7d7b3] dark:border-[#3c5128] flex flex-col text-[#17250e] dark:text-[#f2f6eb]"
        onClick={(e) => e.stopPropagation()}
        dir={isRTL ? 'rtl' : 'ltr'}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#d8e4c7] dark:border-[#2e401f] bg-[#eff5e6]/85 dark:bg-[#172410]/95 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[13px] bg-[#e6f2cf] dark:bg-[#223516] border border-[#c0d59d] dark:border-[#415c29] text-[#558c16] dark:text-[#b4ee62] flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-[#17250e] dark:text-[#f4f7ef]">
                {copy.editDataPrefix} {localizedDateLabel}
              </h3>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5d6e4e] dark:text-[#98a48c] mt-0.5">
                <span className="flex items-center gap-1 font-medium">
                  <Flame className="w-3.5 h-3.5 text-[#5b9b13] dark:text-[#b4ee62]" />
                  <strong className="text-[#457b10] dark:text-[#bef264] font-mono font-bold">
                    {currentTotalCalories.toLocaleString('en-US')} {t.calories}
                  </strong>
                </span>
                <span className="opacity-40">|</span>
                <span>{t.protein}: <strong className="font-mono text-[#17250e] dark:text-[#a8e84e]">{currentTotalMacros.protein}g</strong></span>
                <span>{t.carbs}: <strong className="font-mono text-[#17250e] dark:text-[#f3c64f]">{currentTotalMacros.carbs}g</strong></span>
                <span>{t.fat}: <strong className="font-mono text-[#17250e] dark:text-[#ec8f4e]">{currentTotalMacros.fat}g</strong></span>
              </div>
            </div>
          </div>

          <button
            id="btn-close-edit-past-date"
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center bg-white/80 dark:bg-[#192613] border border-[#c7d7b3] dark:border-[#3c5128] text-[#5d6e4e] dark:text-[#cdd6c1] hover:text-[#17250e] dark:hover:text-white transition cursor-pointer"
            title={t.close}
            aria-label={t.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {categoriesConfig.map((cat) => {
            const catItems = meals[cat.key] || [];
            const catCalories = Math.round(catItems.reduce((sum, item) => sum + (item.calories || 0), 0));
            const Icon = cat.icon;
            const isAddingThisCategory = addingCategory === cat.key;

            return (
              <div
                key={cat.key}
                className="border border-[#c9d7b5] dark:border-[#354924] rounded-[22px] p-3.5 sm:p-4 bg-white/85 dark:bg-[#162210]/85 space-y-3 shadow-[inset_0_1px_0_rgba(182,235,96,0.12)]"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Icon className="w-4 h-4 text-[#558c16] dark:text-[#a8e84e]" />
                    <span className="font-bold text-sm text-[#17250e] dark:text-[#f4f7ef]">
                      {cat.title}
                    </span>
                    <span className="text-xs text-[#4b8511] dark:text-[#bef264] font-mono font-bold">
                      ({catCalories.toLocaleString('en-US')} {t.calories})
                    </span>
                  </div>

                  <button
                    id={`btn-add-to-${cat.key}`}
                    type="button"
                    onClick={() => handleOpenAddMeal(cat.key)}
                    className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-full bg-[#e6f2cf] hover:bg-[#d8ebba] dark:bg-[#223516] dark:hover:bg-[#2c441c] text-[#3c6f0a] dark:text-[#bef264] border border-[#bfd59a] dark:border-[#415c29] transition cursor-pointer active:scale-95"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{copy.addMeal}</span>
                  </button>
                </div>

                {isAddingThisCategory && (
                  <div className="p-3.5 rounded-[18px] bg-[#f4f8ee] dark:bg-[#121c0c] border border-[#b9d48d] dark:border-[#415c29] shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#17250e] dark:text-[#eef3e6] flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#66a814] dark:text-[#b4ee62]" />
                        <span>{copy.addIngredientsTo(cat.title)}</span>
                      </span>
                      <button
                        type="button"
                        onClick={handleCancelAddMeal}
                        className="text-[#5d6e4e] hover:text-[#17250e] dark:text-[#98a48c] dark:hover:text-white text-xs font-semibold cursor-pointer"
                      >
                        {copy.cancel}
                      </button>
                    </div>

                    <textarea
                      rows={2}
                      placeholder={copy.notesPlaceholder}
                      value={newMealNotes}
                      onChange={(e) => {
                        setNewMealNotes(e.target.value);
                        setNewMealError(null);
                      }}
                      className="w-full text-xs sm:text-sm p-2.5 rounded-[14px] border border-[#c7d7b3] dark:border-[#374c24] bg-white dark:bg-[#182411] text-[#17250e] dark:text-[#f2f6eb] focus:outline-none focus:border-[#8bc930] resize-none"
                      autoFocus
                    />

                    <div className="space-y-2">
                      <input
                        type="file"
                        ref={newFileInputRef}
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          handleProcessNewPhotos(e.target.files);
                          e.target.value = '';
                        }}
                      />
                      <input
                        type="file"
                        ref={newCameraInputRef}
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        onChange={(e) => {
                          handleProcessNewPhotos(e.target.files);
                          e.target.value = '';
                        }}
                      />

                      {newMealPhotos.length > 0 && (
                        <div className="flex items-center gap-2 overflow-x-auto py-1">
                          {newMealPhotos.map((img, pIdx) => (
                            <div key={pIdx} className="relative group shrink-0">
                              <img
                                src={img}
                                alt={copy.mealPhotoAlt}
                                onClick={() => setLightboxPhoto(img)}
                                className="w-14 h-14 rounded-xl object-cover border border-[#c7d7b3] dark:border-[#3c5128] cursor-pointer hover:opacity-90"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveNewPhoto(pIdx)}
                                className="absolute -top-1.5 -end-1.5 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center text-[10px] shadow-sm hover:bg-red-700 cursor-pointer"
                                title={copy.deletePhoto}
                                aria-label={copy.deletePhoto}
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {newMealPhotos.length < 5 && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => newFileInputRef.current?.click()}
                            disabled={isProcessingNewPhotos}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white hover:bg-[#e6f2cf] dark:bg-[#1d2c15] dark:hover:bg-[#263a1a] text-[#17250e] dark:text-[#eef3e6] text-xs font-semibold border border-[#c7d7b3] dark:border-[#3c5128] cursor-pointer"
                          >
                            <ImageIcon className="w-3.5 h-3.5 text-[#558c16] dark:text-[#b4ee62]" />
                            <span>{copy.uploadPhoto}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => newCameraInputRef.current?.click()}
                            disabled={isProcessingNewPhotos}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white hover:bg-[#e6f2cf] dark:bg-[#1d2c15] dark:hover:bg-[#263a1a] text-[#17250e] dark:text-[#eef3e6] text-xs font-semibold border border-[#c7d7b3] dark:border-[#3c5128] cursor-pointer"
                          >
                            <Camera className="w-3.5 h-3.5 text-[#558c16] dark:text-[#b4ee62]" />
                            <span>{copy.camera}</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {newMealError && (
                      <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                        {newMealError}
                      </p>
                    )}

                    {!newCalculationResult && (
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setManualOverrideAdd(!manualOverrideAdd)}
                          className="text-[11px] text-[#5d6e4e] dark:text-[#98a48c] hover:text-[#17250e] dark:hover:text-white underline cursor-pointer"
                        >
                          {manualOverrideAdd ? copy.hideManualEntry : copy.manualCalorieEntry}
                        </button>

                        <button
                          id="btn-calculate-new-meal"
                          type="button"
                          onClick={handleCalculateNewMeal}
                          disabled={isCalculatingNew || (!newMealNotes.trim() && newMealPhotos.length === 0)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-b from-[#d8f374] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/85 font-extrabold text-xs shadow-sm transition disabled:opacity-50 cursor-pointer active:scale-95"
                        >
                          {isCalculatingNew ? (
                            <>
                              <span className="w-3.5 h-3.5 border-2 border-[#0c1506]/30 border-t-[#0c1506] rounded-full animate-spin" />
                              <span>{copy.calculating}</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>{copy.calculateBtn}</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}

                    {manualOverrideAdd && !newCalculationResult && (
                      <div className="p-2.5 rounded-[14px] bg-white dark:bg-[#172310] border border-[#c7d7b3] dark:border-[#374c24] flex items-center gap-2">
                        <span className="text-xs text-[#5d6e4e] dark:text-[#b4c1a6] shrink-0">
                          {copy.manualCaloriesLabel}
                        </span>
                        <input
                          type="number"
                          value={overrideCaloriesAdd}
                          onChange={(e) => setOverrideCaloriesAdd(e.target.value)}
                          placeholder="0"
                          className="w-24 text-xs font-mono p-1 rounded-lg border border-[#c7d7b3] dark:border-[#3c5128] bg-[#f4f8ee] dark:bg-[#111b0b] text-[#17250e] dark:text-white"
                          min="0"
                        />
                        <span className="text-xs text-[#667757] dark:text-[#98a48c]">{t.calories}</span>
                        <div className="flex-1" />
                        <button
                          type="button"
                          onClick={handleConfirmAddMeal}
                          className="px-3 py-1 rounded-full bg-gradient-to-b from-[#d8f374] to-[#b4e44e] text-[#0c1506] text-xs font-extrabold transition cursor-pointer"
                        >
                          {copy.addDirect}
                        </button>
                      </div>
                    )}

                    {newCalculationResult && (
                      <div className="p-3.5 rounded-[18px] bg-white dark:bg-[#172310] border border-[#b9d48d] dark:border-[#415c29] space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Flame className="w-4 h-4 text-[#5b9b13] dark:text-[#b4ee62]" />
                            <span className="font-mono font-bold text-base text-[#457b10] dark:text-[#bef264]">
                              {Math.round(newCalculationResult.estimatedCalories || 0).toLocaleString('en-US')} {t.calories}
                            </span>
                          </div>
                          <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#e6f2cf] dark:bg-[#243817] text-[#3c6f0a] dark:text-[#c5ef56] font-bold">
                            {copy.calculatedBadge}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="p-2 rounded-[12px] bg-[#f4f8ee] dark:bg-[#121c0c] border border-[#d8e4c7] dark:border-[#2e401f]">
                            <span className="block text-[10px] text-[#558c16] dark:text-[#a8e84e] font-bold">{t.protein}</span>
                            <span className="font-mono font-bold text-xs">{roundMacro(newCalculationResult.nutrients.protein)}g</span>
                          </div>
                          <div className="p-2 rounded-[12px] bg-[#f4f8ee] dark:bg-[#121c0c] border border-[#d8e4c7] dark:border-[#2e401f]">
                            <span className="block text-[10px] text-[#9b7a12] dark:text-[#f3c64f] font-bold">{t.carbs}</span>
                            <span className="font-mono font-bold text-xs">{roundMacro(newCalculationResult.nutrients.carbs)}g</span>
                          </div>
                          <div className="p-2 rounded-[12px] bg-[#f4f8ee] dark:bg-[#121c0c] border border-[#d8e4c7] dark:border-[#2e401f]">
                            <span className="block text-[10px] text-[#b45b18] dark:text-[#ec8f4e] font-bold">{t.fat}</span>
                            <span className="font-mono font-bold text-xs">{roundMacro(newCalculationResult.nutrients.fat)}g</span>
                          </div>
                        </div>

                        {newCalculationResult.dishes && newCalculationResult.dishes.length > 0 && (
                          <div className="space-y-1 pt-1">
                            <span className="block text-[10px] font-bold text-[#5d6e4e] dark:text-[#98a48c]">
                              {copy.calculatedItems}
                            </span>
                            <div className="space-y-1">
                              {newCalculationResult.dishes.map((dish, dIdx) => (
                                <div
                                  key={dIdx}
                                  className="text-xs flex items-center justify-between p-1.5 rounded-lg bg-[#f4f8ee] dark:bg-[#121c0c] border border-[#d8e4c7] dark:border-[#2e401f]"
                                >
                                  <span className="truncate">
                                    {dish.name} {dish.portion ? `(${dish.portion})` : ''}
                                  </span>
                                  <span className="font-mono font-bold text-[#4b8511] dark:text-[#b4ee62] shrink-0">
                                    {Math.round(dish.calories || 0)} {t.calories}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {newCalculationResult.summary && (
                          <p className="text-[11px] text-[#5d6e4e] dark:text-[#a2af95] italic">
                            {newCalculationResult.summary}
                          </p>
                        )}

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#d8e4c7] dark:border-[#2e401f]">
                          <button
                            type="button"
                            onClick={() => setNewCalculationResult(null)}
                            className="px-3 py-1.5 rounded-full text-xs text-[#5d6e4e] dark:text-[#98a48c] hover:text-[#17250e] dark:hover:text-white cursor-pointer"
                          >
                            {copy.editDescription}
                          </button>
                          <button
                            id="btn-confirm-add-calculated-meal"
                            type="button"
                            onClick={handleConfirmAddMeal}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-b from-[#d8f374] to-[#b4e44e] text-[#0c1506] font-extrabold text-xs shadow-sm transition cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{copy.addToRecord}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {catItems.length === 0 && !isAddingThisCategory ? (
                  <p className="text-xs text-[#7c8c6c] dark:text-[#86947a] italic py-1">
                    {copy.noItemsInSection}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {catItems.map((item) => {
                      const isEditingThis = editingItemId === item.id;

                      if (isEditingThis) {
                        return (
                          <div
                            key={item.id}
                            className="p-3.5 rounded-[18px] bg-[#f4f8ee] dark:bg-[#121c0c] border border-[#b9d48d] dark:border-[#415c29] space-y-3"
                          >
                            <div className="space-y-1.5">
                              <label className="text-[11px] font-bold text-[#536643] dark:text-[#b4c1a6] block">
                                {copy.editMealDescLabel}
                              </label>
                              <textarea
                                rows={2}
                                value={editItemNotes}
                                onChange={(e) => {
                                  setEditItemNotes(e.target.value);
                                  setEditError(null);
                                }}
                                className="w-full text-xs sm:text-sm p-2 rounded-[14px] border border-[#c7d7b3] dark:border-[#374c24] bg-white dark:bg-[#182411] text-[#17250e] dark:text-white resize-none"
                              />
                            </div>

                            <div className="space-y-1.5">
                              <label className="text-[11px] font-bold text-[#536643] dark:text-[#b4c1a6] block">
                                {copy.confirmOrChangeCategory}
                              </label>
                              <div className="grid grid-cols-4 gap-1.5">
                                {categoriesConfig.map((c) => {
                                  const isSelected = editItemCategory === c.key;
                                  return (
                                    <button
                                      key={c.key}
                                      type="button"
                                      onClick={() => setEditItemCategory(c.key)}
                                      className={`py-1.5 px-1 rounded-full text-xs font-bold transition flex items-center justify-center cursor-pointer border ${
                                        isSelected
                                          ? 'bg-gradient-to-b from-[#d8f374] to-[#b4e44e] text-[#0c1506] border-[#ecfe9e]'
                                          : 'bg-white dark:bg-[#182411] text-[#5d6e4e] dark:text-[#cdd6c1] border-[#c7d7b3] dark:border-[#374c24]'
                                      }`}
                                    >
                                      <span>{c.title}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="space-y-2">
                              <input
                                type="file"
                                ref={editFileInputRef}
                                accept="image/*"
                                multiple
                                className="hidden"
                                onChange={(e) => {
                                  handleProcessEditPhotos(e.target.files);
                                  e.target.value = '';
                                }}
                              />
                              <input
                                type="file"
                                ref={editCameraInputRef}
                                accept="image/*"
                                capture="environment"
                                className="hidden"
                                onChange={(e) => {
                                  handleProcessEditPhotos(e.target.files);
                                  e.target.value = '';
                                }}
                              />

                              {editItemPhotos.length > 0 && (
                                <div className="flex items-center gap-2 overflow-x-auto py-1">
                                  {editItemPhotos.map((img, pIdx) => (
                                    <div key={pIdx} className="relative group shrink-0">
                                      <img
                                        src={img}
                                        alt={copy.mealPhotoAlt}
                                        onClick={() => setLightboxPhoto(img)}
                                        className="w-12 h-12 rounded-xl object-cover border border-[#c7d7b3] dark:border-[#3c5128] cursor-pointer hover:opacity-90"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveEditPhoto(pIdx)}
                                        className="absolute -top-1 -end-1 w-4 h-4 rounded-full bg-red-600 text-white flex items-center justify-center text-[9px] shadow-sm hover:bg-red-700 cursor-pointer"
                                        title={copy.removeShort}
                                        aria-label={copy.removeShort}
                                      >
                                        <X className="w-2.5 h-2.5" />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {editItemPhotos.length < 5 && (
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => editFileInputRef.current?.click()}
                                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white hover:bg-[#e6f2cf] dark:bg-[#1d2c15] dark:hover:bg-[#263a1a] text-[#17250e] dark:text-[#eef3e6] text-xs font-semibold border border-[#c7d7b3] dark:border-[#3c5128] cursor-pointer"
                                  >
                                    <ImageIcon className="w-3 h-3 text-[#558c16] dark:text-[#b4ee62]" />
                                    <span>{copy.addPhoto}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => editCameraInputRef.current?.click()}
                                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white hover:bg-[#e6f2cf] dark:bg-[#1d2c15] dark:hover:bg-[#263a1a] text-[#17250e] dark:text-[#eef3e6] text-xs font-semibold border border-[#c7d7b3] dark:border-[#3c5128] cursor-pointer"
                                  >
                                    <Camera className="w-3 h-3 text-[#558c16] dark:text-[#b4ee62]" />
                                    <span>{copy.cameraShort}</span>
                                  </button>
                                </div>
                              )}
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => setManualOverrideEdit(!manualOverrideEdit)}
                                className="text-[11px] text-[#5d6e4e] dark:text-[#98a48c] hover:text-[#17250e] dark:hover:text-white underline cursor-pointer"
                              >
                                {manualOverrideEdit ? copy.hideManualEdit : copy.manualEditCalories}
                              </button>

                              <button
                                type="button"
                                onClick={handleRecalculateEditItem}
                                disabled={isRecalculatingEdit || (!editItemNotes.trim() && editItemPhotos.length === 0)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#e6f2cf] hover:bg-[#d8ebba] dark:bg-[#223516] dark:hover:bg-[#2d461d] text-[#3c6f0a] dark:text-[#bef264] border border-[#bfd59a] dark:border-[#415c29] text-xs font-bold transition cursor-pointer"
                              >
                                {isRecalculatingEdit ? (
                                  <>
                                    <span className="w-3.5 h-3.5 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                                    <span>{copy.recalculating}</span>
                                  </>
                                ) : (
                                  <>
                                    <RefreshCw className="w-3.5 h-3.5" />
                                    <span>{copy.recalculateBtn}</span>
                                  </>
                                )}
                              </button>
                            </div>

                            {editError && (
                              <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                                {editError}
                              </p>
                            )}

                            {manualOverrideEdit && (
                              <div className="p-2.5 rounded-[14px] bg-white dark:bg-[#172310] border border-[#c7d7b3] dark:border-[#374c24] flex items-center gap-2">
                                <span className="text-xs text-[#5d6e4e] dark:text-[#b4c1a6] shrink-0">
                                  {copy.manualCaloriesLabel}
                                </span>
                                <input
                                  type="number"
                                  value={manualCaloriesEditStr}
                                  onChange={(e) => setManualCaloriesEditStr(e.target.value)}
                                  className="w-24 text-xs font-mono p-1 rounded-lg border border-[#c7d7b3] dark:border-[#3c5128] bg-[#f4f8ee] dark:bg-[#111b0b] text-[#17250e] dark:text-white"
                                  min="0"
                                />
                                <span className="text-xs text-[#667757] dark:text-[#98a48c]">{t.calories}</span>
                              </div>
                            )}

                            <div className="p-2.5 rounded-[14px] bg-white dark:bg-[#172310] border border-[#d8e4c7] dark:border-[#2e401f] flex items-center justify-between text-xs">
                              <span className="font-bold text-[#536643] dark:text-[#b4c1a6]">
                                {copy.caloriesAndMacros}
                              </span>
                              <div className="flex items-center gap-2 font-mono">
                                <span className="font-bold text-[#457b10] dark:text-[#bef264]">
                                  {(manualOverrideEdit && manualCaloriesEditStr !== ''
                                    ? Math.max(0, parseInt(manualCaloriesEditStr, 10) || 0)
                                    : Math.round(editItemCalories || 0)
                                  ).toLocaleString('en-US')}{' '}
                                  {t.calories}
                                </span>
                                {editItemNutrients && (
                                  <span className="text-[#667757] dark:text-[#98a48c] text-[11px]">
                                    (P: {roundMacro(editItemNutrients.protein)}g | C: {roundMacro(editItemNutrients.carbs)}g | F: {roundMacro(editItemNutrients.fat)}g)
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-1">
                              <button
                                type="button"
                                onClick={handleCancelEditItem}
                                className="px-3 py-1.5 text-xs text-[#5d6e4e] hover:text-[#17250e] dark:text-[#98a48c] dark:hover:text-white cursor-pointer"
                              >
                                {copy.cancel}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleConfirmEditItem(cat.key, item.id)}
                                className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full bg-gradient-to-b from-[#d8f374] to-[#b4e44e] text-[#0c1506] text-xs font-extrabold shadow-xs transition cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>{copy.saveChanges}</span>
                              </button>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between p-3 rounded-[16px] bg-[#f4f8ee] dark:bg-[#131e0d] border border-[#d8e4c7] dark:border-[#2e401f] transition"
                        >
                          <div className="flex items-center gap-2.5 flex-1 pe-1 min-w-0">
                            {item.images && item.images.length > 0 && (
                              <img
                                src={item.images[0]}
                                alt={copy.mealPhotoAlt}
                                onClick={() => setLightboxPhoto(item.images![0])}
                                className="w-10 h-10 rounded-xl object-cover border border-[#c7d7b3] dark:border-[#3c5128] cursor-pointer shrink-0 hover:opacity-90"
                              />
                            )}

                            <div className="flex-1 min-w-0">
                              <span className="text-xs sm:text-sm font-bold text-[#17250e] dark:text-[#eef3e6] block truncate">
                                {item.notes || copy.recordedMealFallback}
                              </span>
                              {item.nutrients && (
                                <span className="text-[11px] text-[#5d6e4e] dark:text-[#98a48c] flex items-center gap-2 mt-0.5 font-mono">
                                  <span>P: {roundMacro(item.nutrients.protein)}g</span>
                                  <span>C: {roundMacro(item.nutrients.carbs)}g</span>
                                  <span>F: {roundMacro(item.nutrients.fat)}g</span>
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono font-bold text-xs sm:text-sm text-[#457b10] dark:text-[#bef264]">
                              {Math.round(item.calories || 0).toLocaleString('en-US')} {t.calories}
                            </span>
                            <div className="flex items-center gap-1 border-e border-[#d8e4c7] dark:border-[#2e401f] pe-1 me-1">
                              <button
                                id={`btn-edit-item-${item.id}`}
                                type="button"
                                onClick={() => handleStartEditItem(item)}
                                className="p-1.5 rounded-full text-[#5d6e4e] dark:text-[#cdd6c1] hover:text-[#17250e] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
                                title={copy.edit}
                                aria-label={copy.edit}
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                id={`btn-delete-item-${item.id}`}
                                type="button"
                                onClick={() => handleDeleteItem(cat.key, item.id)}
                                className="p-1.5 rounded-full text-[#667757] dark:text-[#98a48c] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
                                title={copy.del}
                                aria-label={copy.del}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[#d8e4c7] dark:border-[#2e401f] bg-[#eff5e6]/85 dark:bg-[#172410]/95 flex items-center gap-2.5 shrink-0">
          <button
            id="btn-save-confirm-past-date"
            type="button"
            onClick={handleRequestSave}
            className="flex-1 py-3 px-4 rounded-full bg-gradient-to-b from-[#d8f374] via-[#c7eb5d] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/85 font-extrabold text-sm shadow-md transition hover:brightness-105 active:scale-[0.98] cursor-pointer text-center"
          >
            {copy.saveAndConfirm}
          </button>
          <button
            id="btn-cancel-edit-past-date"
            type="button"
            onClick={onClose}
            className="py-3 px-5 rounded-full bg-white dark:bg-[#1e2c16] border border-[#c7d7b3] dark:border-[#3b5028] text-[#17250e] dark:text-[#eef3e6] font-bold text-sm transition cursor-pointer"
          >
            {copy.exit}
          </button>
        </div>
      </div>

      {/* Photo Lightbox */}
      {lightboxPhoto && (
        <div
          id="photo-lightbox-modal"
          className="fixed inset-0 z-70 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <div className="relative max-w-xl max-h-[85vh]">
            <img
              src={lightboxPhoto}
              alt={copy.mealPhotoAlt}
              className="max-w-full max-h-[85vh] rounded-2xl object-contain shadow-2xl"
            />
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              aria-label={t.close}
              title={t.close}
              className="absolute top-3 end-3 p-2 rounded-full bg-black/60 text-white hover:bg-black/80 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Second Confirmation Modal */}
      {showSaveConfirmModal && (
        <div
          id="save-confirmation-modal-backdrop"
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/85 p-4"
          onClick={() => !isSaving && setShowSaveConfirmModal(false)}
        >
          <div
            id="save-confirmation-modal"
            className="w-full max-w-sm bg-[#f7faf2] dark:bg-gradient-to-b dark:from-[#1d2c14] dark:to-[#101a0a] rounded-[26px] p-5 shadow-2xl border border-[#c7d7b3] dark:border-[#3c5128] text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
            dir={isRTL ? 'rtl' : 'ltr'}
          >
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/40 mx-auto flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-amber-600 dark:text-amber-400" />
            </div>

            <div className="space-y-1">
              <h4 className="font-bold text-base text-[#17250e] dark:text-[#f4f7ef]">
                {copy.confirmTitle}
              </h4>
              <p className="text-xs text-[#5d6e4e] dark:text-[#a2af95] leading-relaxed">
                {copy.confirmDesc(localizedDateLabel, currentTotalCalories.toLocaleString('en-US'), t.calories)}
              </p>
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              <button
                id="btn-confirm-save-yes"
                type="button"
                onClick={handleExecuteSave}
                disabled={isSaving}
                className="flex-1 py-2.5 px-4 rounded-full bg-gradient-to-b from-[#d8f374] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/85 font-extrabold text-xs sm:text-sm shadow-md transition cursor-pointer"
              >
                {isSaving ? (
                  <span className="flex items-center justify-center gap-1.5">
                    <span className="w-3.5 h-3.5 border-2 border-[#0c1506]/30 border-t-[#0c1506] rounded-full animate-spin" />
                    <span>{copy.saving}</span>
                  </span>
                ) : (
                  copy.yesSave
                )}
              </button>
              <button
                id="btn-confirm-save-no"
                type="button"
                onClick={() => setShowSaveConfirmModal(false)}
                disabled={isSaving}
                className="flex-1 py-2.5 px-4 rounded-full bg-white dark:bg-[#1e2c16] border border-[#c7d7b3] dark:border-[#3b5028] text-[#17250e] dark:text-[#eef3e6] font-bold text-xs sm:text-sm transition cursor-pointer"
              >
                {copy.noGoBack}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
