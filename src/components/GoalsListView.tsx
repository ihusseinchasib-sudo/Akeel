import React, { useState, useEffect, useRef } from 'react';
import { ArrowRight, ArrowLeft, Plus, Trash2, Edit3, CheckCircle2, ChevronRight, X } from 'lucide-react';
import { ChecklistIcon } from './ChecklistIcon';
import { AppOnlyGate } from './AppOnlyGate';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  getSavedGoals,
  addGoal,
  updateGoal,
  deleteGoal,
  GOALS_CHANGED_EVENT,
  type UserGoal,
  type GoalType,
} from '../services/goalsService';
import { TRANSLATIONS, type EffectiveLanguage } from '../services/settings';

interface GoalsListViewProps {
  onBack: () => void;
  onGoalsChange?: (goals: UserGoal[]) => void;
  effectiveLanguage?: EffectiveLanguage;
  isRTL?: boolean;
}

interface PresetOption {
  type: GoalType;
  labelTemplate: string;
  unit: string;
  fullUnit: string;
  macroLabel: string;
}

interface GoalsCopy {
  presets: PresetOption[];
  headerTitle: string;
  goalSingular: string;
  goalPlural: string;
  close: string;
  welcomeTitle: string;
  welcomeDesc: string;
  addGoal: string;
  dailyGoalsTitle: string;
  sortedByAdded: string;
  emptyTitle: string;
  emptyDesc: string;
  editGoal: string;
  deleteGoal: string;
  allAddedNotice: string;
  choosePresetPrompt: string;
  whatIsYourGoal: string;
  dailyTargetSuffix: (macro: string) => string;
  complete: string;
  goBack: string;
  goalUpdatedSuccess: string;
  goalAddedSuccess: string;
  renderGoal: (type: GoalType, formattedNum: string) => string;
}

