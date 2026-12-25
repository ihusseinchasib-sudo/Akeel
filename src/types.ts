export type MealCategory = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface FoodDish {
  name: string;
  portion: string;
  calories: number;
  referenceComparison?: string;
}

export interface RelativeScaleAnalysis {
  referenceObjectsDetected?: string[];
  sizeComparisonExplanation?: string;
  comparisonBasis?: string;
  depthPerspectiveCheck?: string;
}

export interface MacroNutrients {
  protein: number;
  carbs: number;
  fat: number;
}

export interface MealItem {
  id: string;
  category: MealCategory;
  calories: number;
  notes?: string;
  images: string[];
  summary?: string;
  dishes?: FoodDish[];
  nutrients?: MacroNutrients;
  relativeScaleAnalysis?: RelativeScaleAnalysis;
  timestamp: number;
  dateStr: string; // YYYY-MM-DD
}

export interface DailyMealsState {
  breakfast: MealItem[];
  lunch: MealItem[];
  dinner: MealItem[];
  snack: MealItem[];
}

export interface DayRecord {
  dateStr: string; // YYYY-MM-DD
  dayName: string; // e.g. الأحد
  formattedDateLabel: string; // e.g. الأحد 2025/8/1
  totalCalories: number;
  meals: DailyMealsState;
  updatedAt: number;
}

export interface CalorieCalculationResult {
  estimatedCalories: number;
  summary: string;
  dishes: FoodDish[];
  nutrients: MacroNutrients;
  isFood?: boolean;
  relativeScaleAnalysis?: RelativeScaleAnalysis;
}

export const MEAL_CATEGORY_LABELS: Record<MealCategory, string> = {
  breakfast: 'الريوق',
  lunch: 'الغداء',
  dinner: 'العشاء',
  snack: 'وجبات خفيفة',
};
