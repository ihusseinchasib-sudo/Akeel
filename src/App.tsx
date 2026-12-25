import { useState, useMemo, useEffect, useCallback } from 'react';
import { X, Sparkles, ArrowRight, Trash2 } from 'lucide-react';
import { AppLogo } from './components/AppLogo';
import { DashboardHeader } from './components/DashboardHeader';
import { DailySummaryCard } from './components/DailySummaryCard';
import { CategoryCardsList } from './components/CategoryCardsList';
import { CameraCaptureModal } from './components/CameraCaptureModal';
import { BarcodeScannerModal } from './components/BarcodeScannerModal';
import { TextDetailsStep } from './components/TextDetailsStep';
import { CalorieResultView } from './components/CalorieResultView';
import { MealCategorySelector } from './components/MealCategorySelector';
import { MealDetailModal } from './components/MealDetailModal';
import { HistoryView } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';
import { StorageView } from './components/StorageView';
import { WeeklyChartView } from './components/WeeklyChartView';
import { GoalsListView } from './components/GoalsListView';
import { MidnightGoalAuditModal } from './components/MidnightGoalAuditModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { BottomNavBar } from './components/BottomNavBar';
import { SavedMealsModal } from './components/SavedMealsModal';
import { SavedMealsView } from './components/SavedMealsView';
import { ShualatiView } from './components/ShualatiView';

import { useAppSettings } from './hooks/useAppSettings';
import { useMealsData } from './hooks/useMealsData';
import { useCalorieCalculator } from './hooks/useCalorieCalculator';
import { getSavedGoals, hydrateGoalsFromIDB, GOALS_CHANGED_EVENT, type UserGoal } from './services/goalsService';
import type { SavedMeal } from './services/savedMealsService';
import type { MealCategory, MealItem, DayRecord } from './types';
import { getTodayDateString, getYesterdayDateString, getDayRecord, parseDateStr, formatCustomLocalizedDate } from './services/db';

type AppFlow = 'idle' | 'camera' | 'barcode_scanner' | 'text_details' | 'result' | 'select_category';