const GOALS_COPY: Record<EffectiveLanguage, GoalsCopy> = {
  ar: {
    presets: [
      {
        type: 'calories',
        labelTemplate: 'أصل إلى _____ سعرة حرارية يومياً',
        unit: 'سعرة',
        fullUnit: 'سعرة حرارية',
        macroLabel: 'السعرات',
      },
      {
        type: 'protein',
        labelTemplate: 'أصل إلى _____ g بروتين',
        unit: 'g',
        fullUnit: 'g بروتين',
        macroLabel: 'البروتين',
      },
      {
        type: 'carbs',
        labelTemplate: 'أصل إلى _____ g كربوهيدرات',
        unit: 'g',
        fullUnit: 'g كربوهيدرات',
        macroLabel: 'الكربوهيدرات',
      },
      {
        type: 'fat',
        labelTemplate: 'أصل إلى _____ g دهون',
        unit: 'g',
        fullUnit: 'g دهون',
        macroLabel: 'الدهون',
      },
    ],
    headerTitle: 'قائمة الأهداف',
    goalSingular: 'هدف',
    goalPlural: 'أهداف',
    close: 'إغلاق',
    welcomeTitle: 'مرحباً بك في قائمة أهدافك الغذائية',
    welcomeDesc: 'هنا مساحتك الخاصة لتحديد ومتابعة غاياتك الغذائية اليومية بكل هدوء ووضوح. يمكنك تحديد مستويات السعرات والبروتين والكربوهيدرات والدهون التي تطمح للوصول إليها، لتكون لك دليلاً ثابتاً ومحفزاً أثناء يومك ووجباتك.',
    addGoal: 'إضافة هدف',
    dailyGoalsTitle: 'أهدافك اليومية',
    sortedByAdded: 'مرتبة حسب الإضافة',
    emptyTitle: 'لم تقم بإضافة أي هدف بعد',
    emptyDesc: 'اضغط على زر "إضافة هدف" بالأعلى لبدء تحديد أهدافك اليومية بدقة وسهولة.',
    editGoal: 'تعديل الهدف',
    deleteGoal: 'حذف الهدف',
    allAddedNotice: 'لقد قمت بإضافة جميع الأهداف المتاحة مسبقاً!',
    choosePresetPrompt: 'اختر أحد الأهداف الجاهزة التالية لتحديده:',
    whatIsYourGoal: 'كم هدفك؟',
    dailyTargetSuffix: (macro) => `${macro} اليومي المستهدف`,
    complete: 'إكمال',
    goBack: 'تراجع',
    goalUpdatedSuccess: 'تم تعديل الهدف بنجاح',
    goalAddedSuccess: 'تمت إضافة الهدف بنجاح',
    renderGoal: (type, formattedNum) => {
      switch (type) {
        case 'calories':
          return `${formattedNum} سعرة حرارية`;
        case 'protein':
          return `${formattedNum} g بروتين`;
        case 'carbs':
          return `${formattedNum} g كربوهيدرات`;
        case 'fat':
          return `${formattedNum} g دهون`;
      }
    },
  },
  en: {
    presets: [
      {
        type: 'calories',
        labelTemplate: 'Reach _____ kcal daily',
        unit: 'kcal',
        fullUnit: 'kcal',
        macroLabel: 'Calories',
      },
      {
        type: 'protein',
        labelTemplate: 'Reach _____ g protein',
        unit: 'g',
        fullUnit: 'g protein',
        macroLabel: 'Protein',
      },
      {
        type: 'carbs',
        labelTemplate: 'Reach _____ g carbs',
        unit: 'g',
        fullUnit: 'g carbs',
        macroLabel: 'Carbs',
      },
      {
        type: 'fat',
        labelTemplate: 'Reach _____ g fat',
        unit: 'g',
        fullUnit: 'g fat',
        macroLabel: 'Fat',
      },
    ],
    headerTitle: 'Goals List',
    goalSingular: 'goal',
    goalPlural: 'goals',
    close: 'Close',
    welcomeTitle: 'Welcome to your Nutrition Goals',
    welcomeDesc: 'Set and track your daily nutrition targets clearly. Choose your desired daily calories, protein, carbs, and fat targets to guide your meals every day.',
    addGoal: 'Add Goal',
    dailyGoalsTitle: 'Your Daily Goals',
    sortedByAdded: 'Ordered as added',
    emptyTitle: 'No goals added yet',
    emptyDesc: 'Tap "Add Goal" above to start setting your daily nutrition targets.',
    editGoal: 'Edit Goal',
    deleteGoal: 'Delete Goal',
    allAddedNotice: 'You have already added all available goals!',
    choosePresetPrompt: 'Choose a goal preset below to configure:',
    whatIsYourGoal: 'What is your target?',
    dailyTargetSuffix: (macro) => `Daily ${macro} target`,
    complete: 'Save',
    goBack: 'Back',
    goalUpdatedSuccess: 'Goal updated successfully',
    goalAddedSuccess: 'Goal added successfully',
    renderGoal: (type, formattedNum) => {
      switch (type) {
        case 'calories':
          return `${formattedNum} kcal`;
        case 'protein':
          return `${formattedNum} g protein`;
        case 'carbs':
          return `${formattedNum} g carbs`;
        case 'fat':
          return `${formattedNum} g fat`;
      }
    },
  },
  fa: {
    presets: [
      {
        type: 'calories',
        labelTemplate: 'رسیدن به _____ کالری روزانه',
        unit: 'کالری',
        fullUnit: 'کالری',
        macroLabel: 'کالری',
      },
      {
        type: 'protein',
        labelTemplate: 'رسیدن به _____ g پروتئین',
        unit: 'g',
        fullUnit: 'g پروتئین',
        macroLabel: 'پروتئین',
      },
      {
        type: 'carbs',
        labelTemplate: 'رسیدن به _____ g کربوهیدرات',
        unit: 'g',
        fullUnit: 'g کربوهیدرات',
        macroLabel: 'کربوهیدرات',
      },
      {
        type: 'fat',
        labelTemplate: 'رسیدن به _____ g چربی',
        unit: 'g',
        fullUnit: 'g چربی',
        macroLabel: 'چربی',
      },
    ],
    headerTitle: 'فهرست اهداف',
    goalSingular: 'هدف',
    goalPlural: 'هدف',
    close: 'بستن',
    welcomeTitle: 'به فهرست اهداف تغذیه‌ای خود خوش آمدید',
    welcomeDesc: 'فضای شخصی شما برای تعیین و پیگیری اهداف تغذیه‌ای روزانه. می‌توانید میزان کالری، پروتئین، کربوهیدرات و چربی هدف خود را مشخص کنید.',
    addGoal: 'افزودن هدف',
    dailyGoalsTitle: 'اهداف روزانه شما',
    sortedByAdded: 'مرتب‌شده بر اساس افزودن',
    emptyTitle: 'هنوز هدفی اضافه نکرده‌اید',
    emptyDesc: 'دکمه «افزودن هدف» در بالا را بزنید تا اهداف روزانه خود را تنظیم کنید.',
    editGoal: 'ویرایش هدف',
    deleteGoal: 'حذف هدف',
    allAddedNotice: 'شما همه اهداف موجود را قبلاً اضافه کرده‌اید!',
    choosePresetPrompt: 'یکی از اهداف آماده زیر را انتخاب کنید:',
    whatIsYourGoal: 'هدف شما چقدر است؟',
    dailyTargetSuffix: (macro) => `هدف روزانه ${macro}`,
    complete: 'تأیید',
    goBack: 'بازگشت',
    goalUpdatedSuccess: 'هدف با موفقیت ویرایش شد',
    goalAddedSuccess: 'هدف با موفقیت اضافه شد',
    renderGoal: (type, formattedNum) => {
      switch (type) {
        case 'calories':
          return `${formattedNum} کالری`;
        case 'protein':
          return `${formattedNum} g پروتئین`;
        case 'carbs':
          return `${formattedNum} g کربوهیدرات`;
        case 'fat':
          return `${formattedNum} g چربی`;
      }
    },
  },
  ku: {
    presets: [
      {
        type: 'calories',
        labelTemplate: 'گەیشتن بە _____ کالۆری ڕۆژانە',
        unit: 'کالۆری',
        fullUnit: 'کالۆری',
        macroLabel: 'کالۆری',
      },
      {
        type: 'protein',
        labelTemplate: 'گەیشتن بە _____ g پڕۆتین',
        unit: 'g',
        fullUnit: 'g پڕۆتین',
        macroLabel: 'پڕۆتین',
      },
      {
        type: 'carbs',
        labelTemplate: 'گەیشتن بە _____ g کاربۆهیدرات',
        unit: 'g',
        fullUnit: 'g کاربۆهیدرات',
        macroLabel: 'کاربۆهیدرات',
      },
      {
        type: 'fat',
        labelTemplate: 'گەیشتن بە _____ g چەوری',
        unit: 'g',
        fullUnit: 'g چەوری',
        macroLabel: 'چەوری',
      },
    ],
    headerTitle: 'لیستی ئامانجەکان',
    goalSingular: 'ئامانج',
    goalPlural: 'ئامانج',
    close: 'داخستن',
    welcomeTitle: 'بەخێربێیت بۆ لیستی ئامانجە خۆراکییەکانت',
    welcomeDesc: 'لێرە دەتوانیت ئامانجە خۆراکییەکانی ڕۆژانەت بە ئاسانی دیاری بکەیت وەک کالۆری، پڕۆتین، کاربۆهیدرات و چەوری.',
    addGoal: 'زیادکردنی ئامانج',
    dailyGoalsTitle: 'ئامانجەکانی ڕۆژانەت',
    sortedByAdded: 'ڕیزکراو بەپێی زیادکردن',
    emptyTitle: 'هێشتا هیچ ئامانجێکت زیاد نەکردووە',
    emptyDesc: 'دوگمەی «زیادکردنی ئامانج» لە سەرەوە دابگرە بۆ دیاریکردنی ئامانجەکانت.',
    editGoal: 'دەستکاریکردنی ئامانج',
    deleteGoal: 'سڕینەوەی ئامانج',
    allAddedNotice: 'هەموو ئامانجە بەردەستەکانت پێشتر زیاد کردووە!',
    choosePresetPrompt: 'یەکێک لەم ئامانجە ئامادەکراوانە هەڵبژێرە:',
    whatIsYourGoal: 'ئامانجەکەت چەندە؟',
    dailyTargetSuffix: (macro) => `ئامانجی ڕۆژانەی ${macro}`,
    complete: 'تەواوکردن',
    goBack: 'گەڕانەوە',
    goalUpdatedSuccess: 'ئامانجەکە بە سەرکەوتوویی دەستکاریکرا',
    goalAddedSuccess: 'ئامانجەکە بە سەرکەوتوویی زیادکرا',
    renderGoal: (type, formattedNum) => {
      switch (type) {
        case 'calories':
          return `${formattedNum} کالۆری`;
        case 'protein':
          return `${formattedNum} g پڕۆتین`;
        case 'carbs':
          return `${formattedNum} g کاربۆهیدرات`;
        case 'fat':
          return `${formattedNum} g چەوری`;
      }
    },
  },
  tk: {
    presets: [
      {
        type: 'calories',
        labelTemplate: 'گۆندە _____ کالوری یەتمەک',
        unit: 'کالوری',
        fullUnit: 'کالوری',
        macroLabel: 'کالوری',
      },
      {
        type: 'protein',
        labelTemplate: '_____ گرام پروتئین آلماق',
        unit: 'گم',
        fullUnit: 'گم پروتئین',
        macroLabel: 'پروتئین',
      },
      {
        type: 'carbs',
        labelTemplate: '_____ گرام کارب آلماق',
        unit: 'گم',
        fullUnit: 'گم کارب',
        macroLabel: 'کارب',
      },
      {
        type: 'fat',
        labelTemplate: '_____ گرام یاغ آلماق',
        unit: 'گم',
        fullUnit: 'گم یاغ',
        macroLabel: 'یاغ',
      },
    ],
    headerTitle: 'ماقساتلار ساناوی',
    goalSingular: 'ماقسات',
    goalPlural: 'ماقسات',
    close: 'یاپ',
    welcomeTitle: 'اییمیت ماقساتلاریڭیزیڭ ساناوینا خوش گەلدیڭیز',
    welcomeDesc: 'گۆندەلیک اییمیت ماقساتلاریڭیزی بەللەمەک وە ایزارلاماق ئۆچین شاخسی گئڭیشلیگیڭیز. کالوری، پروتئین، کارب وە یاغ ماقساتلاریڭیزی کئسگیتلەپ بیلەرسیڭیز.',
    addGoal: 'ماقسات قوش',
    dailyGoalsTitle: 'گۆندەلیک ماقساتلاریڭیز',
    sortedByAdded: 'قوشولان تەرتیبیندە',
    emptyTitle: 'ئەنتەک هیچ هیلی ماقسات قوشولمادی',
    emptyDesc: 'گۆندەلیک ماقساتلاریڭیزی سازلاماق ئۆچین یوقارداقی «ماقسات قوش» دۆومەسینە باسیڭ.',
    editGoal: 'ماقساتی ئۆیتگەت',
    deleteGoal: 'ماقساتی پوز',
    allAddedNotice: 'ئالیەتەرلی آهلی ماقساتلاری ئەییام قوشدوڭیز!',
    choosePresetPrompt: 'آشاقیداعی تایار ماقساتلاردان بیرینی سایلاڭ:',
    whatIsYourGoal: 'ماقساتاڭیز ناچە؟',
    dailyTargetSuffix: (macro) => `گۆندەلیک ${macro} ماقساتی`,
    complete: 'تاسدیقلا',
    goBack: 'ایزا',
    goalUpdatedSuccess: 'ماقسات ئۆستۆنلۆکلی تازەلەندی',
    goalAddedSuccess: 'ماقسات ئۆستۆنلۆکلی قوشولدی',
    renderGoal: (type, formattedNum) => {
      switch (type) {
        case 'calories':
          return `${formattedNum} کالوری`;
        case 'protein':
          return `${formattedNum} گم پروتئین`;
        case 'carbs':
          return `${formattedNum} گم کارب`;
        case 'fat':
          return `${formattedNum} گم یاغ`;
      }
    },
  },
};

