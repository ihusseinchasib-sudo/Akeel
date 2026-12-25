import React from 'react';
import { Home, BarChart2, Bookmark, Calendar, Plus } from 'lucide-react';
import type { EffectiveLanguage } from '../services/settings';
import { FlameIcon } from './placeholders/FlameIcon';

export type NavTabId = 'home' | 'stats' | 'meals' | 'streaks' | 'history';

interface BottomNavBarProps {
  activeTab?: NavTabId;
  onTabChange?: (tab: NavTabId) => void;
  onAddFood: () => void;
  onOpenSettings?: () => void;
  onOpenWeeklyChart: () => void;
  onOpenSavedMeals: () => void;
  onOpenStreaks?: () => void;
  onOpenHistory: () => void;
  effectiveLanguage?: EffectiveLanguage;
  isRTL: boolean;
  labelAddFood?: string;
}

const NAV_LABELS: Record<
  EffectiveLanguage,
  { meals: string; stats: string; home: string; streaks: string; history: string }
> = {
  ar: { meals: 'وجباتي', stats: 'إحصائياتي', home: 'الرئيسية', streaks: 'شعلاتي', history: 'سجلي' },
  en: { meals: 'Saved Meals', stats: 'Stats', home: 'Home', streaks: 'Streaks', history: 'History' },
  fa: { meals: 'غذاهای من', stats: 'آمار من', home: 'خانه', streaks: 'شعله‌ها', history: 'تاریخچه' },
  ku: { meals: 'ژەمەکانم', stats: 'ئامارەکانم', home: 'سەرەکی', streaks: 'گڕەکانم', history: 'تۆمارەکانم' },
  tk: { meals: 'ناهارلاریم', stats: 'ایستاتیستیکا', home: 'باش صاحیپا', streaks: 'آلاولاریم', history: 'تاریح' },
};

