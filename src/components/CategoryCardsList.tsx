import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { MealCategory, DayRecord } from '../types';
import type { EffectiveLanguage } from '../services/settings';
import {
  OATMEAL_BOWL_DATA_URI,
  CHICKEN_RICE_DATA_URI,
  MIXED_NUTS_DATA_URI,
  DINNER_DISH_DATA_URI,
} from '../assets/dishDataUris';

interface CategoryCardsListProps {
  currentDayRecord: DayRecord;
  onSelectCategory: (category: MealCategory) => void;
  onViewAll?: () => void;
  titleTodayMeals: string;
  subtitleClickToView: string;
  labelNoData: string;
  labelCaloriesUnit: string;
  labels: {
    breakfast: string;
    lunch: string;
    dinner: string;
    snack: string;
  };
  effectiveLanguage?: EffectiveLanguage;
  isRTL: boolean;
}

export const CategoryCardsList: React.FC<CategoryCardsListProps> = ({
  currentDayRecord,
  onSelectCategory,
  onViewAll,
  titleTodayMeals,
  subtitleClickToView,
  labelNoData,
  labelCaloriesUnit,
  labels,
  effectiveLanguage = 'ar',
  isRTL,
}) => {
  const breakfastMeals = currentDayRecord?.meals?.breakfast || [];
  const lunchMeals = currentDayRecord?.meals?.lunch || [];
  const dinnerMeals = currentDayRecord?.meals?.dinner || [];
  const snackMeals = currentDayRecord?.meals?.snack || [];

  const breakfastCalories = Math.round(breakfastMeals.reduce((s, i) => s + (i.calories || 0), 0));
  const lunchCalories = Math.round(lunchMeals.reduce((s, i) => s + (i.calories || 0), 0));
  const dinnerCalories = Math.round(dinnerMeals.reduce((s, i) => s + (i.calories || 0), 0));
  const snackCalories = Math.round(snackMeals.reduce((s, i) => s + (i.calories || 0), 0));

  const getSubtext = (meals: typeof breakfastMeals) => {
    if (meals.length > 0) {
      const first = meals[0];
      if (first.notes?.trim()) return first.notes.trim();
      if (first.dishes && first.dishes.length > 0) return first.dishes.map((d) => d.name).join(isRTL ? '، ' : ', ');
      if (first.summary) return first.summary;
      return subtitleClickToView;
    }
    return labelNoData;
  };

  const categories = [
    {
      category: 'breakfast' as MealCategory,
      title: labels.breakfast,
      calories: breakfastCalories,
      defaultImg: OATMEAL_BOWL_DATA_URI,
      meals: breakfastMeals,
    },
    {
      category: 'lunch' as MealCategory,
      title: labels.lunch,
      calories: lunchCalories,
      defaultImg: CHICKEN_RICE_DATA_URI,
      meals: lunchMeals,
    },
    {
      category: 'dinner' as MealCategory,
      title: labels.dinner,
      calories: dinnerCalories,
      defaultImg: DINNER_DISH_DATA_URI,
      meals: dinnerMeals,
    },
    {
      category: 'snack' as MealCategory,
      title: labels.snack,
      calories: snackCalories,
      defaultImg: MIXED_NUTS_DATA_URI,
      meals: snackMeals,
    },
  ];

  return (
    <div className="space-y-3 pb-24">
      {/* Section Header: Title on Right (in RTL), View All on Left */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className="text-base sm:text-lg">🍽️</span>
          <h2 className="text-sm sm:text-base font-bold text-stone-900 dark:text-white">
            {titleTodayMeals}
          </h2>
        </div>

        {onViewAll && (
          <button
            onClick={onViewAll}
            className="text-xs font-bold text-stone-500 hover:text-stone-900 dark:text-[#9fb39c] dark:hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
          >
            <span>
              {effectiveLanguage === 'ar'
                ? 'عرض الكل'
                : effectiveLanguage === 'fa'
                ? 'مشاهده همه'
                : effectiveLanguage === 'ku'
                ? 'بینینی هەمووی'
                : effectiveLanguage === 'tk'
                ? 'هەممەسینی گۆر'
                : 'View all'}
            </span>
            {isRTL ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>

      {/* Meal Cards List matching the screenshot */}
      <div className="space-y-3">
        {categories.map((cat) => {
          const hasLogged = cat.meals.length > 0;
          const displayDescription = getSubtext(cat.meals);
          const displayCalories = hasLogged ? cat.calories : 0;

          return (
            <div
              key={cat.category}
              id={`meal-row-${cat.category}`}
              onClick={() => onSelectCategory(cat.category)}
              className="p-3.5 sm:p-4 rounded-[28px] sm:rounded-[32px] bg-white dark:bg-gradient-to-l dark:from-[#24261e] dark:via-[#1f211a] dark:to-[#181a13] border border-stone-200/90 dark:border-[#383d2e]/85 shadow-xs dark:shadow-[inset_0_1px_1px_0_rgba(255,255,255,0.08),0_6px_20px_rgba(0,0,0,0.45)] hover:border-lime-500/60 dark:hover:border-[#4d533f] active:scale-[0.99] transition-all flex items-center justify-between gap-3 sm:gap-4 cursor-pointer group"
              dir={isRTL ? 'rtl' : 'ltr'}
            >
              {/* Right Side in RTL: Deep Cutout Dish Floating with Depth and Zero Background Box */}
              <div className="shrink-0 relative flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20">
                <img
                  src={cat.defaultImg}
                  loading="eager"
                  decoding="sync"
                  onError={(e) => {
                    const fallbackMap: Record<string, string> = {
                      breakfast: '/assets/images/original-oatmeal-bowl.png',
                      lunch: '/assets/images/original-chicken-rice.png',
                      snack: '/assets/images/original-mixed-nuts.png',
                      dinner: '/assets/images/original-dinner-salad.png',
                    };
                    const fallback = fallbackMap[cat.category];
                    if (fallback && !e.currentTarget.src.endsWith(fallback)) {
                      e.currentTarget.src = fallback;
                    }
                  }}
                  alt={cat.title}
                  className="w-full h-full object-contain filter drop-shadow-[0_6px_12px_rgba(0,0,0,0.55)] group-hover:scale-105 transition-transform duration-300"
                />
              </div>

              {/* Middle: Title, and Dish Subtitle */}
              <div className="flex-1 min-w-0 text-start pe-1 sm:pe-2">
                <span className="font-extrabold text-base sm:text-lg text-stone-900 dark:text-white truncate block mb-1">
                  {cat.title}
                </span>
                <p className="text-xs sm:text-sm text-stone-500 dark:text-[#9ea996] font-medium truncate leading-relaxed">
                  {displayDescription}
                </p>
              </div>

              {/* Left Side in RTL: Vertical Divider, Calories, and Chevron */}
              <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
                <div className="w-[1px] h-8 bg-stone-200 dark:bg-[#353a2b]" />

                <div className="text-center min-w-[50px] sm:min-w-[62px]">
                  <span className="block text-lg sm:text-xl font-black font-sans text-stone-900 dark:text-white leading-tight">
                    {hasLogged ? displayCalories.toLocaleString('en-US') : '-'}
                  </span>
                  <span className="block text-[11px] font-semibold text-stone-500 dark:text-[#8e9885] mt-0.5">
                    {labelCaloriesUnit}
                  </span>
                </div>

                {isRTL ? (
                  <ChevronLeft className="w-4 h-4 text-stone-400 group-hover:text-stone-800 dark:text-[#768e73] dark:group-hover:text-white transition-colors" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-stone-800 dark:text-[#768e73] dark:group-hover:text-white transition-colors" />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
