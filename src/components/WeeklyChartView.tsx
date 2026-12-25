import React, { useMemo, useState, useRef, useEffect } from 'react';
import { BarChart2, TrendingUp, Download, Check, Loader2, Calendar, Flame, Layers } from 'lucide-react';
import { toPng } from 'html-to-image';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  LabelList,
  Rectangle,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import type { DayRecord } from '../types';
import { AppLogo } from './AppLogo';
import { TRANSLATIONS, type EffectiveLanguage } from '../services/settings';
import { parseDateStr, getTodayDateString } from '../services/db';
import { STATS_SALAD_BOWL_DATA_URI } from '../assets/dishDataUris';

interface WeeklyChartViewProps {
  onBack: () => void;
  historyRecords: DayRecord[];
  todayRecord: DayRecord | null;
  effectiveLanguage?: EffectiveLanguage;
  isRTL?: boolean;
}

export type ChartMetric = 'calories' | 'protein' | 'carbs' | 'fat';
export type ChartPeriod = 'weekly' | 'monthly';
export type ChartVisualType = 'line' | 'column';

// Realistic, nutritionally balanced sample data for Weekly view (7 days)
// Distinct daily variations reflecting genuine human eating patterns
const SAMPLE_WEEKLY_DATA = {
  calories: [2150, 2380, 2020, 2450, 2210, 2520, 2290],
  protein: [136, 152, 128, 156, 141, 161, 146],
  carbs: [260, 290, 245, 300, 270, 308, 278],
  fat: [72, 81, 68, 83, 75, 85, 77],
};

// Realistic, nutritionally balanced sample daily data for 30-day Monthly view (30 daily data points)
// Day-by-day natural human variation with NO flat repetitions across all days and weeks
const SAMPLE_MONTHLY_DAILY_DATA = {
  calories: [
    // Week 1 (Days 1-7: Day 1: 2150, Day 2: 2313, etc.)
    2150, 2313, 1980, 2420, 2200, 2540, 2180,
    // Week 2 (Days 8-14: Day 8: 2020, Day 9: 2280, etc.)
    2020, 2280, 2450, 2110, 2390, 2560, 2230,
    // Week 3 (Days 15-21)
    1990, 2340, 2220, 2470, 2140, 2510, 2300,
    // Week 4 (Days 22-30: 9 days)
    2180, 2370, 2050, 2440, 2260, 2580, 2190, 2320, 2250,
  ],
  protein: [
    // Week 1 (Days 1-7)
    135, 148, 126, 155, 140, 162, 138,
    // Week 2 (Days 8-14)
    128, 144, 158, 134, 152, 164, 142,
    // Week 3 (Days 15-21)
    127, 149, 141, 157, 136, 160, 146,
    // Week 4 (Days 22-30)
    139, 151, 130, 156, 144, 165, 139, 148, 143,
  ],
  carbs: [
    // Week 1 (Days 1-7)
    260, 282, 240, 295, 268, 310, 265,
    // Week 2 (Days 8-14)
    245, 275, 298, 255, 290, 312, 270,
    // Week 3 (Days 15-21)
    240, 285, 270, 300, 260, 305, 280,
    // Week 4 (Days 22-30)
    265, 288, 248, 296, 275, 315, 266, 282, 272,
  ],
  fat: [
    // Week 1 (Days 1-7)
    72, 79, 66, 82, 74, 86, 74,
    // Week 2 (Days 8-14)
    68, 77, 83, 71, 81, 87, 76,
    // Week 3 (Days 15-21)
    67, 79, 75, 84, 73, 85, 78,
    // Week 4 (Days 22-30)
    74, 80, 70, 83, 77, 88, 74, 79, 76,
  ],
};

interface ChartDataItem {
  dayLabel: string;
  dayName: string;
  dayOrdinal: string;
  value: number;
  weekTotal?: number;
  weekCaloriesTotal?: number;
  showWeekLabel?: boolean;
  formattedValue: string;
  formattedWeekTotal?: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  isToday?: boolean;
}

/**
 * Computes 6 clean Y-axis ticks keeping 0 at the bottom.
 * When maxVal exceeds defaultMax (e.g. > 5,000 kcal), the lowest positive step (e.g. 1,000)
 * drops off and the ticks shift upward (e.g. [0, 2000, 3000, 4000, 5000, 6000],
 * then [0, 3000, 4000, 5000, 6000, 7000], etc.).
 */
function computeShiftedYTicks(
  maxVal: number,
  defaultMax: number,
  step: number
): { ticks: number[]; domainMax: number } {
  const intervals = 5; // 6 ticks total: 0 + 5 steps
  if (maxVal <= defaultMax) {
    const ticks: number[] = [];
    for (let i = 0; i <= intervals; i++) {
      ticks.push(i * step);
    }
    return { ticks, domainMax: defaultMax };
  }

  const stepsAbove = Math.ceil((maxVal - defaultMax) / step);
  const domainMax = defaultMax + stepsAbove * step;

  if (stepsAbove < intervals) {
    const ticks = [0];
    for (let i = stepsAbove + 1; i <= intervals + stepsAbove; i++) {
      ticks.push(i * step);
    }
    return { ticks, domainMax };
  }

  // Fallback for extreme values (> defaultMax + 4 * step): keep 5 evenly spaced intervals
  const scaledStep = Math.ceil(maxVal / intervals / step) * step;
  const scaledDomainMax = scaledStep * intervals;
  const ticks: number[] = [];
  for (let i = 0; i <= intervals; i++) {
    ticks.push(i * scaledStep);
  }
  return { ticks, domainMax: scaledDomainMax };
}