export const BottomNavBar: React.FC<BottomNavBarProps> = ({
  activeTab = 'home',
  onTabChange,
  onAddFood,
  onOpenWeeklyChart,
  onOpenSavedMeals,
  onOpenStreaks,
  onOpenHistory,
  effectiveLanguage = 'ar',
  labelAddFood = 'إضافة طعام',
}) => {
  const labels = NAV_LABELS[effectiveLanguage] || NAV_LABELS.ar;

  const handleTabClick = (tab: NavTabId) => {
    if (onTabChange) {
      onTabChange(tab);
    } else {
      if (tab === 'meals') onOpenSavedMeals();
      else if (tab === 'stats') onOpenWeeklyChart();
      else if (tab === 'streaks') onOpenStreaks?.();
      else if (tab === 'history') onOpenHistory();
    }
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 pointer-events-none">
      {/* Floating "+ إضافة طعام / حساب السعرات" Button - ONLY on Home tab */}
      {activeTab === 'home' && (
        <div className="max-w-xl mx-auto px-4 pb-2.5 flex items-center justify-center relative pointer-events-auto animate-in fade-in duration-150">
          <button
            id="btn-floating-add-food"
            type="button"
            onClick={onAddFood}
            className="py-3 px-7 rounded-full bg-[#b5f24d] hover:bg-[#a6e63e] active:scale-95 text-[#131f0d] font-black text-sm sm:text-base flex items-center justify-center gap-1.5 shadow-xl shadow-lime-900/15 dark:shadow-black/75 border border-lime-300 dark:border-lime-400/50 transition-all cursor-pointer select-none"
          >
            <Plus className="w-5 h-5 stroke-[2.75]" />
            <span>{labelAddFood}</span>
          </button>
        </div>
      )}

      {/* 4-Tab Bottom Navigation Bar: [وجباتي (Bookmark)] [إحصائياتي (Chart)] [الرئيسية (Home)] [سجلي (History)] */}
      <nav
        id="app-bottom-nav"
        className="safe-area-bottom bg-white/95 dark:bg-[#0d130c]/95 backdrop-blur-md border-t border-stone-200/90 dark:border-[#192217] pointer-events-auto transition-colors"
      >
        <div className="max-w-xl mx-auto px-4 py-2 flex items-center justify-around" dir="ltr">
          {/* Tab 1 (Leftmost): وجباتي (Bookmark save icon) */}
          <button
            id="nav-tab-meals"
            type="button"
            onClick={() => handleTabClick('meals')}
            className={`flex-1 py-1 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer group relative ${
              activeTab === 'meals'
                ? 'text-lime-600 dark:text-[#a3e635]'
                : 'text-stone-500 hover:text-stone-900 dark:text-[#849a81] dark:hover:text-white'
            }`}
          >
            {activeTab === 'meals' && (
              <div className="w-7 h-0.5 rounded-full bg-lime-500 dark:bg-[#a3e635] absolute -top-2" />
            )}
            <Bookmark className={`w-5 h-5 transition-transform ${activeTab === 'meals' ? 'fill-current scale-105' : 'group-hover:scale-110'}`} />
            <span className={`text-[11px] ${activeTab === 'meals' ? 'font-black' : 'font-bold'}`}>
              {labels.meals}
            </span>
          </button>

          {/* Tab 2: إحصائياتي (Chart icon) */}
          <button
            id="nav-tab-stats"
            type="button"
            onClick={() => handleTabClick('stats')}
            className={`flex-1 py-1 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer group relative ${
              activeTab === 'stats'
                ? 'text-lime-600 dark:text-[#a3e635]'
                : 'text-stone-500 hover:text-stone-900 dark:text-[#849a81] dark:hover:text-white'
            }`}
          >
            {activeTab === 'stats' && (
              <div className="w-7 h-0.5 rounded-full bg-lime-500 dark:bg-[#a3e635] absolute -top-2" />
            )}
            <BarChart2 className={`w-5 h-5 transition-transform ${activeTab === 'stats' ? 'scale-105' : 'group-hover:scale-110'}`} />
            <span className={`text-[11px] ${activeTab === 'stats' ? 'font-black' : 'font-bold'}`}>
              {labels.stats}
            </span>
          </button>

          {/* Tab 3: الرئيسية (Home) */}
          <button
            id="nav-tab-home"
            type="button"
            onClick={() => handleTabClick('home')}
            className={`flex-1 py-1 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer group relative ${
              activeTab === 'home'
                ? 'text-lime-600 dark:text-[#a3e635]'
                : 'text-stone-500 hover:text-stone-900 dark:text-[#849a81] dark:hover:text-white'
            }`}
          >
            {activeTab === 'home' && (
              <div className="w-7 h-0.5 rounded-full bg-lime-500 dark:bg-[#a3e635] absolute -top-2" />
            )}
            <Home className={`w-5 h-5 transition-transform ${activeTab === 'home' ? 'scale-105' : 'group-hover:scale-110'}`} />
            <span className={`text-[11px] ${activeTab === 'home' ? 'font-black' : 'font-bold'}`}>
              {labels.home}
            </span>
          </button>

          {/* Tab 4: شعلاتي (Streaks - right of الرئيسية, left of سجلي) */}
          <button
            id="nav-tab-streaks"
            type="button"
            onClick={() => handleTabClick('streaks')}
            className={`flex-1 py-1 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer group relative ${
              activeTab === 'streaks'
                ? 'text-lime-600 dark:text-[#a3e635]'
                : 'text-stone-500 hover:text-stone-900 dark:text-[#849a81] dark:hover:text-white'
            }`}
          >
            {activeTab === 'streaks' && (
              <div className="w-7 h-0.5 rounded-full bg-lime-500 dark:bg-[#a3e635] absolute -top-2" />
            )}
            <FlameIcon
              variant="monochrome"
              className={`w-[22px] h-[22px] transition-transform ${activeTab === 'streaks' ? 'scale-105' : 'group-hover:scale-110'}`}
            />
            <span className={`text-[11px] ${activeTab === 'streaks' ? 'font-black' : 'font-bold'}`}>
              {labels.streaks}
            </span>
          </button>

          {/* Tab 5 (Rightmost): سجلي (Calendar icon matching top header) */}
          <button
            id="nav-tab-history"
            type="button"
            onClick={() => handleTabClick('history')}
            className={`flex-1 py-1 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer group relative ${
              activeTab === 'history'
                ? 'text-lime-600 dark:text-[#a3e635]'
                : 'text-stone-500 hover:text-stone-900 dark:text-[#849a81] dark:hover:text-white'
            }`}
          >
            {activeTab === 'history' && (
              <div className="w-7 h-0.5 rounded-full bg-lime-500 dark:bg-[#a3e635] absolute -top-2" />
            )}
            <Calendar className={`w-5 h-5 transition-transform ${activeTab === 'history' ? 'scale-105' : 'group-hover:scale-110'}`} />
            <span className={`text-[11px] ${activeTab === 'history' ? 'font-black' : 'font-bold'}`}>
              {labels.history}
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
};