export default function App() {
  const {
    languageChoice,
    themeChoice,
    effectiveLanguage,
    isRTL,
    t,
    updateLanguage,
    updateTheme,
  } = useAppSettings();

  const {
    currentDayRecord,
    historyRecords,
    saveMeal,
    deleteMeal,
    refreshData,
  } = useMealsData();

  const {
    draftPhotos,
    setDraftPhotos,
    draftNotes,
    setDraftNotes,
    calculationResult,
    setCalculationResult,
    isCalculating,
    calculationError,
    setCalculationError,
    editingItemId,
    editingItemDateStr,
    editingItemTimestamp,
    preselectedCategory,
    resetDraft,
    discardDraft,
    hasActiveDraft,
    cancelCalculation,
    startNewMeasurement,
    setExistingItemForEdit,
    calculateCalories,
  } = useCalorieCalculator(isRTL, effectiveLanguage);

  // App Navigation & Modals
  type MainTab = 'home' | 'meals' | 'stats' | 'streaks' | 'history';
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [activeFlow, setActiveFlow] = useState<AppFlow>('idle');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isGoalsOpen, setIsGoalsOpen] = useState(false);
  const [isStorageOpen, setIsStorageOpen] = useState(false);
  const [isSavedMealsPickerOpen, setIsSavedMealsPickerOpen] = useState(false);
  const [userGoals, setUserGoals] = useState<UserGoal[]>(() => getSavedGoals());
  const [activeDetailCategory, setActiveDetailCategory] = useState<MealCategory | null>(null);

  const targetCalories = useMemo(() => {
    const g = userGoals.find((goal) => goal.type === 'calories');
    return g ? g.targetValue : 2000;
  }, [userGoals]);

  const targetProtein = useMemo(() => {
    const g = userGoals.find((goal) => goal.type === 'protein');
    return g ? g.targetValue : 100;
  }, [userGoals]);

  const targetCarbs = useMemo(() => {
    const g = userGoals.find((goal) => goal.type === 'carbs');
    return g ? g.targetValue : 150;
  }, [userGoals]);

  const targetFat = useMemo(() => {
    const g = userGoals.find((goal) => goal.type === 'fat');
    return g ? g.targetValue : 70;
  }, [userGoals]);

  // Midnight goals audit on first daily login
  const [midnightAuditData, setMidnightAuditData] = useState<{
    show: boolean;
    yesterdayRecord: DayRecord | null;
    goals: UserGoal[];
  }>({ show: false, yesterdayRecord: null, goals: [] });

  // Check if today is a new day and user hasn't audited yesterday's goals yet
  const checkMidnightAudit = useCallback(async () => {
    const todayStr = getTodayDateString();
    const lastAuditedDate = localStorage.getItem('akeel_last_goal_audit_date');
    const savedGoals = getSavedGoals();

    // A goal can ONLY be evaluated for yesterday if it existed before today (not created today)
    const eligibleGoals = savedGoals.filter((g) => {
      if (g.createdDateStr && g.createdDateStr >= todayStr) return false;
      if (g.createdAt) {
        const goalDate = new Date(g.createdAt);
        const goalDateStr = `${goalDate.getFullYear()}-${String(goalDate.getMonth() + 1).padStart(2, '0')}-${String(goalDate.getDate()).padStart(2, '0')}`;
        if (goalDateStr >= todayStr) return false;
      }
      return true;
    });

    // Only run if today is different from last audited date and user actually had goals active yesterday
    if (lastAuditedDate !== todayStr && eligibleGoals.length > 0) {
      // Mark today as audited immediately to prevent any reload loops
      localStorage.setItem('akeel_last_goal_audit_date', todayStr);
      const yesterdayStr = getYesterdayDateString();
      try {
        const yRec = await getDayRecord(yesterdayStr);
        setMidnightAuditData({
          show: true,
          yesterdayRecord: yRec,
          goals: eligibleGoals,
        });
      } catch (e) {
        console.warn('[Audit] Could not load yesterday record for audit:', e);
      }
    } else if (lastAuditedDate !== todayStr) {
      // Mark today as audited so user returning later today won't be audited falsely
      localStorage.setItem('akeel_last_goal_audit_date', todayStr);
    }
  }, []);

  useEffect(() => {
    checkMidnightAudit();

    const handleVisibilityOrFocus = () => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        checkMidnightAudit();
      }
    };

    window.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    return () => {
      window.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [checkMidnightAudit]);

  const handleCompleteMidnightAudit = useCallback(() => {
    const todayStr = getTodayDateString();
    localStorage.setItem('akeel_last_goal_audit_date', todayStr);
    setMidnightAuditData({ show: false, yesterdayRecord: null, goals: [] });
  }, []);

  // Keep userGoals synchronized immediately on custom event, storage sync, IDB hydration, or PWA/tab focus
  useEffect(() => {
    const syncGoals = () => {
      setUserGoals(getSavedGoals());
    };

    void hydrateGoalsFromIDB().then((goals) => {
      if (goals.length > 0) {
        setUserGoals(goals);
      }
    });

    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key === 'akeel_user_goals') {
        syncGoals();
      }
    };

    const handleVisibilityOrFocusGoals = () => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        syncGoals();
      }
    };

    window.addEventListener(GOALS_CHANGED_EVENT, syncGoals);
    window.addEventListener('storage', handleStorage);
    window.addEventListener('visibilitychange', handleVisibilityOrFocusGoals);
    window.addEventListener('focus', handleVisibilityOrFocusGoals);

    return () => {
      window.removeEventListener(GOALS_CHANGED_EVENT, syncGoals);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('visibilitychange', handleVisibilityOrFocusGoals);
      window.removeEventListener('focus', handleVisibilityOrFocusGoals);
    };
  }, []);

  // Handle browser back navigation & Android swipe back safely
  useEffect(() => {
    if (isStorageOpen) {
      window.history.pushState({ akeelScreen: 'storage' }, '');
    } else if (isGoalsOpen) {
      window.history.pushState({ akeelScreen: 'goals' }, '');
    } else if (isSettingsOpen) {
      window.history.pushState({ akeelScreen: 'settings' }, '');
    } else if (activeFlow !== 'idle') {
      window.history.pushState({ akeelFlow: activeFlow }, '');
    } else if (activeTab !== 'home') {
      window.history.pushState({ akeelTab: activeTab }, '');
    }

    const handlePopState = () => {
      if (isStorageOpen) {
        setIsStorageOpen(false);
      } else if (isGoalsOpen) {
        setUserGoals(getSavedGoals());
        setIsGoalsOpen(false);
      } else if (isSettingsOpen) {
        setIsSettingsOpen(false);
      } else if (activeFlow === 'camera' || activeFlow === 'barcode_scanner') {
        setActiveFlow('text_details');
      } else if (activeFlow === 'select_category') {
        setActiveFlow('result');
      } else if (activeFlow === 'result') {
        setActiveFlow('text_details');
      } else if (activeFlow === 'text_details') {
        // Return safely to idle WITHOUT losing the draft
        setActiveFlow('idle');
      } else if (activeTab !== 'home') {
        setActiveTab('home');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [activeFlow, activeTab, isGoalsOpen, isSettingsOpen, isStorageOpen]);

  // Protect against accidental tab close or page reload when there's an active draft
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasActiveDraft && activeFlow !== 'idle') {
        e.preventDefault();
        e.returnValue = '';
        return '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasActiveDraft, activeFlow]);

  const handleStartNewFlow = (cat?: MealCategory) => {
    startNewMeasurement(cat);
    if (hasActiveDraft && calculationResult) {
      setActiveFlow('result');
    } else {
      setActiveFlow('text_details');
    }
  };

  const handleTriggerCalculation = async (notes: string) => {
    // Stay on text_details so tips cycle directly under the calculation button without jumping
    const res = await calculateCalories(notes);
    if (res) {
      setActiveFlow('result');
    }
  };

  const handleCancelOrEdit = () => {
    cancelCalculation();
    setActiveFlow('text_details');
  };

  const handleSaveMealToCategory = async (category: MealCategory) => {
    if (!calculationResult) return;

    const todayStr = getTodayDateString();
    const newItem: MealItem = {
      id: editingItemId || `${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
      category,
      calories: calculationResult.estimatedCalories || 0,
      notes: draftNotes,
      images: draftPhotos,
      summary: calculationResult.summary,
      dishes: calculationResult.dishes,
      nutrients: calculationResult.nutrients,
      relativeScaleAnalysis: calculationResult.relativeScaleAnalysis,
      timestamp: editingItemTimestamp || Date.now(),
      dateStr: editingItemDateStr || todayStr,
    };

    await saveMeal(newItem);
    resetDraft();
    setActiveFlow('idle');
  };

  const handleEditExistingItem = (item: MealItem) => {
    setActiveDetailCategory(null);
    setExistingItemForEdit(item);
    if (item.summary || (item.dishes && item.dishes.length > 0)) {
      setActiveFlow('result');
    } else {
      setActiveFlow('text_details');
    }
  };

  const handleDeleteExistingItem = async (item: MealItem) => {
    await deleteMeal(item);
  };

  const defaultServingLabel =
    effectiveLanguage === 'fa'
      ? '۱ وعده'
      : effectiveLanguage === 'ku'
      ? '١ ژەم'
      : effectiveLanguage === 'tk'
      ? '1 پورسییا'
      : effectiveLanguage === 'en'
      ? '1 serving'
      : '1 وجبة';

  const handleLogSavedMealDirectly = async (meal: SavedMeal, category: MealCategory) => {
    const todayStr = getTodayDateString();
    const newItem: MealItem = {
      id: `${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
      category,
      calories: meal.calories,
      notes: meal.name,
      images: [],
      summary: meal.summary || (meal.notes ? `${meal.name}: ${meal.notes}` : meal.name),
      dishes:
        meal.dishes && meal.dishes.length > 0
          ? meal.dishes
          : [{ name: meal.name, portion: defaultServingLabel, calories: meal.calories }],
      nutrients: meal.nutrients || { protein: 0, carbs: 0, fat: 0 },
      timestamp: Date.now(),
      dateStr: todayStr,
    };

    await saveMeal(newItem);
    refreshData(true);
  };

  const handleMeasureSavedMeal = (meal: SavedMeal) => {
    if (meal.calories === 0 && (!meal.dishes || meal.dishes.length === 0)) {
      setDraftNotes(meal.notes || meal.name);
      setDraftPhotos(meal.image ? [meal.image] : []);
      setCalculationResult(null);
      setActiveTab('home');
      setActiveFlow('text_details');
      return;
    }
    setDraftNotes(meal.notes || meal.name);
    setDraftPhotos(meal.image ? [meal.image] : []);
    setCalculationResult({
      estimatedCalories: meal.calories,
      summary: meal.summary || (meal.notes ? `${meal.name}: ${meal.notes}` : meal.name),
      dishes:
        meal.dishes && meal.dishes.length > 0
          ? meal.dishes
          : [{ name: meal.name, portion: defaultServingLabel, calories: meal.calories }],
      nutrients: meal.nutrients || { protein: 0, carbs: 0, fat: 0 },
      isFood: true,
    });
    setActiveTab('home');
    setActiveFlow('result');
  };

  // Calculate day's total macronutrients
  const allDailyMeals = useMemo(() => {
    if (!currentDayRecord?.meals) return [];
    return [
      ...(currentDayRecord.meals.breakfast || []),
      ...(currentDayRecord.meals.lunch || []),
      ...(currentDayRecord.meals.dinner || []),
      ...(currentDayRecord.meals.snack || []),
    ];
  }, [currentDayRecord]);

  const dailyTotalProtein = useMemo(() => {
    return Math.round(allDailyMeals.reduce((sum, item) => sum + (item.nutrients?.protein || 0), 0) * 10) / 10;
  }, [allDailyMeals]);

  const dailyTotalCarbs = useMemo(() => {
    return Math.round(allDailyMeals.reduce((sum, item) => sum + (item.nutrients?.carbs || 0), 0) * 10) / 10;
  }, [allDailyMeals]);

  const dailyTotalFat = useMemo(() => {
    return Math.round(allDailyMeals.reduce((sum, item) => sum + (item.nutrients?.fat || 0), 0) * 10) / 10;
  }, [allDailyMeals]);

  // Localized date for today
  const todayFormattedDate = useMemo(() => {
    if (!currentDayRecord?.dateStr) {
      return formatCustomLocalizedDate(new Date(), effectiveLanguage).formattedDateLabel;
    }
    const d = parseDateStr(currentDayRecord.dateStr);
    return formatCustomLocalizedDate(d, effectiveLanguage).formattedDateLabel;
  }, [currentDayRecord?.dateStr, effectiveLanguage]);

  // 0. Full-Screen Midnight Goals Audit on new day login
  if (midnightAuditData.show) {
    return (
      <MidnightGoalAuditModal
        yesterdayRecord={midnightAuditData.yesterdayRecord}
        goals={midnightAuditData.goals}
        onComplete={handleCompleteMidnightAudit}
        effectiveLanguage={effectiveLanguage}
        isRTL={isRTL}
      />
    );
  }

  // 1. Full-Screen Storage View
  if (isStorageOpen) {
    return (
      <StorageView
        onBack={() => setIsStorageOpen(false)}
        onDataReset={() => {
          refreshData(true);
          setUserGoals(getSavedGoals());
        }}
        onDataRestored={() => {
          refreshData(true);
          setUserGoals(getSavedGoals());
        }}
        effectiveLanguage={effectiveLanguage}
        isRTL={isRTL}
      />
    );
  }


  // 4. Full-Screen Goals List View
  if (isGoalsOpen) {
    return (
      <GoalsListView
        onBack={() => {
          setUserGoals(getSavedGoals());
          setIsGoalsOpen(false);
        }}
        onGoalsChange={(updated) => setUserGoals(updated)}
        effectiveLanguage={effectiveLanguage}
        isRTL={isRTL}
      />
    );
  }

  // 5. Full-Screen Settings View
  if (isSettingsOpen) {
    return (
      <SettingsView
        languageChoice={languageChoice}
        themeChoice={themeChoice}
        effectiveLanguage={effectiveLanguage}
        onLanguageChange={updateLanguage}
        onThemeChange={updateTheme}
        onOpenStorage={() => setIsStorageOpen(true)}
        onBack={() => setIsSettingsOpen(false)}
      />
    );
  }

  return (
    <div
      className="min-h-screen bg-[#f3f7ec] dark:bg-[#081205] text-[#17250e] dark:text-[#f2f6eb] flex flex-col font-sans transition-colors selection:bg-lime-500/25 overflow-x-hidden"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      {/* FLOW 1: Text Details / Notes Step */}
      {activeFlow === 'text_details' && (
        <main className="flex-1 w-full flex flex-col overflow-x-hidden">
          <TextDetailsStep
            photos={draftPhotos}
            notes={draftNotes}
            onPhotosChange={setDraftPhotos}
            onNotesChange={setDraftNotes}
            onRequestAddPhotos={() => setActiveFlow('camera')}
            onRequestScanBarcode={() => setActiveFlow('barcode_scanner')}
            onSubmit={handleTriggerCalculation}
            onCancelCalculation={cancelCalculation}
            onBack={() => {
              // Safely return to idle without deleting draft notes/photos
              setActiveFlow('idle');
            }}
            onDiscardDraft={() => {
              discardDraft();
              setActiveFlow('idle');
            }}
            isLoading={isCalculating}
            effectiveLanguage={effectiveLanguage}
            isRTL={isRTL}
            errorMessage={calculationError}
            onClearError={() => setCalculationError(null)}
          />
        </main>
      )}

      {/* FLOW 2: Calorie Result Screen */}
      {activeFlow === 'result' && (
        <main className="flex-1 w-full flex flex-col overflow-x-hidden">
          <CalorieResultView
            result={calculationResult}
            photos={draftPhotos}
            notes={draftNotes}
            effectiveLanguage={effectiveLanguage}
            isRTL={isRTL}
            onEdit={handleCancelOrEdit}
            onComplete={() => {
              if (editingItemId) {
                // When editing an existing recorded meal, always allow re-confirming meal category
                setActiveFlow('select_category');
              } else if (preselectedCategory) {
                handleSaveMealToCategory(preselectedCategory);
              } else {
                setActiveFlow('select_category');
              }
            }}
          />
        </main>
      )}

      {/* FLOW 3: Meal Category Selector Screen */}
      {activeFlow === 'select_category' && calculationResult && (
        <main className="flex-1 w-full flex flex-col overflow-x-hidden">
          <MealCategorySelector
            calories={calculationResult.estimatedCalories}
            onSelectCategory={handleSaveMealToCategory}
            onBack={() => setActiveFlow('result')}
            effectiveLanguage={effectiveLanguage}
            isRTL={isRTL}
            isEditing={Boolean(editingItemId)}
            initialCategory={preselectedCategory}
          />
        </main>
      )}

      {/* MAIN 4-TAB DASHBOARD (Idle) */}
      {activeFlow === 'idle' && (
        <div className="flex-1 flex flex-col">
          {/* TAB 1: الرئيسية (Home) */}
          {activeTab === 'home' && (
            <>
              {/* Top Header */}
              <DashboardHeader
                onOpenGoals={() => setIsGoalsOpen(true)}
                onOpenSettings={() => setIsSettingsOpen(true)}
                settingsTitle={t.settings}
                goalsTitle={
                  effectiveLanguage === 'ar'
                    ? 'قائمة الأهداف'
                    : effectiveLanguage === 'fa'
                    ? 'فهرست اهداف'
                    : effectiveLanguage === 'ku'
                    ? 'لیستی ئامانجەکان'
                    : effectiveLanguage === 'tk'
                    ? 'ماقساتلار ساناوی'
                    : 'Goals List'
                }
              />

              <main className="flex-1 max-w-xl w-full mx-auto p-4 sm:p-6 flex flex-col justify-start overflow-x-hidden safe-area-main-pb">
                <div className="space-y-6">
                  {/* Active Draft Resume Banner if unsaved draft exists */}
                  {hasActiveDraft && (
                    <div
                      id="active-draft-banner"
                      className="p-4 sm:p-5 rounded-[24px] bg-[#edf6dc]/95 dark:bg-gradient-to-br dark:from-[#253a18]/90 dark:to-[#14200d]/95 border border-[#b9d48d] dark:border-[#4c6b2d] shadow-[0_10px_24px_rgba(32,52,18,0.08)] dark:shadow-[inset_0_1px_0_rgba(186,236,92,0.22),0_10px_28px_rgba(4,9,2,0.45)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-in fade-in duration-200"
                    >
                      <div className="flex items-start gap-3">
                        <div className="p-2.5 rounded-[14px] bg-[#d9f0a3] dark:bg-[#2b421b] text-[#457b10] dark:text-[#b4ee62] border border-[#b6d47d] dark:border-[#4b6a2c] shrink-0 mt-0.5 sm:mt-0">
                          <Sparkles className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs sm:text-sm font-bold text-[#17250e] dark:text-[#f2f6eb]">
                              {t.savedDraftNotice}
                            </span>
                            {calculationResult && (
                              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#c5ef56]/30 dark:bg-[#a3e635]/20 text-[#38660a] dark:text-[#c5ef56] border border-[#9fd648]/40">
                                {calculationResult.estimatedCalories} {t.caloriesKcal}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#5d6e4e] dark:text-[#98a48c] mt-0.5 line-clamp-1 max-w-md">
                            {draftNotes ||
                              (draftPhotos.length > 0
                                ? `${draftPhotos.length} ${t.analyzedPhotos}`
                                : t.calculatedCaloriesDraftNotice)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                        <button
                          id="btn-discard-draft-home"
                          onClick={discardDraft}
                          className="py-2 px-3.5 rounded-full border border-[#c7d7b3] dark:border-[#3d5229] bg-white/80 dark:bg-[#192513] text-[#5c6d4d] dark:text-[#b4bea9] hover:text-red-600 dark:hover:text-red-400 hover:border-red-400/50 text-xs font-semibold transition cursor-pointer"
                        >
                          {t.discardDraft}
                        </button>
                        <button
                          id="btn-resume-draft-home"
                          onClick={() => {
                            if (calculationResult) {
                              setActiveFlow('result');
                            } else {
                              setActiveFlow('text_details');
                            }
                          }}
                          className="flex-1 sm:flex-none py-2 px-4 rounded-full bg-gradient-to-b from-[#d8f374] via-[#c7eb5d] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/85 text-xs font-extrabold transition shadow-[0_4px_14px_rgba(186,232,72,0.24)] hover:brightness-105 cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <span>{t.resumeDraft}</span>
                          <ArrowRight className={`w-3.5 h-3.5 ${isRTL ? 'rotate-180' : ''}`} />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Daily Date & Total Calorie Card with Macronutrients */}
                  <DailySummaryCard
                    formattedDateLabel={todayFormattedDate}
                    totalCalories={currentDayRecord?.totalCalories || 0}
                    labelTotalCalories={t.totalTodayCalories}
                    labelCaloriesUnit={t.calories}
                    isRTL={isRTL}
                    totalProtein={dailyTotalProtein}
                    totalCarbs={dailyTotalCarbs}
                    totalFat={dailyTotalFat}
                    labelProtein={t.protein}
                    labelCarbs={t.carbs}
                    labelFat={t.fat}
                    targetCalories={targetCalories}
                    targetProtein={targetProtein}
                    targetCarbs={targetCarbs}
                    targetFat={targetFat}
                    effectiveLanguage={effectiveLanguage}
                    onOpenGoals={() => setIsGoalsOpen(true)}
                  />

                  {/* Daily Meals Breakdown Cards */}
                  <CategoryCardsList
                    currentDayRecord={currentDayRecord}
                    onSelectCategory={(cat) => setActiveDetailCategory(cat)}
                    onViewAll={() => setActiveTab('history')}
                    titleTodayMeals={t.todayMeals}
                    subtitleClickToView={t.clickMealToView}
                    labelNoData={t.noDataRegistered}
                    labelCaloriesUnit={t.calories}
                    labels={{
                      breakfast: t.breakfast,
                      lunch: t.lunch,
                      dinner: t.dinner,
                      snack: t.snack,
                    }}
                    effectiveLanguage={effectiveLanguage}
                    isRTL={isRTL}
                  />
                </div>
              </main>
            </>
          )}

          {/* TAB 2: وجباتي (Full-Screen Saved Meals) */}
          {activeTab === 'meals' && (
            <SavedMealsView
              onBack={() => setActiveTab('home')}
              onLogMealToToday={handleLogSavedMealDirectly}
              onMeasureMeal={handleMeasureSavedMeal}
              effectiveLanguage={effectiveLanguage}
              isRTL={isRTL}
            />
          )}

          {/* TAB 3: إحصائياتي (Full-Screen Weekly & Monthly Charts) */}
          {activeTab === 'stats' && (
            <WeeklyChartView
              onBack={() => setActiveTab('home')}
              historyRecords={historyRecords}
              todayRecord={currentDayRecord}
              effectiveLanguage={effectiveLanguage}
              isRTL={isRTL}
            />
          )}

          {/* TAB 4: شعلاتي (Interactive Streaks Section) */}
          {activeTab === 'streaks' && (
            <ShualatiView
              effectiveLanguage={effectiveLanguage}
              isRTL={isRTL}
              todayRecord={currentDayRecord}
              historyRecords={historyRecords}
              userGoals={userGoals}
            />
          )}

          {/* TAB 5: سجلي (Full-Screen History View) */}
          {activeTab === 'history' && (
            <HistoryView
              onBack={() => setActiveTab('home')}
              onHistoryUpdated={() => refreshData(true)}
              initialHistory={historyRecords}
              effectiveLanguage={effectiveLanguage}
              isRTL={isRTL}
            />
          )}

          {/* Persistent 5-Tab Bottom Navigation Bar: Stays visible across all main sections */}
          <BottomNavBar
            activeTab={activeTab}
            onTabChange={(tab) => setActiveTab(tab)}
            onAddFood={() => handleStartNewFlow()}
            onOpenSettings={() => setIsSettingsOpen(true)}
            onOpenWeeklyChart={() => setActiveTab('stats')}
            onOpenSavedMeals={() => setActiveTab('meals')}
            onOpenStreaks={() => setActiveTab('streaks')}
            onOpenHistory={() => setActiveTab('history')}
            effectiveLanguage={effectiveLanguage}
            isRTL={isRTL}
            labelAddFood={
              effectiveLanguage === 'ar'
                ? 'احسب'
                : effectiveLanguage === 'fa'
                ? 'محاسبه'
                : effectiveLanguage === 'ku'
                ? 'هەژمار'
                : effectiveLanguage === 'tk'
                ? 'حاساپلا'
                : 'Calculate'
            }
          />
        </div>
      )}

      {/* Camera Capture Modal */}
      {activeFlow === 'camera' && (
        <CameraCaptureModal
          initialPhotos={draftPhotos}
          onComplete={(photos) => {
            setDraftPhotos(photos);
            setActiveFlow('text_details');
          }}
          onCancel={() => {
            setActiveFlow('text_details');
          }}
          effectiveLanguage={effectiveLanguage}
          isRTL={isRTL}
        />
      )}

      {/* Barcode Scanner Modal */}
      {activeFlow === 'barcode_scanner' && (
        <BarcodeScannerModal
          onConfirmProduct={({ result, notesLabel }) => {
            setDraftNotes(notesLabel);
            setDraftPhotos([]);
            setCalculationError(null);
            setCalculationResult(result);
            setActiveFlow('result');
          }}
          onFallbackToNutritionPhoto={(suggestedNote) => {
            if (suggestedNote) {
              setDraftNotes(suggestedNote);
            }
            setActiveFlow('camera');
          }}
          onCancel={() => {
            setActiveFlow('text_details');
          }}
          effectiveLanguage={effectiveLanguage}
          isRTL={isRTL}
        />
      )}

      {/* Meal Category Details Modal */}
      {activeDetailCategory && currentDayRecord && (
        <MealDetailModal
          category={activeDetailCategory}
          items={currentDayRecord?.meals?.[activeDetailCategory] || []}
          onClose={() => setActiveDetailCategory(null)}
          onEditItem={handleEditExistingItem}
          onDeleteItem={handleDeleteExistingItem}
          onAddNewToCategory={(cat) => {
            setActiveDetailCategory(null);
            handleStartNewFlow(cat);
          }}
          effectiveLanguage={effectiveLanguage}
          isRTL={isRTL}
        />
      )}

      {/* Bottom Floating Error notification (Rendered strictly at bottom, never top, never duplicated) */}
      {calculationError && activeFlow !== 'text_details' && (
        <div
          id="error-banner-bottom"
          className="fixed bottom-4 left-4 right-4 max-w-xl mx-auto z-50 p-3.5 rounded-2xl bg-red-600 dark:bg-red-900 text-white text-xs sm:text-sm shadow-xl flex items-center justify-between border border-red-500/50 animate-in fade-in slide-in-from-bottom-2 duration-200"
        >
          <span className="flex-1 font-medium">{calculationError}</span>
          <button
            onClick={() => setCalculationError(null)}
            className="text-white/80 hover:text-white p-1 cursor-pointer shrink-0"
            aria-label={t.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Saved Meals Modal for picker */}
      <SavedMealsModal
        isOpen={isSavedMealsPickerOpen}
        onClose={() => setIsSavedMealsPickerOpen(false)}
        mode="picker"
        onSelectMeal={(meal) => {
          setDraftNotes(meal.notes || meal.name);
          setDraftPhotos(meal.image ? [meal.image] : []);
          setCalculationResult({
            estimatedCalories: meal.calories,
            summary: meal.summary || (meal.notes ? `${meal.name}: ${meal.notes}` : meal.name),
            dishes:
              meal.dishes && meal.dishes.length > 0
                ? meal.dishes
                : [{ name: meal.name, portion: defaultServingLabel, calories: meal.calories }],
            nutrients: meal.nutrients || { protein: 0, carbs: 0, fat: 0 },
            isFood: true,
          });
          setActiveFlow('result');
        }}
        effectiveLanguage={effectiveLanguage}
        isRTL={isRTL}
      />

      {/* Offline Connectivity Status */}
      <OfflineIndicator effectiveLanguage={effectiveLanguage} isRTL={isRTL} />
    </div>
  );
}