export function WeeklyChartView({
  onBack,
  historyRecords,
  todayRecord: _todayRecord,
  effectiveLanguage = 'ar',
  isRTL = true,
}: WeeklyChartViewProps) {
  const [period, setPeriod] = useState<ChartPeriod>('weekly');
  const [chartType, setChartType] = useState<ChartVisualType>('line');
  const [selectedMetric, setSelectedMetric] = useState<ChartMetric>('calories');
  const [isCombinedMode, setIsCombinedMode] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const urlCleanupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const downloadSuccessTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (urlCleanupTimerRef.current) clearTimeout(urlCleanupTimerRef.current);
      if (downloadSuccessTimerRef.current) clearTimeout(downloadSuccessTimerRef.current);
    };
  }, []);

  const [isDarkTheme, setIsDarkTheme] = useState(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark');
    }
    return false;
  });

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const checkDark = () => {
      setIsDarkTheme(document.documentElement.classList.contains('dark'));
    };
    checkDark();
    const observer = new MutationObserver(checkDark);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const container = chartContainerRef.current;
    if (!container) return;

    const stripFocusAttrs = () => {
      const focusables = container.querySelectorAll('.recharts-wrapper, .recharts-surface, svg, g, path, rect');
      focusables.forEach((el) => {
        if (el.hasAttribute('tabindex')) {
          el.removeAttribute('tabindex');
        }
      });
    };

    stripFocusAttrs();
    const observer = new MutationObserver(stripFocusAttrs);
    observer.observe(container, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['tabindex'],
    });
    return () => observer.disconnect();
  }, [isCombinedMode, period, selectedMetric, chartType]);

  const t = TRANSLATIONS[effectiveLanguage] || TRANSLATIONS.ar;
  const dayOrdinals = t.dayOrdinals || TRANSLATIONS.ar.dayOrdinals;
  const daysOfWeek = t.daysOfWeek || TRANSLATIONS.ar.daysOfWeek;
  const weekOrdinals = (t as any).weekOrdinals || [
    'الأسبوع الأول',
    'الأسبوع الثاني',
    'الأسبوع الثالث',
    'الأسبوع الرابع',
  ];

  // Helper to extract macros from a DayRecord
  const extractMacros = (rec: DayRecord) => {
    let p = 0;
    let c = 0;
    let f = 0;
    if (rec.meals) {
      const allMeals = [
        ...(rec.meals.breakfast || []),
        ...(rec.meals.lunch || []),
        ...(rec.meals.dinner || []),
        ...(rec.meals.snack || []),
      ];
      for (const m of allMeals) {
        if (m.nutrients) {
          p += Number(m.nutrients.protein) || 0;
          c += Number(m.nutrients.carbs) || 0;
          f += Number(m.nutrients.fat) || 0;
        }
      }
    }
    return {
      protein: Math.round(p),
      carbs: Math.round(c),
      fat: Math.round(f),
      calories: Math.round(rec.totalCalories || 0),
    };
  };

  // Strictly process past completed records (never include today's incomplete record)
  const { chartData, isIllustrative, maxValue, heroCaloriesDailyAvg } = useMemo(() => {
    const todayStr = getTodayDateString();
    const seen = new Set<string>();
    const pastRecords: DayRecord[] = [];

    for (const r of historyRecords) {
      // Exclude today; include all past days even if totalCalories is 0
      if (r.dateStr < todayStr && !seen.has(r.dateStr)) {
        seen.add(r.dateStr);
        pastRecords.push(r);
      }
    }

    // Sort chronologically (oldest to newest)
    pastRecords.sort((a, b) => (a.dateStr > b.dateStr ? 1 : -1));

    // Check whether the user has at least one recorded day with food/calories
    const hasAnyEnteredData = pastRecords.some((r) => {
      const hasCals = (r.totalCalories || 0) > 0;
      const hasMeals =
        r.meals &&
        ((r.meals.breakfast && r.meals.breakfast.length > 0) ||
          (r.meals.lunch && r.meals.lunch.length > 0) ||
          (r.meals.dinner && r.meals.dinner.length > 0) ||
          (r.meals.snack && r.meals.snack.length > 0));
      return hasCals || hasMeals;
    });

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = getTodayDateString(yesterday);

    let calendarSpanDays = pastRecords.length;
    if (pastRecords.length > 0) {
      const earliestDate = parseDateStr(pastRecords[0].dateStr);
      const yesterdayDate = parseDateStr(yesterdayStr);
      const diffDays =
        Math.round((yesterdayDate.getTime() - earliestDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;
      if (diffDays > calendarSpanDays) {
        calendarSpanDays = diffDays;
      }
    }

    const recMap = new Map<string, DayRecord>();
    for (const r of pastRecords) {
      recMap.set(r.dateStr, r);
    }

    if (period === 'weekly') {
      // 7-day Weekly view
      // If user has less than 7 completed past days since first active day or no logged data at all, display illustrative 7-day chart
      if (calendarSpanDays < 7 || !hasAnyEnteredData) {
        const sampleDaysIndices = [6, 0, 1, 2, 3, 4, 5];
        const data: ChartDataItem[] = SAMPLE_WEEKLY_DATA.calories.map((_, idx) => {
          const dayName = daysOfWeek[sampleDaysIndices[idx]];
          const ordinal = dayOrdinals[idx] || `${idx + 1}`;
          const cal = SAMPLE_WEEKLY_DATA.calories[idx];
          const prot = SAMPLE_WEEKLY_DATA.protein[idx];
          const carb = SAMPLE_WEEKLY_DATA.carbs[idx];
          const ft = SAMPLE_WEEKLY_DATA.fat[idx];

          let val = cal;
          if (selectedMetric === 'protein') val = prot;
          else if (selectedMetric === 'carbs') val = carb;
          else if (selectedMetric === 'fat') val = ft;

          return {
            dayLabel: `${dayName}\n(${ordinal})`,
            dayName,
            dayOrdinal: ordinal,
            value: val,
            formattedValue: val.toLocaleString('en-US'),
            calories: cal,
            protein: prot,
            carbs: carb,
            fat: ft,
          };
        });

        const calTotal = data.reduce((acc, curr) => acc + curr.calories, 0);
        const calAvg = Math.round(calTotal / data.length);
        const maxVal = Math.max(...data.map((d) => d.value));

        return {
          chartData: data,
          isIllustrative: true,
          maxValue: maxVal,
          heroCaloriesDailyAvg: calAvg,
        };
      }

      // Strictly display the last 7 calendar days ending yesterday (including any 0-calorie / unlogged days)
      const data: ChartDataItem[] = [];
      for (let i = 6; i >= 0; i--) {
        const idx = 6 - i;
        const d = new Date(yesterday);
        d.setDate(yesterday.getDate() - i);
        const dStr = getTodayDateString(d);
        const rec = recMap.get(dStr) || null;

        const ordinal = dayOrdinals[idx] || `${idx + 1}`;
        const dayName = daysOfWeek[d.getDay()];
        const { calories, protein, carbs, fat } = rec
          ? extractMacros(rec)
          : { calories: 0, protein: 0, carbs: 0, fat: 0 };

        let val = calories;
        if (selectedMetric === 'protein') val = protein;
        else if (selectedMetric === 'carbs') val = carbs;
        else if (selectedMetric === 'fat') val = fat;

        data.push({
          dayLabel: `${dayName}\n(${ordinal})`,
          dayName,
          dayOrdinal: ordinal,
          value: val,
          formattedValue: val.toLocaleString('en-US'),
          calories,
          protein,
          carbs,
          fat,
        });
      }

      const calTotal = data.reduce((acc, curr) => acc + curr.calories, 0);
      const calAvg = Math.round(calTotal / data.length);
      const maxVal = Math.max(...data.map((d) => d.value));

      return {
        chartData: data,
        isIllustrative: false,
        maxValue: maxVal,
        heroCaloriesDailyAvg: calAvg,
      };
    } else {
      // 30-day Monthly view (30 daily data points for realistic, dynamic human curve)
      // Bottom X-axis cleanly displays the 4 sequential weeks (الأسبوع الأول .. الأسبوع الرابع) with their totals
      if (calendarSpanDays < 30 || !hasAnyEnteredData) {
        const activeArr = SAMPLE_MONTHLY_DAILY_DATA[selectedMetric];
        const calArr = SAMPLE_MONTHLY_DAILY_DATA.calories;
        const protArr = SAMPLE_MONTHLY_DAILY_DATA.protein;
        const carbArr = SAMPLE_MONTHLY_DAILY_DATA.carbs;
        const fatArr = SAMPLE_MONTHLY_DAILY_DATA.fat;

        const w1Total = activeArr.slice(0, 7).reduce((a, b) => a + b, 0);
        const w2Total = activeArr.slice(7, 14).reduce((a, b) => a + b, 0);
        const w3Total = activeArr.slice(14, 21).reduce((a, b) => a + b, 0);
        const w4Total = activeArr.slice(21, 30).reduce((a, b) => a + b, 0);
        const weekTotals = [w1Total, w2Total, w3Total, w4Total];
        const weekCalTotals = [
          calArr.slice(0, 7).reduce((a, b) => a + b, 0),
          calArr.slice(7, 14).reduce((a, b) => a + b, 0),
          calArr.slice(14, 21).reduce((a, b) => a + b, 0),
          calArr.slice(21, 30).reduce((a, b) => a + b, 0),
        ];

        const sampleData: ChartDataItem[] = activeArr.map((dailyVal, idx) => {
          const showWeekLabel = idx === 3 || idx === 10 || idx === 17 || idx === 25;
          let wIdx = 0;
          if (idx === 10) wIdx = 1;
          else if (idx === 17) wIdx = 2;
          else if (idx === 25) wIdx = 3;

          const weekName = showWeekLabel ? (weekOrdinals[wIdx] || `Week ${wIdx + 1}`) : '';
          const weekTotal = showWeekLabel ? weekTotals[wIdx] : 0;
          const weekCaloriesTotal = showWeekLabel ? weekCalTotals[wIdx] : 0;

          return {
            dayLabel: `day-${idx}`,
            dayName: weekName,
            dayOrdinal: '',
            value: dailyVal, // Each day has its distinct realistic daily value with organic ups and downs!
            weekTotal,
            weekCaloriesTotal,
            showWeekLabel,
            formattedValue: dailyVal.toLocaleString('en-US'),
            formattedWeekTotal: weekTotal.toLocaleString('en-US'),
            calories: calArr[idx],
            protein: protArr[idx],
            carbs: carbArr[idx],
            fat: fatArr[idx],
          };
        });

        const calTotal = calArr.reduce((acc, curr) => acc + curr, 0);
        const maxVal = Math.max(...sampleData.map((d) => d.value));

        return {
          chartData: sampleData,
          isIllustrative: true,
          maxValue: maxVal,
          heroCaloriesDailyAvg: Math.round(calTotal / 30),
        };
      }

      // Real recorded past days:
      // Construct strictly the last 30 calendar days chronologically from oldest (29 days before yesterday)
      // to newest (yesterday), faithfully preserving 0-calorie / unlogged days as 0.
      const thirtyDays: {
        dateStr: string;
        calories: number;
        protein: number;
        carbs: number;
        fat: number;
      }[] = [];

      for (let i = 29; i >= 0; i--) {
        const d = new Date(yesterday);
        d.setDate(yesterday.getDate() - i);
        const dStr = getTodayDateString(d);
        const rec = recMap.get(dStr) || null;

        let calories = 0;
        let protein = 0;
        let carbs = 0;
        let fat = 0;
        if (rec) {
          const m = extractMacros(rec);
          calories = m.calories;
          protein = m.protein;
          carbs = m.carbs;
          fat = m.fat;
        }

        thirtyDays.push({
          dateStr: dStr,
          calories,
          protein,
          carbs,
          fat,
        });
      }

      // 4 Week buckets (Weeks 1 to 4):
      // Week 1: days 0..6 (7 days)
      // Week 2: days 7..13 (7 days)
      // Week 3: days 14..20 (7 days)
      // Week 4: days 21..29 (9 days)
      const weekBuckets = [
        thirtyDays.slice(0, 7),
        thirtyDays.slice(7, 14),
        thirtyDays.slice(14, 21),
        thirtyDays.slice(21, 30),
      ];

      const getMetricVal = (d: { calories: number; protein: number; carbs: number; fat: number }) => {
        if (selectedMetric === 'protein') return d.protein;
        if (selectedMetric === 'carbs') return d.carbs;
        if (selectedMetric === 'fat') return d.fat;
        return d.calories;
      };

      const weekTotals = weekBuckets.map((bucket) =>
        bucket.reduce((sum, d) => sum + getMetricVal(d), 0)
      );
      const weekCalTotals = weekBuckets.map((bucket) =>
        bucket.reduce((sum, d) => sum + d.calories, 0)
      );

      // Compute 30 daily data points for real data
      const realData: ChartDataItem[] = thirtyDays.map((d, idx) => {
        const val = getMetricVal(d);
        const showWeekLabel = idx === 3 || idx === 10 || idx === 17 || idx === 25;
        let wIdx = 0;
        if (idx === 10) wIdx = 1;
        else if (idx === 17) wIdx = 2;
        else if (idx === 25) wIdx = 3;

        const weekName = showWeekLabel ? (weekOrdinals[wIdx] || `Week ${wIdx + 1}`) : '';
        const weekTotal = showWeekLabel ? weekTotals[wIdx] : 0;
        const weekCaloriesTotal = showWeekLabel ? weekCalTotals[wIdx] : 0;

        return {
          dayLabel: `day-${idx}`,
          dayName: weekName,
          dayOrdinal: '',
          value: val, // real varied daily value!
          weekTotal,
          weekCaloriesTotal,
          showWeekLabel,
          formattedValue: val.toLocaleString('en-US'),
          formattedWeekTotal: weekTotal.toLocaleString('en-US'),
          calories: d.calories,
          protein: d.protein,
          carbs: d.carbs,
          fat: d.fat,
        };
      });

      const calPeriodTotal = thirtyDays.reduce((sum, d) => sum + d.calories, 0);
      const maxVal = Math.max(...realData.map((d) => d.value));

      return {
        chartData: realData,
        isIllustrative: false,
        maxValue: maxVal,
        heroCaloriesDailyAvg: Math.round(calPeriodTotal / 30),
      };
    }
  }, [historyRecords, dayOrdinals, daysOfWeek, weekOrdinals, selectedMetric, period]);

  // Metric metadata and localized curve titles
  const metricConfig = useMemo(() => {
    const isAr = effectiveLanguage === 'ar';
    const isFa = effectiveLanguage === 'fa';
    const isKu = effectiveLanguage === 'ku';
    const isTk = effectiveLanguage === 'tk';

    const isWeekly = period === 'weekly';

    const periodLabel = isWeekly
      ? isAr
        ? 'آخر 7 أيام'
        : isFa
        ? '۷ روز اخیر'
        : isKu
        ? '٧ ڕۆژی ڕابردوو'
        : isTk
        ? 'سوڭقی 7 گۆن'
        : 'Last 7 Days'
      : isAr
      ? 'آخر 30 يوماً'
      : isFa
      ? '۳۰ روز اخیر'
      : isKu
      ? '٣٠ ڕۆژی ڕابردوو'
      : isTk
      ? 'سوڭقی 30 گۆن'
      : 'Last 30 Days';

    return {
      calories: {
        id: 'calories' as ChartMetric,
        label: isAr ? 'السعرات' : isFa ? 'کالری' : isKu ? 'کالۆری' : isTk ? 'کالوری' : 'Calories',
        unit: isAr ? 'سعرة' : isFa ? 'کالری' : isKu ? 'کالۆری' : isTk ? 'کالوری' : 'kcal',
        title: isAr
          ? `استهلاك السعرات (${periodLabel})`
          : isFa
          ? `مصرف کالری (${periodLabel})`
          : isKu
          ? `بەکارهێنانی کالۆری (${periodLabel})`
          : isTk
          ? `کالوری قابول ئادیلیشی (${periodLabel})`
          : `Calorie Intake (${periodLabel})`,
        curveTitle: isWeekly
          ? isAr
            ? 'منحنى السعرات الأسبوعي'
            : isFa
            ? 'منحنی هفتگی کالری'
            : isKu
            ? 'چەماوەی هەفتانەی کالۆری'
            : isTk
            ? 'هەپدەلیک کالوری ئاگریسی'
            : 'Weekly Calorie Curve'
          : isAr
          ? 'منحنى السعرات الشهري'
          : isFa
          ? 'منحنی ماهانه کالری'
          : isKu
          ? 'چەماوەی مانگانەی کالۆری'
          : isTk
          ? 'آیلیق کالوری ئاگریسی'
          : 'Monthly Calorie Curve',
        columnTitle: isWeekly
          ? isAr
            ? 'أعمدة السعرات الأسبوعية'
            : isFa
            ? 'ستون‌های هفتگی کالری'
            : isKu
            ? 'ستوونە هەفتانەکانی کالۆری'
            : isTk
            ? 'هەپدەلیک کالوری سۆتۆنلەری'
            : 'Weekly Calorie Columns'
          : isAr
          ? 'أعمدة السعرات الشهرية'
          : isFa
          ? 'ستون‌های ماهانه کالری'
          : isKu
          ? 'ستوونە مانگانەکانی کالۆری'
          : isTk
          ? 'آیلیق کالوری سۆتۆنلەری'
          : 'Monthly Calorie Columns',
        strokeColor: isDarkTheme ? '#98dc44' : '#65a30d', // Botanical Lime
        defaultMax: 5000,
        stepDivisor: 1000,
        ticks: [0, 1000, 2000, 3000, 4000, 5000],
        monthlyColDefaultMax: 25000,
        monthlyColStepBase: 1000,
        monthlyColTicks: [0, 5000, 10000, 15000, 20000, 25000],
      },
      protein: {
        id: 'protein' as ChartMetric,
        label: isAr ? 'بروتينات' : isFa ? 'پروتئین' : isKu ? 'پڕۆتین' : isTk ? 'پروتئین' : 'Protein',
        unit: isAr ? 'جم' : isFa ? 'گرم' : isKu || isTk ? 'گم' : 'g',
        title: isAr
          ? `استهلاك البروتين (${periodLabel})`
          : isFa
          ? `مصرف پروتئین (${periodLabel})`
          : isKu
          ? `بەکارهێنانی پڕۆتین (${periodLabel})`
          : isTk
          ? `پروتئین قابول ئادیلیشی (${periodLabel})`
          : `Protein Intake (${periodLabel})`,
        curveTitle: isWeekly
          ? isAr
            ? 'منحنى البروتين الأسبوعي'
            : isFa
            ? 'منحنی هفتگی پروتئین'
            : isKu
            ? 'چەماوەی هەفتانەی پڕۆتین'
            : isTk
            ? 'هەپدەلیک پروتئین ئاگریسی'
            : 'Weekly Protein Curve'
          : isAr
          ? 'منحنى البروتين الشهري'
          : isFa
          ? 'منحنی ماهانه پروتئین'
          : isKu
          ? 'چەماوەی مانگانەی پڕۆتین'
          : isTk
          ? 'آیلیق پروتئین ئاگریسی'
          : 'Monthly Protein Curve',
        columnTitle: isWeekly
          ? isAr
            ? 'أعمدة البروتين الأسبوعية'
            : isFa
            ? 'ستون‌های هفتگی پروتئین'
            : isKu
            ? 'ستوونە هەفتانەکانی پڕۆتین'
            : isTk
            ? 'هەپدەلیک پروتئین سۆتۆنلەری'
            : 'Weekly Protein Columns'
          : isAr
          ? 'أعمدة البروتين الشهرية'
          : isFa
          ? 'ستون‌های ماهانه پروتئین'
          : isKu
          ? 'ستوونە مانگانەکانی پڕۆتین'
          : isTk
          ? 'آیلیق پروتئین سۆتۆنلەری'
          : 'Monthly Protein Columns',
        strokeColor: '#3b82f6', // Blue
        defaultMax: 250,
        stepDivisor: 50,
        ticks: [0, 50, 100, 150, 200, 250],
        monthlyColDefaultMax: 1500,
        monthlyColStepBase: 100,
        monthlyColTicks: [0, 300, 600, 900, 1200, 1500],
      },
      carbs: {
        id: 'carbs' as ChartMetric,
        label: isAr ? 'الكارب' : isFa ? 'کربوهیدرات' : isKu ? 'کاربۆهیدرات' : isTk ? 'کارب' : 'Carbs',
        unit: isAr ? 'جم' : isFa ? 'گرم' : isKu || isTk ? 'گم' : 'g',
        title: isAr
          ? `استهلاك الكارب (${periodLabel})`
          : isFa
          ? `مصرف کربوهیدرات (${periodLabel})`
          : isKu
          ? `بەکارهێنانی کاربۆهیدرات (${periodLabel})`
          : isTk
          ? `کارب قابول ئادیلیشی (${periodLabel})`
          : `Carbs Intake (${periodLabel})`,
        curveTitle: isWeekly
          ? isAr
            ? 'منحنى الكارب الأسبوعي'
            : isFa
            ? 'منحنی هفتگی کربوهیدرات'
            : isKu
            ? 'چەماوەی هەفتانەی کاربۆهیدرات'
            : isTk
            ? 'هەپدەلیک کارب ئاگریسی'
            : 'Weekly Carbs Curve'
          : isAr
          ? 'منحنى الكارب الشهري'
          : isFa
          ? 'منحنی ماهانه کربوهیدرات'
          : isKu
          ? 'چەماوەی مانگانەی کاربۆهیدرات'
          : isTk
          ? 'آیلیق کارب ئاگریسی'
          : 'Monthly Carbs Curve',
        columnTitle: isWeekly
          ? isAr
            ? 'أعمدة الكارب الأسبوعية'
            : isFa
            ? 'ستون‌های هفتگی کربوهیدرات'
            : isKu
            ? 'ستوونە هەفتانەکانی کاربۆهیدرات'
            : isTk
            ? 'هەپدەلیک کارب سۆتۆنلەری'
            : 'Weekly Carbs Columns'
          : isAr
          ? 'أعمدة الكارب الشهرية'
          : isFa
          ? 'ستون‌های ماهانه کربوهیدرات'
          : isKu
          ? 'ستوونە مانگانەکانی کاربۆهیدرات'
          : isTk
          ? 'آیلیق کارب سۆتۆنلەری'
          : 'Monthly Carbs Columns',
        strokeColor: '#c27803', // Calming warm ochre (replaces fluorescent yellow)
        defaultMax: 500,
        stepDivisor: 100,
        ticks: [0, 100, 200, 300, 400, 500],
        monthlyColDefaultMax: 3000,
        monthlyColStepBase: 100,
        monthlyColTicks: [0, 600, 1200, 1800, 2400, 3000],
      },
      fat: {
        id: 'fat' as ChartMetric,
        label: isAr ? 'دهون' : isFa ? 'چربی' : isKu ? 'چەوری' : isTk ? 'یاغ' : 'Fat',
        unit: isAr ? 'جم' : isFa ? 'گرم' : isKu || isTk ? 'گم' : 'g',
        title: isAr
          ? `استهلاك الدهون (${periodLabel})`
          : isFa
          ? `مصرف چربی (${periodLabel})`
          : isKu
          ? `بەکارهێنانی چەوری (${periodLabel})`
          : isTk
          ? `یاغ قابول ئادیلیشی (${periodLabel})`
          : `Fat Intake (${periodLabel})`,
        curveTitle: isWeekly
          ? isAr
            ? 'منحنى الدهون الأسبوعي'
            : isFa
            ? 'منحنی هفتگی چربی'
            : isKu
            ? 'چەماوەی هەفتانەی چەوری'
            : isTk
            ? 'هەپدەلیک یاغ ئاگریسی'
            : 'Weekly Fat Curve'
          : isAr
          ? 'منحنى الدهون الشهري'
          : isFa
          ? 'منحنی ماهانه چربی'
          : isKu
          ? 'چەماوەی مانگانەی چەوری'
          : isTk
          ? 'آیلیق یاغ ئاگریسی'
          : 'Monthly Fat Curve',
        columnTitle: isWeekly
          ? isAr
            ? 'أعمدة الدهون الأسبوعية'
            : isFa
            ? 'ستون‌های هفتگی چربی'
            : isKu
            ? 'ستوونە هەفتانەکانی چەوری'
            : isTk
            ? 'هەپدەلیک یاغ سۆتۆنلەری'
            : 'Weekly Fat Columns'
          : isAr
          ? 'أعمدة الدهون الشهرية'
          : isFa
          ? 'ستون‌های ماهانه چربی'
          : isKu
          ? 'ستوونە مانگانەکانی چەوری'
          : isTk
          ? 'آیلیق یاغ سۆتۆنلەری'
          : 'Monthly Fat Columns',
        strokeColor: '#f43f5e', // Rose
        defaultMax: 150,
        stepDivisor: 30,
        ticks: [0, 30, 60, 90, 120, 150],
        monthlyColDefaultMax: 1000,
        monthlyColStepBase: 50,
        monthlyColTicks: [0, 200, 400, 600, 800, 1000],
      },
    };
  }, [effectiveLanguage, period, isDarkTheme]);

  const currentConfig = metricConfig[selectedMetric];

  // Calculate clean, shifting ticks: drops lowest positive step and raises ceiling when maxValue exceeds defaultMax
  const { yTicks, yDomainMax } = useMemo(() => {
    const { ticks, domainMax } = computeShiftedYTicks(
      maxValue,
      currentConfig.defaultMax,
      currentConfig.stepDivisor
    );
    return { yTicks: ticks, yDomainMax: domainMax };
  }, [maxValue, currentConfig]);

  // Dual Y-Axis scales & period averages for Multi-Series Combined Line Chart
  const {
    combinedCalTicks,
    combinedCalMax,
    combinedMacroTicks,
    combinedMacroMax,
    combinedAverages,
  } = useMemo(() => {
    const maxCal = Math.max(...chartData.map((d) => d.calories), 0);
    const maxMacro = Math.max(...chartData.map((d) => Math.max(d.protein, d.carbs, d.fat)), 0);

    const { ticks: calTicks, domainMax: calDomainMax } = computeShiftedYTicks(maxCal, 5000, 1000);
    const { ticks: macroTicks, domainMax: macroDomainMax } = computeShiftedYTicks(maxMacro, 400, 80);

    const len = Math.max(1, chartData.length);
    const avgCalories = Math.round(chartData.reduce((s, d) => s + d.calories, 0) / len);
    const avgProtein = Math.round(chartData.reduce((s, d) => s + d.protein, 0) / len);
    const avgCarbs = Math.round(chartData.reduce((s, d) => s + d.carbs, 0) / len);
    const avgFat = Math.round(chartData.reduce((s, d) => s + d.fat, 0) / len);

    return {
      combinedCalTicks: calTicks,
      combinedCalMax: calDomainMax,
      combinedMacroTicks: macroTicks,
      combinedMacroMax: macroDomainMax,
      combinedAverages: {
        calories: avgCalories,
        protein: avgProtein,
        carbs: avgCarbs,
        fat: avgFat,
      },
    };
  }, [chartData]);

  // Column Chart dataset & Y-axis scales (7 daily columns for weekly, 4 weekly-total columns for monthly)
  const { columnChartData, columnYTicks, columnYDomainMax } = useMemo(() => {
    if (period === 'weekly') {
      return {
        columnChartData: chartData,
        columnYTicks: yTicks,
        columnYDomainMax: yDomainMax,
      };
    }

    const weeklyBuckets = chartData
      .filter((d) => d.showWeekLabel)
      .map((d, idx) => {
        const val = d.weekTotal ?? 0;
        return {
          ...d,
          dayLabel: `week-${idx}`,
          value: val,
          formattedValue: d.formattedWeekTotal || val.toLocaleString('en-US'),
        };
      });

    const maxColVal = Math.max(...weeklyBuckets.map((d) => d.value), 0);
    const monthlyStep = Math.round(currentConfig.monthlyColDefaultMax / 5);
    const { ticks, domainMax } = computeShiftedYTicks(
      maxColVal,
      currentConfig.monthlyColDefaultMax,
      monthlyStep
    );

    return {
      columnChartData: weeklyBuckets,
      columnYTicks: ticks,
      columnYDomainMax: domainMax,
    };
  }, [period, chartData, yTicks, yDomainMax, currentConfig]);

  // Custom XAxis Tick: Weekly (day + ordinal + value) vs Monthly (only the 4 weeks with week total below)
  const renderCustomXAxisTick = (tickProps: any) => {
    const { x, y, payload } = tickProps;
    const item = chartData[payload.index];
    if (!item) return null;

    if (period === 'monthly') {
      if (!item.showWeekLabel) {
        return null;
      }

      const weekTotalText = isCombinedMode
        ? (item.weekCaloriesTotal ?? item.calories ?? 0).toLocaleString('en-US')
        : item.formattedWeekTotal || item.formattedValue || '0';

      return (
        <g transform={`translate(${x},${y})`} style={{ pointerEvents: 'none', userSelect: 'none' }}>
          {/* Week Label (الأسبوع الأول، الأسبوع الثاني...) */}
          <text
            x={0}
            y={0}
            dy={13}
            textAnchor="middle"
            fill={isDarkTheme ? '#eef2e6' : '#18270f'}
            fontSize={9}
            fontWeight="bold"
            className="text-[8.5px] sm:text-xs font-bold pointer-events-none select-none"
          >
            {item.dayName}
          </text>
          {/* Total for that week beneath it in small monospace font */}
          <text
            x={0}
            y={0}
            dy={28}
            textAnchor="middle"
            fill={isDarkTheme ? '#b8c3ab' : '#4a5f37'}
            fontSize={9.5}
            fontWeight="600"
            fontFamily="monospace"
            className="text-[8.5px] sm:text-[10px] font-mono font-semibold pointer-events-none select-none"
          >
            {weekTotalText}
          </text>
        </g>
      );
    }

    // Weekly tick
    return (
      <g transform={`translate(${x},${y})`} style={{ pointerEvents: 'none', userSelect: 'none' }}>
        <text
          x={0}
          y={0}
          dy={11}
          textAnchor="middle"
          fill={isDarkTheme ? '#eef2e6' : '#18270f'}
          fontSize={10}
          fontWeight="bold"
          className="text-[9px] sm:text-xs font-bold pointer-events-none select-none"
        >
          {item.dayName}
        </text>
        <text
          x={0}
          y={0}
          dy={23}
          textAnchor="middle"
          fill={isDarkTheme ? '#8e9a81' : '#5e734c'}
          fontSize={8.5}
          fontWeight="500"
          className="text-[7.5px] sm:text-[9px] font-medium pointer-events-none select-none"
        >
          ({item.dayOrdinal})
        </text>
        {!isCombinedMode && (
          <text
            x={0}
            y={0}
            dy={36}
            textAnchor="middle"
            fill={isDarkTheme ? '#c5d0b8' : '#3a4e28'}
            fontSize={9.5}
            fontWeight="500"
            fontFamily="monospace"
            className="text-[8.5px] sm:text-[10px] font-mono font-medium pointer-events-none select-none"
          >
            {item.formattedValue}
          </text>
        )}
      </g>
    );
  };

  // Interactive tooltip for Multi-Series Combined Line Chart
  const renderCombinedTooltip = ({ active, payload }: any) => {
    if (!active || !payload || payload.length === 0) return null;
    const item = payload[0]?.payload as ChartDataItem | undefined;
    if (!item) return null;

    const headerLabel =
      period === 'weekly'
        ? `${item.dayName} (${item.dayOrdinal})`
        : item.dayName || `${effectiveLanguage === 'en' ? 'Day' : effectiveLanguage === 'tk' ? 'گۆن' : effectiveLanguage === 'fa' ? 'روز' : effectiveLanguage === 'ku' ? 'ڕۆژ' : 'اليوم'} ${(Number(item.dayLabel.replace('day-', '')) || 0) + 1}`;

    const rows = [
      {
        label: metricConfig.calories.label,
        val: item.calories,
        unit: metricConfig.calories.unit,
        color: metricConfig.calories.strokeColor,
      },
      {
        label: metricConfig.protein.label,
        val: item.protein,
        unit: metricConfig.protein.unit,
        color: metricConfig.protein.strokeColor,
      },
      {
        label: metricConfig.carbs.label,
        val: item.carbs,
        unit: metricConfig.carbs.unit,
        color: metricConfig.carbs.strokeColor,
      },
      {
        label: metricConfig.fat.label,
        val: item.fat,
        unit: metricConfig.fat.unit,
        color: metricConfig.fat.strokeColor,
      },
    ];

    return (
      <div
        dir={isRTL ? 'rtl' : 'ltr'}
        className="rounded-2xl bg-white/96 dark:bg-[#131e0d]/96 backdrop-blur-md border border-[#c6d6b1] dark:border-[#3c5429] px-3 py-2.5 shadow-lg text-xs min-w-[162px]"
      >
        <div className="font-bold text-[#17250e] dark:text-[#eef2e6] pb-1.5 mb-1.5 border-b border-[#dde8ce] dark:border-[#2a3b1d]">
          {headerLabel}
        </div>
        <div className="space-y-1">
          {rows.map((r) => (
            <div key={r.label} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: r.color }}
                />
                <span className="text-[#4a5f37] dark:text-[#b8c3ab] font-medium truncate">
                  {r.label}
                </span>
              </div>
              <span className="font-mono tabular-nums font-bold text-[#17250e] dark:text-[#f2f6eb] whitespace-nowrap">
                {r.val.toLocaleString('en-US')}{' '}
                <span className="text-[10px] font-sans font-normal text-[#657952] dark:text-[#8e9a81]">
                  {r.unit}
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  // Custom XAxis Tick for Column Chart (7 daily ticks in weekly mode, 4 week ticks in monthly mode)
  const renderColumnXAxisTick = (tickProps: any) => {
    const { x, y, payload } = tickProps;
    const item = columnChartData[payload.index];
    if (!item) return null;

    if (period === 'monthly') {
      return (
        <g transform={`translate(${x},${y})`} style={{ pointerEvents: 'none', userSelect: 'none' }}>
          <text
            x={0}
            y={0}
            dy={14}
            textAnchor="middle"
            fill={isDarkTheme ? '#eef2e6' : '#18270f'}
            fontSize={9.5}
            fontWeight="bold"
            className="text-[9px] sm:text-xs font-bold pointer-events-none select-none"
          >
            {item.dayName}
          </text>
        </g>
      );
    }

    return (
      <g transform={`translate(${x},${y})`} style={{ pointerEvents: 'none', userSelect: 'none' }}>
        <text
          x={0}
          y={0}
          dy={11}
          textAnchor="middle"
          fill={isDarkTheme ? '#eef2e6' : '#18270f'}
          fontSize={10}
          fontWeight="bold"
          className="text-[9px] sm:text-xs font-bold pointer-events-none select-none"
        >
          {item.dayName}
        </text>
        <text
          x={0}
          y={0}
          dy={23}
          textAnchor="middle"
          fill={isDarkTheme ? '#8e9a81' : '#5e734c'}
          fontSize={8.5}
          fontWeight="500"
          className="text-[7.5px] sm:text-[9px] font-medium pointer-events-none select-none"
        >
          ({item.dayOrdinal})
        </text>
      </g>
    );
  };

  // Interactive tooltip for Column Chart
  const renderColumnTooltip = ({ active, payload }: any) => {
    if (!active || !payload || payload.length === 0) return null;
    const item = payload[0]?.payload as ChartDataItem | undefined;
    if (!item) return null;

    const headerLabel =
      period === 'weekly' ? `${item.dayName} (${item.dayOrdinal})` : item.dayName;

    return (
      <div
        dir={isRTL ? 'rtl' : 'ltr'}
        className="rounded-2xl bg-white/96 dark:bg-[#131e0d]/96 backdrop-blur-md border border-[#c6d6b1] dark:border-[#3c5429] px-3 py-2 shadow-lg text-xs min-w-[140px]"
      >
        <div className="font-bold text-[#17250e] dark:text-[#eef2e6] pb-1 mb-1 border-b border-[#dde8ce] dark:border-[#2a3b1d]">
          {headerLabel}
        </div>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: currentConfig.strokeColor }}
            />
            <span className="text-[#4a5f37] dark:text-[#b8c3ab] font-medium truncate">
              {currentConfig.label}
            </span>
          </div>
          <span className="font-mono tabular-nums font-bold text-[#17250e] dark:text-[#f2f6eb] whitespace-nowrap">
            {item.formattedValue}{' '}
            <span className="text-[10px] font-sans font-normal text-[#657952] dark:text-[#8e9a81]">
              {currentConfig.unit}
            </span>
          </span>
        </div>
      </div>
    );
  };

  // Convert Base64 dataURL to Blob for smooth download
  const dataURLToBlob = (dataURL: string): Blob => {
    const parts = dataURL.split(';base64,');
    const contentType = parts[0].split(':')[1] || 'image/png';
    const raw = window.atob(parts[1]);
    const rawLength = raw.length;
    const uInt8Array = new Uint8Array(rawLength);
    for (let i = 0; i < rawLength; ++i) {
      uInt8Array[i] = raw.charCodeAt(i);
    }
    return new Blob([uInt8Array], { type: contentType });
  };

  // High-reliability SVG to canvas rasterizer fallback
  const rasterizeChartSvg = (container: HTMLElement, bgColor: string): Promise<string | null> => {
    const svg = container.querySelector('svg');
    if (!svg) return Promise.resolve(null);

    const rect = svg.getBoundingClientRect();
    const width = Math.round(rect.width || 600);
    const height = Math.round(rect.height || 360);
    const scale = 2.5;

    const clone = svg.cloneNode(true) as SVGElement;
    clone.setAttribute('width', `${width}`);
    clone.setAttribute('height', `${height}`);

    const origElements = svg.querySelectorAll('*');
    const cloneElements = clone.querySelectorAll('*');
    for (let i = 0; i < origElements.length; i++) {
      const orig = origElements[i] as HTMLElement;
      const cloned = cloneElements[i] as HTMLElement;
      if (orig && cloned) {
        const computed = window.getComputedStyle(orig);
        if (computed.fill && computed.fill !== 'none') cloned.setAttribute('fill', computed.fill);
        if (computed.stroke && computed.stroke !== 'none') cloned.setAttribute('stroke', computed.stroke);
        if (computed.strokeWidth) cloned.setAttribute('stroke-width', computed.strokeWidth);
        if (computed.fontFamily) cloned.setAttribute('font-family', computed.fontFamily);
        if (computed.fontSize) cloned.setAttribute('font-size', computed.fontSize);
        if (computed.fontWeight) cloned.setAttribute('font-weight', computed.fontWeight);
      }
    }

    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(clone);
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          resolve(null);
          return;
        }
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  };

  // Download chart handler - strictly captures active chart without top category buttons
  const handleDownloadChart = async () => {
    if (!chartContainerRef.current || isDownloading) return;
    setIsDownloading(true);

    try {
      const node = chartContainerRef.current;
      const bgColor = isDarkTheme ? '#0a1207' : '#f6faf0';

      let dataUrl: string | null = null;
      try {
        dataUrl = await toPng(node, {
          quality: 1.0,
          pixelRatio: 2.5,
          backgroundColor: bgColor,
          cacheBust: true,
          skipFonts: true,
          width: node.offsetWidth,
          height: node.offsetHeight,
        });
      } catch (toPngErr) {
        console.warn('html-to-image toPng failed, falling back to SVG canvas rasterizer:', toPngErr);
      }

      if (!dataUrl) {
        dataUrl = await rasterizeChartSvg(node, bgColor);
      }

      if (!dataUrl) {
        throw new Error('Unable to create image from chart');
      }

      const blob = dataURLToBlob(dataUrl);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const dateStr = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `akeel-${
        chartType === 'line' && isCombinedMode ? 'combined' : `${selectedMetric}-${chartType}`
      }-${period}-chart-${dateStr}.png`;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();

      if (urlCleanupTimerRef.current) clearTimeout(urlCleanupTimerRef.current);
      urlCleanupTimerRef.current = setTimeout(() => {
        if (document.body.contains(link)) {
          document.body.removeChild(link);
        }
        URL.revokeObjectURL(url);
      }, 300);

      setDownloadSuccess(true);
      if (downloadSuccessTimerRef.current) clearTimeout(downloadSuccessTimerRef.current);
      downloadSuccessTimerRef.current = setTimeout(() => {
        setDownloadSuccess(false);
      }, 1600);
    } catch (err) {
      console.error('Failed to download chart image:', err);
    } finally {
      setIsDownloading(false);
    }
  };

  const metricTabs: { id: ChartMetric; label: string }[] = [
    { id: 'calories', label: metricConfig.calories.label },
    { id: 'protein', label: metricConfig.protein.label },
    { id: 'carbs', label: metricConfig.carbs.label },
    { id: 'fat', label: metricConfig.fat.label },
  ];

  const dailyAverageTitle =
    effectiveLanguage === 'ar'
      ? 'متوسط استهلاكك اليومي'
      : effectiveLanguage === 'fa'
      ? 'میانگین مصرف روزانه شما'
      : effectiveLanguage === 'ku'
      ? 'تێکڕای بەکارهێنانی ڕۆژانەت'
      : effectiveLanguage === 'tk'
      ? 'گۆندەلیک اورتاچاڭیز'
      : 'Your Daily Average';

  const periodRangeLabel =
    period === 'weekly'
      ? effectiveLanguage === 'ar'
        ? 'خلال آخر 7 أيام'
        : effectiveLanguage === 'fa'
        ? 'در ۷ روز اخیر'
        : effectiveLanguage === 'ku'
        ? 'لە ٧ ڕۆژی ڕابردوودا'
        : effectiveLanguage === 'tk'
        ? 'سوڭقی 7 گۆنۆڭ دوامیندا'
        : 'Over the last 7 days'
      : effectiveLanguage === 'ar'
      ? 'خلال آخر 30 يوماً'
      : effectiveLanguage === 'fa'
      ? 'در ۳۰ روز اخیر'
      : effectiveLanguage === 'ku'
      ? 'لە ٣٠ ڕۆژی ڕابردوودا'
      : effectiveLanguage === 'tk'
      ? 'سوڭقی 30 گۆنۆڭ دوامیندا'
      : 'Over the last 30 days';

  const caloriesUnitWord =
    effectiveLanguage === 'ar'
      ? 'سعرة'
      : effectiveLanguage === 'fa'
      ? 'کالری'
      : effectiveLanguage === 'ku'
      ? 'کالۆری'
      : effectiveLanguage === 'tk'
      ? 'کالوری'
      : 'kcal';

  const combinedCurveTitle =
    period === 'weekly'
      ? effectiveLanguage === 'ar'
        ? 'السعرات والماكروز معاً (أسبوعي)'
        : effectiveLanguage === 'fa'
        ? 'کالری و درشت‌مغذی‌ها با هم (هفتگی)'
        : effectiveLanguage === 'ku'
        ? 'کالۆری و ماکرۆکان پێکەوە (هەفتانە)'
        : effectiveLanguage === 'tk'
        ? 'کالوری وە ماکرولار (هەپدەلیک)'
        : 'Calories & Macros (Weekly)'
      : effectiveLanguage === 'ar'
      ? 'السعرات والماكروز معاً (شهري)'
      : effectiveLanguage === 'fa'
      ? 'کالری و درشت‌مغذی‌ها با هم (ماهانه)'
      : effectiveLanguage === 'ku'
      ? 'کالۆری و ماکرۆکان پێکەوە (مانگانە)'
      : effectiveLanguage === 'tk'
      ? 'کالوری وە ماکرولار (آیلیق)'
      : 'Calories & Macros (Monthly)';

  const combineButtonLabel =
    effectiveLanguage === 'ar'
      ? 'مقارن'
      : effectiveLanguage === 'fa'
      ? 'مقایسه'
      : effectiveLanguage === 'ku'
      ? 'بەراورد'
      : effectiveLanguage === 'tk'
      ? 'دئڭەشدیر'
      : 'Compare';

  const combinedUnitSummary =
    effectiveLanguage === 'ar'
      ? 'سعرة / جم'
      : effectiveLanguage === 'fa'
      ? 'کالری / گرم'
      : effectiveLanguage === 'ku'
      ? 'کالۆری / گم'
      : effectiveLanguage === 'tk'
      ? 'کالوری / گم'
      : 'kcal / g';

  const lineChartButtonLabel =
    effectiveLanguage === 'ar'
      ? 'المخطط البياني'
      : effectiveLanguage === 'fa'
      ? 'نمودار خطی'
      : effectiveLanguage === 'ku'
      ? 'هێڵکاری هێڵی'
      : effectiveLanguage === 'tk'
      ? 'چیزیکلی گرافیک'
      : 'Line Chart';

  const columnChartButtonLabel =
    effectiveLanguage === 'ar'
      ? 'المخطط العمودي'
      : effectiveLanguage === 'fa'
      ? 'نمودار ستونی'
      : effectiveLanguage === 'ku'
      ? 'هێڵکاری ستوونی'
      : effectiveLanguage === 'tk'
      ? 'سۆتۆنلی گرافیک'
      : 'Column Chart';

  return (
    <div
      id="weekly-chart-full-screen"
      className="relative min-h-screen overflow-x-hidden bg-gradient-to-b from-[#f3f7ec] via-[#ecf3e2] to-[#e2ecd4] dark:from-[#0a1608] dark:via-[#0b1607] dark:to-[#081205] text-[#17240e] dark:text-[#f0f4eb] flex flex-col font-sans transition-colors duration-300"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      {/* Botanical Ambient Olive Texture matching our visual identity */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden select-none z-0">
        <div
          className="absolute -top-20 -left-20 w-[340px] h-[340px] rounded-full opacity-25 dark:opacity-35 blur-3xl"
          style={{
            background: 'radial-gradient(circle, rgba(132, 204, 22, 0.24) 0%, rgba(10, 22, 8, 0) 70%)',
          }}
        />
        <div
          className="absolute top-1/3 -right-24 w-[320px] h-[320px] rounded-full opacity-15 dark:opacity-25 blur-3xl"
          style={{
            background: 'radial-gradient(circle, rgba(96, 152, 32, 0.22) 0%, rgba(10, 22, 8, 0) 72%)',
          }}
        />
      </div>

      {/* Top Sticky Header harmonized with Olive-Forest Identity */}
      <header className="sticky top-0 z-30 safe-area-top bg-[#f3f7ec]/85 dark:bg-[#0a1608]/85 backdrop-blur-md border-b border-[#cfe0b9]/80 dark:border-[#243419]/80">
        <div className="max-w-xl mx-auto px-4 py-3 sm:py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[12px] bg-[#eaf3dc] dark:bg-[#1e2d15] border border-[#c7d7b3] dark:border-[#394f26] text-[#6aa822] dark:text-[#98dc44] flex items-center justify-center shadow-2xs">
              <BarChart2 className="w-5 h-5" />
            </div>
            <h1 className="font-extrabold text-base sm:text-lg text-[#17250e] dark:text-[#f0f4eb]">
              {period === 'weekly'
                ? effectiveLanguage === 'ar'
                  ? 'إحصائياتي'
                  : effectiveLanguage === 'fa'
                  ? 'آمار من'
                  : effectiveLanguage === 'ku'
                  ? 'ئامارەکانم'
                  : effectiveLanguage === 'tk'
                  ? 'ایستاتیستیکا'
                  : t.weeklyChart
                : (t as any).monthlyChart || 'الرسم البياني الشهري'}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0" dir="ltr">
            <AppLogo size={38} />
            <span className="font-extrabold text-xl sm:text-2xl tracking-tight text-[#17250e] dark:text-[#f0f4eb] font-sans">
              Akeel
            </span>
          </div>
        </div>
      </header>

      {/* Main Full-Screen Body */}
      <main className="relative z-10 flex-1 max-w-xl w-full mx-auto px-4 pt-4 safe-area-main-pb flex flex-col space-y-4">
        {/* ================================================================= */}
        {/* TOP HERO CARD: Exact Match to Reference (Salad Bowl + 1,304 kcal) */}
        {/* ================================================================= */}
        <section
          id="stats-calorie-hero-card"
          dir="ltr"
          className="relative overflow-hidden rounded-[28px] px-4 py-4 sm:px-5 sm:py-5 bg-white/88 dark:bg-gradient-to-r dark:from-[#264612]/95 dark:via-[#172510]/95 dark:to-[#131d0d]/95 border border-[#c7d7b3] dark:border-[#41592b]/90 shadow-sm dark:shadow-[inset_0_1px_0_rgba(182,235,96,0.28),0_14px_34px_rgba(4,9,2,0.62)]"
        >
          {/* Top-left bright chartreuse rim spotlight behind the salad bowl */}
          <div
            className="pointer-events-none absolute -top-8 -left-10 w-56 h-56 rounded-full opacity-55 dark:opacity-90 blur-2xl"
            style={{
              background:
                'radial-gradient(circle, rgba(132, 206, 36, 0.45) 0%, rgba(75, 132, 11, 0.2) 55%, transparent 78%)',
            }}
          />

          {/* Subtle botanical leaf silhouettes in bottom-right corner inside the hero card */}
          <svg
            viewBox="0 0 120 90"
            className="pointer-events-none absolute bottom-0 right-0 w-24 h-20 opacity-20 dark:opacity-35 text-[#669c25]"
            aria-hidden="true"
          >
            <path d="M120,90 C92,82 78,60 88,36 C104,48 116,66 120,90 Z" fill="currentColor" />
            <path d="M105,90 C78,86 58,72 56,52 C78,56 96,70 105,90 Z" fill="currentColor" opacity="0.7" />
          </svg>

          <div className="relative z-10 flex items-center justify-between gap-3 sm:gap-5">
            {/* Left Side: Fresh Angled Salad Bowl Cutout */}
            <div className="relative w-[116px] h-[110px] sm:w-[136px] sm:h-[126px] shrink-0 flex items-center justify-center">
              <img
                src={STATS_SALAD_BOWL_DATA_URI}
                loading="eager"
                decoding="sync"
                alt="Salad Bowl"
                className="w-full h-full object-contain drop-shadow-[0_12px_18px_rgba(4,10,2,0.65)] select-none pointer-events-none"
              />
            </div>

            {/* Thin Vertical Divider Line matching mockup */}
            <div className="w-[1px] h-20 sm:h-24 bg-[#b9caa4]/70 dark:bg-white/15 shrink-0" />

            {/* Right Side: Calorie Daily Average Stack (respects RTL/LTR reading direction) */}
            <div
              dir={isRTL ? 'rtl' : 'ltr'}
              className="flex-1 min-w-0 flex flex-col items-start justify-center text-start"
            >
              <span className="text-[13px] sm:text-[15px] font-medium text-[#3b4e2b] dark:text-[#e4ebe0] leading-snug">
                {dailyAverageTitle}
              </span>

              <div className="mt-1 flex items-baseline gap-2 flex-wrap">
                <span
                  id="stats-hero-calorie-value"
                  className="text-[36px] sm:text-[44px] font-black tracking-tight tabular-nums leading-none text-[#64a615] dark:text-[#b4ee62] drop-shadow-[0_2px_10px_rgba(164,230,72,0.18)]"
                >
                  {heroCaloriesDailyAvg.toLocaleString('en-US')}
                </span>
                <span className="text-lg sm:text-2xl font-bold text-[#5a9613] dark:text-[#9cd94c] leading-none">
                  {caloriesUnitWord}
                </span>
              </div>

              <div className="mt-2 flex items-center gap-1.5 text-xs sm:text-[13px] font-medium text-[#5c7048] dark:text-[#adb6a3]">
                <Calendar className="w-3.5 h-3.5 shrink-0 opacity-85" strokeWidth={2} />
                <span>{periodRangeLabel}</span>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* WEEKLY / MONTHLY PILL SWITCHER: Exact Match to Reference Mockup   */}
        {/* ================================================================= */}
        <div
          id="chart-period-toggle-group"
          className="w-full p-[6px] rounded-full bg-[#dde8cd]/90 dark:bg-gradient-to-b dark:from-[#141d0f]/95 dark:to-[#0d1509]/95 border border-[#c6d6b1] dark:border-[#324422]/95 shadow-xs dark:shadow-[inset_0_1px_0_rgba(164,218,88,0.14),0_10px_26px_rgba(4,9,2,0.52)] grid grid-cols-2 gap-1.5"
        >
          <button
            id="btn-period-weekly"
            type="button"
            onClick={() => setPeriod('weekly')}
            className={`min-h-[48px] py-2.5 px-3 rounded-full flex items-center justify-center gap-2 text-[15px] sm:text-base transition-all cursor-pointer select-none active:scale-[0.985] ${
              period === 'weekly'
                ? 'bg-gradient-to-b from-[#d5ef6e] via-[#c6ea5c] to-[#b5e453] text-[#0c1506] font-bold border border-[#e7fc95]/85 shadow-[0_4px_18px_rgba(186,232,72,0.28),inset_0_1px_0_rgba(255,255,255,0.45)]'
                : 'bg-transparent text-[#3d522b] dark:text-[#ced5c4] hover:text-[#17250e] dark:hover:text-white font-medium border border-transparent'
            }`}
          >
            <Calendar className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
            <span>{(t as any).weekly || 'أسبوعي'}</span>
          </button>

          <button
            id="btn-period-monthly"
            type="button"
            onClick={() => setPeriod('monthly')}
            className={`min-h-[48px] py-2.5 px-3 rounded-full flex items-center justify-center gap-2 text-[15px] sm:text-base transition-all cursor-pointer select-none active:scale-[0.985] ${
              period === 'monthly'
                ? 'bg-gradient-to-b from-[#d5ef6e] via-[#c6ea5c] to-[#b5e453] text-[#0c1506] font-bold border border-[#e7fc95]/85 shadow-[0_4px_18px_rgba(186,232,72,0.28),inset_0_1px_0_rgba(255,255,255,0.45)]'
                : 'bg-transparent text-[#3d522b] dark:text-[#ced5c4] hover:text-[#17250e] dark:hover:text-white font-medium border border-transparent'
            }`}
          >
            <Calendar className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
            <span>{(t as any).monthly || 'شهري'}</span>
          </button>
        </div>

        {/* Compact Olive Notice Banner when showing illustrative preview chart (<7 or <30 recorded days) */}
        {isIllustrative && (
          <div
            id="chart-illustrative-header"
            className="px-4 py-3 rounded-[22px] bg-white/80 dark:bg-[#131d0e]/90 border border-[#c7d7b3] dark:border-[#344823]/85 shadow-2xs flex items-center gap-3"
          >
            <div className="w-9 h-9 rounded-[12px] bg-[#eaf3dc] dark:bg-[#233319] border border-[#c8d8b3] dark:border-[#3d532b] text-[#5f9e1a] dark:text-[#98dc44] flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm font-bold text-[#18270f] dark:text-[#eef2e6] leading-snug">
                {period === 'weekly'
                  ? t.notEnoughDataForChart
                  : (t as any).notEnoughDataForMonthlyChart || 'لا تملك بيانات كافية لإنشاء جدول بياني شهري'}
              </p>
              <p className="text-[11px] sm:text-xs text-[#596d46] dark:text-[#9aa28d] mt-0.5 leading-snug">
                {period === 'weekly'
                  ? t.illustrativeChartNotice
                  : (t as any).illustrativeMonthlyChartNotice ||
                    'رسم توضيحي للجدول الشهري عند توفر بيانات مسجلة لـ 30 يوماً'}
              </p>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* CHART CARD CONTAINER: Restyled in Olive-Forest & Chartreuse-Lime  */}
        {/* ================================================================= */}
        <div className="p-4 sm:p-5 rounded-[26px] bg-white/88 dark:bg-gradient-to-b dark:from-[#172311]/95 dark:via-[#111a0c]/95 dark:to-[#141f0e]/95 border border-[#c7d7b3] dark:border-[#354924]/90 shadow-sm dark:shadow-[inset_0_1px_0_rgba(170,224,92,0.16),0_12px_30px_rgba(4,9,2,0.58)] flex-1 flex flex-col">
          {/* Curve / Column Title, Quiet Unit & Combined Multi-Series Toggle (Line Chart only) */}
          <div className="flex flex-col gap-3 mb-4">
            <div className="flex items-center justify-between gap-2.5 min-h-[38px]">
              <div className="flex items-baseline gap-1.5 min-w-0">
                <span className="text-xs sm:text-sm font-bold text-[#18270f] dark:text-[#eef2e6] truncate">
                  {chartType === 'line'
                    ? isCombinedMode
                      ? combinedCurveTitle
                      : currentConfig.curveTitle
                    : currentConfig.columnTitle}
                </span>
                <span className="text-[11px] font-medium text-[#5c7048] dark:text-[#98a688] whitespace-nowrap shrink-0">
                  · {chartType === 'line' && isCombinedMode ? combinedUnitSummary : currentConfig.unit}
                </span>
              </div>

              {chartType === 'line' && (
                <button
                  id="btn-toggle-combined-chart"
                  type="button"
                  onClick={() => setIsCombinedMode((prev) => !prev)}
                  aria-pressed={isCombinedMode}
                  className={`min-h-[38px] py-1.5 px-3.5 rounded-[15px] text-xs sm:text-[13px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer select-none active:scale-95 whitespace-nowrap shrink-0 border ${
                    isCombinedMode
                      ? 'bg-white dark:bg-gradient-to-b dark:from-[#26381b] dark:to-[#1b2913] text-[#17250e] dark:text-[#f1f5ec] shadow-xs border-[#b9cc9f] dark:border-[#4b6832]'
                      : 'bg-[#dde8cd]/85 dark:bg-[#0d1409]/95 text-[#4e633a] dark:text-[#98a688] hover:text-[#17250e] dark:hover:text-[#e5ece0] hover:bg-white/60 dark:hover:bg-[#182411]/85 border-[#c6d6b1] dark:border-[#2c3d1e]/90'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 shrink-0 opacity-85" strokeWidth={2.2} />
                  <span>{combineButtonLabel}</span>
                </button>
              )}
            </div>

            {/* Adjacent Chart Type Switcher: Line Chart vs Column Chart */}
            <div
              id="chart-type-selector"
              className="grid grid-cols-2 gap-1.5 p-1.5 bg-[#dde8cd]/85 dark:bg-[#0d1409]/95 rounded-[20px] border border-[#c6d6b1] dark:border-[#2c3d1e]/90"
            >
              <button
                id="btn-chart-type-line"
                type="button"
                onClick={() => setChartType('line')}
                aria-pressed={chartType === 'line'}
                className={`py-2 px-2.5 text-xs sm:text-[13px] font-bold rounded-[15px] transition-all cursor-pointer select-none text-center active:scale-95 flex items-center justify-center gap-1.5 ${
                  chartType === 'line'
                    ? 'bg-white dark:bg-gradient-to-b dark:from-[#26381b] dark:to-[#1b2913] text-[#17250e] dark:text-[#f1f5ec] shadow-xs border border-[#b9cc9f] dark:border-[#4b6832]'
                    : 'text-[#4e633a] dark:text-[#98a688] hover:text-[#17250e] dark:hover:text-[#e5ece0] hover:bg-white/50 dark:hover:bg-[#182411]/70 border border-transparent'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5 shrink-0 opacity-90" strokeWidth={2.2} />
                <span className="truncate">{lineChartButtonLabel}</span>
              </button>

              <button
                id="btn-chart-type-column"
                type="button"
                onClick={() => {
                  setChartType('column');
                  setIsCombinedMode(false);
                }}
                aria-pressed={chartType === 'column'}
                className={`py-2 px-2.5 text-xs sm:text-[13px] font-bold rounded-[15px] transition-all cursor-pointer select-none text-center active:scale-95 flex items-center justify-center gap-1.5 ${
                  chartType === 'column'
                    ? 'bg-white dark:bg-gradient-to-b dark:from-[#26381b] dark:to-[#1b2913] text-[#17250e] dark:text-[#f1f5ec] shadow-xs border border-[#b9cc9f] dark:border-[#4b6832]'
                    : 'text-[#4e633a] dark:text-[#98a688] hover:text-[#17250e] dark:hover:text-[#e5ece0] hover:bg-white/50 dark:hover:bg-[#182411]/70 border border-transparent'
                }`}
              >
                <BarChart2 className="w-3.5 h-3.5 shrink-0 opacity-90" strokeWidth={2.2} />
                <span className="truncate">{columnChartButtonLabel}</span>
              </button>
            </div>

            {/* 4 Metric Tabs restyled to match Olive Segmented Track (clicking any exits combined view into that single metric) */}
            <div
              id="chart-metric-selector"
              className="grid grid-cols-4 gap-1.5 p-1.5 bg-[#dde8cd]/85 dark:bg-[#0d1409]/95 rounded-[20px] border border-[#c6d6b1] dark:border-[#2c3d1e]/90"
            >
              {metricTabs.map((tab) => {
                const isSelectedSingle = (chartType === 'column' || !isCombinedMode) && selectedMetric === tab.id;
                const tabConfig = metricConfig[tab.id];
                return (
                  <button
                    key={tab.id}
                    id={`btn-metric-${tab.id}`}
                    type="button"
                    onClick={() => {
                      setIsCombinedMode(false);
                      setSelectedMetric(tab.id);
                    }}
                    className={`py-2.5 px-1.5 text-xs sm:text-[13px] font-bold rounded-[15px] transition-all cursor-pointer select-none text-center active:scale-95 flex items-center justify-center gap-1.5 ${
                      isSelectedSingle
                        ? 'bg-white dark:bg-gradient-to-b dark:from-[#26381b] dark:to-[#1b2913] text-[#17250e] dark:text-[#f1f5ec] shadow-xs border border-[#b9cc9f] dark:border-[#4b6832]'
                        : 'text-[#4e633a] dark:text-[#98a688] hover:text-[#17250e] dark:hover:text-[#e5ece0] hover:bg-white/50 dark:hover:bg-[#182411]/70 border border-transparent'
                    }`}
                  >
                    {tab.id === 'calories' && (chartType === 'column' || !isCombinedMode) ? (
                      <Flame
                        className={`w-3.5 h-3.5 shrink-0 fill-current transition-transform ${
                          isSelectedSingle ? 'scale-110 text-[#ea580c] dark:text-[#fb923c]' : 'opacity-65 text-[#ea580c] dark:text-[#fb923c]'
                        }`}
                      />
                    ) : (
                      <span
                        className={`w-2 h-2 rounded-full transition-transform shrink-0 ${
                          isSelectedSingle
                            ? 'scale-110'
                            : chartType === 'line' && isCombinedMode
                            ? 'opacity-90'
                            : 'opacity-45'
                        }`}
                        style={{ backgroundColor: tabConfig.strokeColor }}
                      />
                    )}
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            ref={chartContainerRef}
            id="chart-wrapper-canvas"
            className={`w-full ${
              chartType === 'line' && isCombinedMode ? 'h-[360px] sm:h-[450px]' : 'h-80 sm:h-[420px]'
            } bg-[#f6faf0] dark:bg-[#0a1207] rounded-[20px] p-2 sm:p-3 border border-[#cddcba] dark:border-[#27381a] shadow-inner select-none flex flex-col focus:outline-none outline-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] ${
              (chartType === 'line' && isCombinedMode) || chartType === 'column'
                ? 'touch-pan-y'
                : 'pointer-events-none touch-none'
            }`}
            dir="ltr"
          >
            {chartType === 'line' && isCombinedMode && (
              <div
                id="combined-chart-legend"
                dir={isRTL ? 'rtl' : 'ltr'}
                className="grid grid-cols-4 gap-1 px-1 pt-1 pb-2 border-b border-[#dde8ce]/80 dark:border-[#223217]/90 text-[10px] sm:text-[11px] shrink-0"
              >
                {(
                  [
                    {
                      id: 'calories',
                      label: metricConfig.calories.label,
                      avg: combinedAverages.calories,
                      color: metricConfig.calories.strokeColor,
                    },
                    {
                      id: 'protein',
                      label: metricConfig.protein.label,
                      avg: combinedAverages.protein,
                      color: metricConfig.protein.strokeColor,
                    },
                    {
                      id: 'carbs',
                      label: metricConfig.carbs.label,
                      avg: combinedAverages.carbs,
                      color: metricConfig.carbs.strokeColor,
                    },
                    {
                      id: 'fat',
                      label: metricConfig.fat.label,
                      avg: combinedAverages.fat,
                      color: metricConfig.fat.strokeColor,
                    },
                  ] as const
                ).map((item) => (
                  <div key={item.id} className="flex items-center justify-center gap-1 min-w-0">
                    <span
                      className="w-2.5 h-[3px] rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="font-semibold text-[#3a4e28] dark:text-[#cbd6be] truncate">
                      {item.label}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-[#17250e] dark:text-[#eef2e6] shrink-0">
                      {item.avg.toLocaleString('en-US')}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex-1 min-h-0 w-full">
              <ResponsiveContainer width="100%" height="100%">
                {chartType === 'column' ? (
                  <BarChart
                    key={`column-${selectedMetric}-${period}`}
                    data={columnChartData}
                    style={{ outline: 'none' }}
                    margin={{ top: 24, right: 12, left: 2, bottom: period === 'monthly' ? 8 : 16 }}
                    accessibilityLayer={false}
                  >
                    <defs>
                      <linearGradient id="akeelColumnBarGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={currentConfig.strokeColor} stopOpacity={0.96} />
                        <stop offset="100%" stopColor={currentConfig.strokeColor} stopOpacity={0.58} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke={isDarkTheme ? '#26361c' : '#d2dec1'}
                      strokeOpacity={0.75}
                    />
                    <YAxis
                      domain={[0, columnYDomainMax]}
                      ticks={columnYTicks}
                      tickFormatter={(val: number) => val.toLocaleString('en-US')}
                      tick={{
                        fontSize: 9.5,
                        fill: isDarkTheme ? '#8e9a81' : '#5e734c',
                        fontFamily: 'monospace',
                      }}
                      axisLine={false}
                      tickLine={false}
                      width={period === 'monthly' ? 52 : 46}
                    />
                    <XAxis
                      dataKey="dayLabel"
                      tick={renderColumnXAxisTick}
                      axisLine={{ stroke: isDarkTheme ? '#334824' : '#aebf97', strokeOpacity: 0.65 }}
                      tickLine={false}
                      interval={0}
                      padding={{ left: period === 'monthly' ? 16 : 8, right: period === 'monthly' ? 16 : 8 }}
                      height={period === 'monthly' ? 32 : 38}
                    />
                    <Tooltip
                      content={renderColumnTooltip}
                      cursor={{
                        fill: isDarkTheme ? 'rgba(152, 220, 68, 0.08)' : 'rgba(101, 163, 13, 0.08)',
                        radius: 8,
                      }}
                    />
                    <Bar
                      dataKey="value"
                      fill="url(#akeelColumnBarGrad)"
                      minPointSize={5}
                      maxBarSize={period === 'monthly' ? 46 : 28}
                      isAnimationActive={false}
                      shape={(barProps: any) => {
                        const { x, y, width, height, fill, payload } = barProps;
                        const isZero = !payload || (payload.value ?? 0) <= 0;
                        if (isZero) {
                          const stubHeight = 5;
                          const stubY = (y || 0) + ((height || stubHeight) - stubHeight);
                          return (
                            <rect
                              x={x}
                              y={stubY}
                              width={width}
                              height={stubHeight}
                              rx={2.5}
                              ry={2.5}
                              fill={fill}
                              fillOpacity={0.68}
                            />
                          );
                        }
                        return (
                          <Rectangle
                            x={x}
                            y={y}
                            width={width}
                            height={height}
                            fill={fill}
                            radius={[8, 8, 2, 2]}
                          />
                        );
                      }}
                    >
                      <LabelList
                        dataKey="formattedValue"
                        position="top"
                        fill={isDarkTheme ? '#d7e1cc' : '#2d3f1d'}
                        fontSize={period === 'monthly' ? 10 : 9}
                        fontWeight={700}
                        fontFamily="monospace"
                        offset={6}
                      />
                    </Bar>
                  </BarChart>
                ) : (
                  <LineChart
                    key={isCombinedMode ? `combined-${period}` : `single-${selectedMetric}-${period}`}
                    data={chartData}
                    style={{ outline: 'none' }}
                    margin={
                      isCombinedMode
                        ? { top: 14, right: 4, left: 2, bottom: period === 'monthly' ? 20 : 12 }
                        : { top: 20, right: 12, left: 2, bottom: period === 'monthly' ? 22 : 25 }
                    }
                    accessibilityLayer={false}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke={isDarkTheme ? '#26361c' : '#d2dec1'}
                      strokeOpacity={0.75}
                    />

                    {isCombinedMode ? (
                      <>
                        {/* Left Y-Axis: Calories (kcal) */}
                        <YAxis
                          yAxisId="calories"
                          orientation="left"
                          domain={[0, combinedCalMax]}
                          ticks={combinedCalTicks}
                          tickFormatter={(val: number) => val.toLocaleString('en-US')}
                          tick={{
                            fontSize: 9.5,
                            fill: metricConfig.calories.strokeColor,
                            fontFamily: 'monospace',
                          }}
                          axisLine={false}
                          tickLine={false}
                          width={period === 'monthly' ? 42 : 40}
                        />
                        {/* Right Y-Axis: Macros (grams) */}
                        <YAxis
                          yAxisId="macros"
                          orientation="right"
                          domain={[0, combinedMacroMax]}
                          ticks={combinedMacroTicks}
                          tickFormatter={(val: number) => `${val}g`}
                          tick={{
                            fontSize: 9.5,
                            fill: isDarkTheme ? '#9fb39c' : '#5e734c',
                            fontFamily: 'monospace',
                          }}
                          axisLine={false}
                          tickLine={false}
                          width={32}
                        />
                        <Tooltip
                          content={renderCombinedTooltip}
                          cursor={{
                            stroke: isDarkTheme ? '#4b6731' : '#8ea874',
                            strokeWidth: 1,
                            strokeDasharray: '4 4',
                          }}
                        />
                      </>
                    ) : (
                      <YAxis
                        domain={[0, yDomainMax]}
                        ticks={yTicks}
                        tickFormatter={(val: number) => val.toLocaleString('en-US')}
                        tick={{
                          fontSize: 9.5,
                          fill: isDarkTheme ? '#8e9a81' : '#5e734c',
                          fontFamily: 'monospace',
                        }}
                        axisLine={false}
                        tickLine={false}
                        width={period === 'monthly' ? 52 : 46}
                      />
                    )}

                    {/* Bottom X-Axis */}
                    <XAxis
                      dataKey="dayLabel"
                      tick={renderCustomXAxisTick}
                      axisLine={{ stroke: isDarkTheme ? '#334824' : '#aebf97', strokeOpacity: 0.65 }}
                      tickLine={false}
                      interval={0}
                      padding={{ left: period === 'monthly' ? 12 : 8, right: period === 'monthly' ? 12 : 8 }}
                      height={period === 'monthly' ? 46 : isCombinedMode ? 36 : 54}
                    />

                    {isCombinedMode ? (
                      <>
                        <Line
                          yAxisId="calories"
                          type="monotone"
                          dataKey="calories"
                          name={metricConfig.calories.label}
                          stroke={metricConfig.calories.strokeColor}
                          strokeWidth={2.75}
                          dot={false}
                          activeDot={{
                            r: 4.5,
                            stroke: isDarkTheme ? '#0a1207' : '#ffffff',
                            strokeWidth: 2,
                            fill: metricConfig.calories.strokeColor,
                          }}
                          isAnimationActive={false}
                        />
                        <Line
                          yAxisId="macros"
                          type="monotone"
                          dataKey="protein"
                          name={metricConfig.protein.label}
                          stroke={metricConfig.protein.strokeColor}
                          strokeWidth={2.35}
                          dot={false}
                          activeDot={{
                            r: 4,
                            stroke: isDarkTheme ? '#0a1207' : '#ffffff',
                            strokeWidth: 2,
                            fill: metricConfig.protein.strokeColor,
                          }}
                          isAnimationActive={false}
                        />
                        <Line
                          yAxisId="macros"
                          type="monotone"
                          dataKey="carbs"
                          name={metricConfig.carbs.label}
                          stroke={metricConfig.carbs.strokeColor}
                          strokeWidth={2.35}
                          dot={false}
                          activeDot={{
                            r: 4,
                            stroke: isDarkTheme ? '#0a1207' : '#ffffff',
                            strokeWidth: 2,
                            fill: metricConfig.carbs.strokeColor,
                          }}
                          isAnimationActive={false}
                        />
                        <Line
                          yAxisId="macros"
                          type="monotone"
                          dataKey="fat"
                          name={metricConfig.fat.label}
                          stroke={metricConfig.fat.strokeColor}
                          strokeWidth={2.35}
                          dot={false}
                          activeDot={{
                            r: 4,
                            stroke: isDarkTheme ? '#0a1207' : '#ffffff',
                            strokeWidth: 2,
                            fill: metricConfig.fat.strokeColor,
                          }}
                          isAnimationActive={false}
                        />
                      </>
                    ) : (
                      <Line
                        type="monotone"
                        dataKey="value"
                        stroke={currentConfig.strokeColor}
                        strokeWidth={2.75}
                        dot={false}
                        activeDot={false}
                        isAnimationActive={false}
                      />
                    )}
                  </LineChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>

          {/* Olive-lime Download Chart Button at bottom end - icon only */}
          <div className="flex items-center justify-end pt-3 px-1 mt-1">
            <button
              id="btn-download-chart-image"
              type="button"
              onClick={handleDownloadChart}
              disabled={isDownloading}
              title={t.downloadChartImage}
              aria-label={t.downloadChartImage}
              className="w-10 h-10 rounded-[14px] bg-[#eaf3dc] hover:bg-[#ddf0c4] dark:bg-gradient-to-b dark:from-[#213018] dark:to-[#172310] dark:hover:border-[#537039] text-[#456327] dark:text-[#b4ee62] border border-[#c7d7b3] dark:border-[#394f26] transition shadow-2xs active:scale-95 cursor-pointer disabled:opacity-50 flex items-center justify-center shrink-0"
            >
              {isDownloading ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#5a8b1a] dark:text-[#b4ee62]" />
              ) : downloadSuccess ? (
                <Check className="w-4 h-4 text-[#5a8b1a] dark:text-[#b4ee62]" />
              ) : (
                <Download className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