export const GoalsListView: React.FC<GoalsListViewProps> = ({
  onBack,
  onGoalsChange,
  effectiveLanguage = 'ar',
  isRTL = true,
}) => {
  const t = TRANSLATIONS[effectiveLanguage] || TRANSLATIONS.ar;
  const copy = GOALS_COPY[effectiveLanguage] || GOALS_COPY.ar;

  const [goals, setGoals] = useState<UserGoal[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState<PresetOption | null>(null);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [inputValue, setInputValue] = useState<string>('');
  const [showSuccessCheck, setShowSuccessCheck] = useState(false);
  const [lastSuccessIsEdit, setLastSuccessIsEdit] = useState(false);

  const { isInstalled, isIOS, install } = usePWAInstall();

  const inputRef = useRef<HTMLInputElement>(null);
  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (successTimerRef.current) clearTimeout(successTimerRef.current);
      if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setGoals(getSavedGoals());
    const sync = () => setGoals(getSavedGoals());
    window.addEventListener(GOALS_CHANGED_EVENT, sync);
    return () => window.removeEventListener(GOALS_CHANGED_EVENT, sync);
  }, []);

  useEffect(() => {
    if (selectedPreset && inputRef.current) {
      if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
      focusTimerRef.current = setTimeout(() => {
        focusTimerRef.current = null;
        inputRef.current?.focus();
      }, 150);
    }
    return () => {
      if (focusTimerRef.current) {
        clearTimeout(focusTimerRef.current);
        focusTimerRef.current = null;
      }
    };
  }, [selectedPreset]);

  const existingTypes = new Set(goals.map((g) => g.type));
  const availablePresets = copy.presets.filter((p) => {
    if (editingGoalId) {
      const currentGoal = goals.find((g) => g.id === editingGoalId);
      return currentGoal?.type === p.type;
    }
    return !existingTypes.has(p.type);
  });

  const handleOpenAddModal = () => {
    setEditingGoalId(null);
    setSelectedPreset(null);
    setInputValue('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (goal: UserGoal) => {
    const preset = copy.presets.find((p) => p.type === goal.type);
    if (!preset) return;
    setEditingGoalId(goal.id);
    setSelectedPreset(preset);
    setInputValue(goal.targetValue.toString());
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedPreset(null);
    setEditingGoalId(null);
    setInputValue('');
  };

  const normalizeDigits = (val: string) =>
    val
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
      .replace(/[^0-9]/g, '');

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(normalizeDigits(e.target.value));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleCompleteGoal();
    }
  };

  const handleCompleteGoal = () => {
    if (!selectedPreset) return;
    const parsed = parseInt(normalizeDigits(inputValue), 10);
    if (isNaN(parsed) || parsed <= 0) return;

    const wasEdit = Boolean(editingGoalId);
    let updated: UserGoal[];
    if (editingGoalId) {
      updated = updateGoal(editingGoalId, parsed);
    } else {
      updated = addGoal(selectedPreset.type, parsed);
    }
    setGoals(updated);
    onGoalsChange?.(updated);

    setIsModalOpen(false);
    setSelectedPreset(null);
    setEditingGoalId(null);
    setInputValue('');

    if (successTimerRef.current) clearTimeout(successTimerRef.current);
    setLastSuccessIsEdit(wasEdit);
    setShowSuccessCheck(true);
    successTimerRef.current = setTimeout(() => {
      setShowSuccessCheck(false);
      successTimerRef.current = null;
    }, 1300);
  };

  const handleDeleteGoal = (id: string) => {
    const updated = deleteGoal(id);
    setGoals(updated);
    onGoalsChange?.(updated);
  };

  const renderGoalText = (goal: UserGoal) => {
    const formattedNum = Math.round(Math.max(0, goal.targetValue)).toLocaleString('en-US');
    return copy.renderGoal(goal.type, formattedNum);
  };

  const hasGoals = goals.length > 0;
  const canAddMore = availablePresets.length > 0 || editingGoalId !== null;

  return (
    <div
      id="goals-view-full-screen"
      className="relative min-h-screen w-full overflow-x-hidden flex flex-col font-sans bg-gradient-to-b from-[#f3f7ec] via-[#ebf2df] to-[#e1ebd2] dark:from-[#0a1606] dark:via-[#0b1707] dark:to-[#071104] text-[#17250e] dark:text-[#f2f6eb] transition-colors"
      dir={isRTL ? 'rtl' : 'ltr'}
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
          className="absolute top-[42%] -right-10 w-48 h-48 rounded-full blur-xl transform-gpu opacity-65 dark:opacity-80"
          style={{
            background:
              'radial-gradient(circle, rgba(114, 176, 40, 0.24) 0%, rgba(86, 140, 26, 0.08) 52%, transparent 74%)',
          }}
        />
      </div>

      {/* Top Glass Header */}
      <header className="sticky top-0 z-30 safe-area-top bg-[#f3f7ec]/85 dark:bg-[#0a1606]/85 backdrop-blur-md border-b border-[#ccd9ba]/80 dark:border-[#2a3b1d]">
        <div className="max-w-xl mx-auto px-4 py-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[13px] bg-[#e6f2cf] dark:bg-[#1e2f16] border border-[#c0d59d] dark:border-[#3e5428] flex items-center justify-center">
              <ChecklistIcon size={20} />
            </div>
            <div className="flex items-center gap-2">
              <h1 className="font-extrabold text-base sm:text-lg text-[#17250e] dark:text-[#f4f7ef]">
                {copy.headerTitle}
              </h1>
              {isInstalled && (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#c5ef56]/30 dark:bg-[#a3e635]/20 text-[#3c6f0a] dark:text-[#c5ef56] font-mono">
                  {goals.length} {goals.length === 1 ? copy.goalSingular : copy.goalPlural}
                </span>
              )}
            </div>
          </div>

          <button
            id="btn-back-from-goals"
            type="button"
            onClick={onBack}
            className="w-10 h-10 rounded-full flex items-center justify-center bg-white/85 dark:bg-[#162310]/95 hover:bg-white dark:hover:bg-[#1e2f16] border border-[#c7d7b3] dark:border-[#4b6430] text-[#17250e] dark:text-[#f2f6eb] shadow-[inset_0_1px_0_rgba(184,238,94,0.22)] active:scale-95 transition cursor-pointer"
            title={t.back}
            aria-label={t.back}
          >
            {isRTL ? (
              <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={2.2} />
            ) : (
              <ArrowRight className="w-[18px] h-[18px]" strokeWidth={2.2} />
            )}
          </button>
        </div>
      </header>

      {/* Main Container */}
      {!isInstalled ? (
        <AppOnlyGate
          feature="goals"
          effectiveLanguage={effectiveLanguage}
          isRTL={isRTL}
          isIOS={isIOS}
          onInstallPWA={install}
        />
      ) : (
        <main className="relative z-10 flex-1 max-w-xl w-full mx-auto p-4 sm:p-6 safe-area-page-pb flex flex-col space-y-5">
          {!hasGoals ? (
            <section className="p-5 sm:p-6 rounded-[26px] bg-white/88 dark:bg-gradient-to-br dark:from-[#233617]/92 dark:to-[#111b0b]/96 border border-[#ccd9ba] dark:border-[#3c5128] shadow-[0_12px_28px_rgba(32,52,18,0.06)] dark:shadow-[inset_0_1px_0_rgba(186,236,92,0.2),0_12px_30px_rgba(4,9,2,0.48)] relative overflow-hidden">
              <div className="flex items-start gap-3.5">
                <div className="p-2.5 rounded-[14px] bg-[#e6f2cf] dark:bg-[#223516] border border-[#c0d59d] dark:border-[#415c29] shrink-0 mt-0.5">
                  <ChecklistIcon size={24} />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-base font-bold text-[#17250e] dark:text-[#f4f7ef]">
                    {copy.welcomeTitle}
                  </h2>
                  <p className="text-xs sm:text-sm leading-relaxed text-[#5d6e4e] dark:text-[#b4c1a6] font-normal">
                    {copy.welcomeDesc}
                  </p>
                </div>
              </div>

              <div className="mt-4 pt-3.5 border-t border-[#d8e4c7] dark:border-[#2e401f] flex justify-end">
                <button
                  id="btn-open-add-goal"
                  type="button"
                  onClick={handleOpenAddModal}
                  className="w-full sm:w-auto px-6 py-3 rounded-full bg-gradient-to-b from-[#d8f374] via-[#c7eb5d] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/85 text-xs sm:text-sm font-extrabold shadow-[0_6px_18px_rgba(186,232,72,0.24)] hover:brightness-105 active:scale-[0.98] transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{copy.addGoal}</span>
                </button>
              </div>
            </section>
          ) : (
            <div className="flex items-center justify-between px-1">
              <div>
                <h2 className="text-sm font-bold text-[#17250e] dark:text-[#f4f7ef]">
                  {copy.dailyGoalsTitle}
                </h2>
                <p className="text-xs text-[#5d6e4e] dark:text-[#96a388]">
                  {copy.sortedByAdded}
                </p>
              </div>

              {canAddMore && (
                <button
                  id="btn-open-add-goal-circle"
                  type="button"
                  onClick={handleOpenAddModal}
                  className="w-10 h-10 rounded-full bg-gradient-to-b from-[#d8f374] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/85 shadow-[0_6px_18px_rgba(186,232,72,0.28)] flex items-center justify-center active:scale-90 transition cursor-pointer"
                  title={copy.addGoal}
                  aria-label={copy.addGoal}
                >
                  <Plus className="w-5 h-5" strokeWidth={2.5} />
                </button>
              )}
            </div>
          )}

          {/* Goals List Section */}
          <section className="space-y-3">
            {!hasGoals ? (
              <div className="p-8 text-center rounded-[26px] bg-white/75 dark:bg-[#14200d]/85 border border-dashed border-[#b9cd9d] dark:border-[#3a5026] flex flex-col items-center justify-center space-y-2.5">
                <div className="w-12 h-12 rounded-[16px] bg-[#e6f2cf] dark:bg-[#223516] border border-[#c0d59d] dark:border-[#415c29] flex items-center justify-center">
                  <ChecklistIcon size={24} />
                </div>
                <p className="text-sm font-bold text-[#17250e] dark:text-[#eef3e6]">
                  {copy.emptyTitle}
                </p>
                <p className="text-xs text-[#5d6e4e] dark:text-[#98a48c] max-w-xs">
                  {copy.emptyDesc}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {goals.map((g, index) => {
                  const itemNumber = index + 1;
                  return (
                    <div
                      key={g.id}
                      className="p-4 rounded-[22px] bg-white/88 dark:bg-gradient-to-br dark:from-[#223417]/92 dark:to-[#121d0c]/95 border border-[#ccd9ba] dark:border-[#394e26] shadow-[0_8px_20px_rgba(32,52,18,0.04)] dark:shadow-[inset_0_1px_0_rgba(186,236,92,0.18)] flex items-center justify-between group hover:border-[#8bc930] transition"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-7 h-7 rounded-full bg-[#e6f2cf] dark:bg-[#243817] text-[#457b10] dark:text-[#bef264] font-mono font-bold text-xs flex items-center justify-center shrink-0 border border-[#bfd59a] dark:border-[#415c29]">
                          {itemNumber}
                        </span>
                        <span className="text-sm sm:text-base font-bold text-[#17250e] dark:text-[#f4f7ef]">
                          {itemNumber}. {renderGoalText(g)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(g)}
                          className="p-2 rounded-full text-[#5d6e4e] dark:text-[#cdd6c1] hover:text-[#17250e] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
                          title={copy.editGoal}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteGoal(g.id)}
                          className="p-2 rounded-full text-[#667757] dark:text-[#98a48c] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
                          title={copy.deleteGoal}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </main>
      )}

      {/* Floating Modal */}
      {isModalOpen && (
        <div
          id="modal-add-goal-overlay"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={handleCloseModal}
        >
          <div
            id="modal-add-goal-box"
            className="w-full max-w-md bg-[#f7faf2] dark:bg-gradient-to-b dark:from-[#1d2c14] dark:to-[#101a0a] border border-[#c7d7b3] dark:border-[#3c5128] rounded-[28px] p-5 sm:p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
            dir={isRTL ? 'rtl' : 'ltr'}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#d8e4c7] dark:border-[#2e401f]">
              <h3 className="text-base sm:text-lg font-bold text-[#17250e] dark:text-[#f4f7ef]">
                {editingGoalId ? copy.editGoal : copy.addGoal}
              </h3>
              <button
                type="button"
                onClick={handleCloseModal}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#5d6e4e] dark:text-[#cdd6c1] hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
                aria-label={copy.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!selectedPreset ? (
              <div className="space-y-2.5 py-1">
                {availablePresets.length === 0 ? (
                  <div className="p-4 text-center text-xs text-[#5d6e4e] dark:text-[#98a48c]">
                    {copy.allAddedNotice}
                  </div>
                ) : (
                  <>
                    <p className="text-xs text-[#5d6e4e] dark:text-[#a2af95] mb-2 font-semibold">
                      {copy.choosePresetPrompt}
                    </p>

                    {availablePresets.map((preset) => (
                      <button
                        key={preset.type}
                        type="button"
                        onClick={() => setSelectedPreset(preset)}
                        className="w-full p-3.5 rounded-[18px] bg-white dark:bg-[#172310] hover:bg-[#e6f2cf] dark:hover:bg-[#223516] border border-[#c9d7b5] dark:border-[#344823] hover:border-[#8bc930] transition-all flex items-center justify-between group active:scale-[0.99] cursor-pointer"
                      >
                        <span className="text-sm font-bold text-[#17250e] dark:text-[#eef3e6]">
                          {preset.labelTemplate}
                        </span>
                        <ChevronRight
                          className={`w-4 h-4 text-[#558c16] dark:text-[#b4ee62] transition ${
                            isRTL ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    ))}
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-5 py-2 animate-in fade-in duration-200">
                <div className="text-center space-y-1">
                  <h4 className="text-lg sm:text-xl font-extrabold text-[#17250e] dark:text-[#f4f7ef]">
                    {copy.whatIsYourGoal}
                  </h4>
                  <p className="text-xs text-[#5d6e4e] dark:text-[#a2af95]">
                    {copy.dailyTargetSuffix(selectedPreset.macroLabel)}
                  </p>
                </div>

                <div className="flex items-center justify-center">
                  <div className="inline-flex items-center gap-2 p-2.5 px-5 rounded-[20px] bg-white dark:bg-[#141f0e] border-2 border-[#8bc930]/70 focus-within:border-[#a2dd46] transition shadow-inner">
                    <input
                      ref={inputRef}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoFocus
                      value={inputValue}
                      onChange={handleInputChange}
                      onKeyDown={handleKeyDown}
                      placeholder="0"
                      className="w-28 text-center text-2xl font-bold font-mono bg-transparent text-[#17250e] dark:text-[#bef264] outline-none"
                    />
                    <span className="text-sm sm:text-base font-bold text-[#5d6e4e] dark:text-[#b4c1a6] font-sans">
                      {selectedPreset.unit}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={handleCompleteGoal}
                    disabled={!inputValue || !(parseInt(normalizeDigits(inputValue), 10) > 0)}
                    className="flex-1 py-3 px-4 rounded-full bg-gradient-to-b from-[#d8f374] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/85 font-extrabold text-sm shadow-md active:scale-95 disabled:opacity-50 disabled:pointer-events-none transition cursor-pointer"
                  >
                    {copy.complete}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (editingGoalId) {
                        handleCloseModal();
                      } else {
                        setSelectedPreset(null);
                        setInputValue('');
                      }
                    }}
                    className="py-3 px-5 rounded-full bg-white dark:bg-[#1e2c16] border border-[#c7d7b3] dark:border-[#3b5028] text-[#17250e] dark:text-[#eef3e6] font-bold text-sm active:scale-95 transition cursor-pointer"
                  >
                    {copy.goBack}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Checkmark Feedback */}
      {showSuccessCheck && (
        <div
          id="goal-success-checkmark-overlay"
          className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center p-4"
        >
          <div className="p-6 rounded-[26px] bg-[#182611]/95 border border-[#8bc930]/60 text-[#bef264] shadow-2xl backdrop-blur-md flex flex-col items-center justify-center space-y-2 animate-in zoom-in-75 duration-300">
            <div className="w-16 h-16 rounded-full bg-[#c5ef56]/20 flex items-center justify-center animate-bounce">
              <CheckCircle2 className="w-10 h-10 text-[#bef264]" />
            </div>
            <span className="text-sm font-bold text-white tracking-wide">
              {lastSuccessIsEdit ? copy.goalUpdatedSuccess : copy.goalAddedSuccess}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
