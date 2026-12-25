import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { Calendar } from 'lucide-react';
import { HERO_SALAD_PLATE_DATA_URI, GOAL_BANNER_BG_DATA_URI } from '../assets/dishDataUris';
import { ProteinBicepIcon, CarbsWheatIcon, FatDropletIcon } from './MacroIcons';

interface DailySummaryCardProps {
  formattedDateLabel: string;
  totalCalories: number;
  labelTotalCalories: string;
  labelCaloriesUnit: string;
  isRTL: boolean;
  totalProtein?: number;
  totalCarbs?: number;
  totalFat?: number;
  labelProtein?: string;
  labelCarbs?: string;
  labelFat?: string;
  targetCalories?: number;
  targetProtein?: number;
  targetCarbs?: number;
  targetFat?: number;
  effectiveLanguage?: string;
  onOpenGoals?: () => void;
}

interface AnimatedMetrics {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

// Preserves the last rendered daily totals across view switches (e.g. Home -> Add Meal -> Home)
// so returning to Home smoothly fills from the previous progress instead of jumping instantly.
let lastPersistedMetrics: (AnimatedMetrics & { dateLabel: string }) | null = null;

const ANIMATION_DURATION_MS = 1500;
const MOUNT_SETTLE_DELAY_MS = 140;
// Matches easeOutQuad: 1 - (1 - t)^2 for a calm, steady, clearly visible progressive fill
const EASE_OUT_QUAD_CSS = 'cubic-bezier(0.25, 0.46, 0.45, 0.94)';

const MOTIVATIONAL_PHRASES: Record<'ar' | 'en' | 'fa' | 'ku' | 'tk', string[]> = {
  ar: [
    'ابدأ يومك بخطوة واثقة نحو هدفك',        // 1: 0%
    'بداية موفقة! كل خطوة تصنع فرقاً',         // 2: 1% - 14%
    'انطلاقة رائعة، واصل بخطوات ثابتة',         // 3: 15% - 29%
    'أحسنت! استمر في طريقك نحو هدفك',          // 4: 30% - 44%
    'نصف الطريق تقريباً، أداؤك رائع',          // 5: 45% - 59%
    'تقدّم رائع! أصبحت أقرب مما تتخيل',        // 6: 60% - 74%
    'اقتربت من القمة، تبقى القليل فقط',         // 7: 75% - 89%
    'أوشكت على الوصول! خطوة أخيرة للهدف',       // 8: 90% - 99%
    'إنجاز رائع! وصلت إلى هدفك اليومي',        // 9: 100% - 108%
    'تجاوزت الهدف قليلاً، التوازن غداً أجمل',   // 10: 109% - 120%
    'تجاوز واضح للهدف، توقف عن الإضافة اليوم',  // 11: 121% - 135%
    'تجاوز كبير للهدف، اكتفِ بما تناولته اليوم', // 12: 136% - 150%
    'تجاوز مرتفع جداً، اضبط حصصك الغذائية',      // 13: 151% - 175%
    'تنبيه: اقتربت من ضعف الحد اليومي المسموح',  // 14: 176% - 200%
    'تنبيه: تجاوزت ضعف الهدف، راجع نظامك الغذائي', // 15: > 200%
  ],
  en: [
    'Start your day smoothly toward your goal',
    'Great start! Every healthy choice counts',
    'Nice momentum, keep moving steadily',
    'Well done! Keep progressing toward your goal',
    'Nearly halfway there, awesome pacing',
    'Great progress! Closer than you think',
    'Almost at the summit, just a bit left',
    'So close! One final step to your goal',
    'Goal achieved! Right on target today',
    'Slightly over target, tomorrow brings balance',
    'Clear overshoot, avoid extra calories today',
    'Major overshoot, pause eating for today',
    'Very high surplus, tighten meal portions',
    'Alert: nearing double your daily calorie limit',
    'Alert: over double your goal, review your plan',
  ],
  fa: [
    'روزت را با گامی مطمئن به سوی هدف آغاز کن',
    'شروع خوبی است! هر انتخاب ارزشمند است',
    'حرکت عالی، با گام‌های استوار ادامه بده',
    'آفرین! در مسیر رسیدن به هدفت ادامه بده',
    'تقریباً به نیمه راه رسیدی، عالی پیش می‌روی',
    'پیشرفت فوق‌العاده! از آنچه فکر می‌کنی نزدیک‌تری',
    'به قله نزدیک شدی، تنها کمی باقی مانده',
    'خیلی نزدیکی! یک قدم دیگر تا هدفت',
    'دستاورد عالی! امروز به هدفت رسیدی',
    'کمی از هدف فراتر رفتی، تعادل فردا زیباست',
    'تجاوز واضح از هدف، امروز کالری اضافه نکن',
    'فراتر رفتن زیاد از هدف، امروز بسنده کن',
    'مازاد بسیار بالا، سهم وعده‌ها را کنترل کن',
    'هشدار: نزدیک به دو برابر سقف مجاز روزانه',
    'هشدار: بیش از دو برابر هدف، برنامه را بازبینی کن',
  ],
  ku: [
    'ڕۆژەکەت بە هەنگاوێکی دڵنیا بەرەو ئامانج دەست پێ بکە',
    'دەستپێکێکی باش! هەر هەنگاوێک گرنگە',
    'هەنگاوی نایاب، بەردەوام بە بە جێگیری',
    'ئافەرین! بەردەوام بە لەسەر ڕێگاکەت بەرەو ئامانج',
    'نزیکەی نیوەی ڕێگات بڕیوە، نایابە',
    'پێشکەوتنێکی زۆر باش! نزیکتری لەوەی بیری لێدەکەیتەوە',
    'نزیک بوویتەوە لە لووتکە، تەنها کەمێک ماوە',
    'زۆر نزیکی! تەنها هەنگاوێکی کۆتا ماوە',
    'سەرکەوتنێکی نایاب! ئەمڕۆ گەیشتیتە ئامانجەکەت',
    'کەمێک لە ئامانج تێپەڕیت، سبەی هاوسەنگی جوانترە',
    'تێپەڕاندنێکی ڕوون، ئەمڕۆ کالۆری زیاد مەکە',
    'تێپەڕاندنێکی گەورە، ئەمڕۆ خواردن ڕابگرە',
    'زیادەڕەوییەکی زۆر، بڕی خواردن کەم بکەرەوە',
    'ئاگاداری: نزیکیت لە دوو هێندەی سنووری ڕۆژانە',
    'ئاگاداری: زیاتر لە دوو هێندەی ئامانج، پلانەکەت چاک بکە',
  ],
  tk: [
    'گۆنۆڭیزی ماقساتاڭیزا تاراپ ایناملی آدیم بیلەن باشلاڭ',
    'قووی باشلانغیچ! هەر بیر ساغدین سایلاو مۆهۆمدیر',
    'آجاییپ بادالغا، دورنوقلی دوام ئادیڭ',
    'بەرەکەللا! ماقساتاڭیزا تاراپ ئۆڭە گیتمانی دوام ئادیڭ',
    'یاریم یولا قولایلادیڭیز، آجاییپ گیدیپ باریارسیڭیز',
    'اولو ئۆڭەگیدیشلیک! پیکیر ئادیشیڭیزدەنەم یاقین',
    'دەپە قولایلادیڭیز، دیڭە آزاجیق قالدی',
    'ئۆران یاقین! ماقساتاڭیزا سوڭقی بیر آدیم',
    'آجاییپ ئۆستۆنلیک! شو گۆنکی ماقساتاڭیزا یەتدیڭیز',
    'ماقساتدان ساحل گئچدیڭیز، ارتیر دئڭاگراملیق بولار',
    'ماقساتدان آچیق گئچیلدی، شو گۆن قوشماچا کالوری آلماڭ',
    'ماقساتدان ئەپ-اسلی گئچیلدی، شو گۆنلۆک اییمیتی بئس ئادیڭ',
    'آرتیقماچلیق ئۆران یوقاری، پایلاریڭیزی آزالدیڭ',
    'دویدوریش: گۆندەلیک چاگیڭ ایکی ئاسسەسینە قولایلاشدیڭیز',
    'دویدوریش: ماقساتدان ایکی ئاسسەسیندەن گئچدیڭیز، مئییلناماڭیزی بارلاڭ',
  ],
};

function getMotivationalPhrase(
  totalCalories: number,
  targetCalories: number,
  lang: string,
  isRTL: boolean
): string {
  const safeLang: 'ar' | 'en' | 'fa' | 'ku' | 'tk' =
    lang === 'en' || lang === 'fa' || lang === 'ku' || lang === 'tk' || lang === 'ar'
      ? lang
      : isRTL
      ? 'ar'
      : 'en';
  const list = MOTIVATIONAL_PHRASES[safeLang];

  if (!totalCalories || totalCalories <= 0) return list[0];
  const ratio = targetCalories > 0 ? totalCalories / targetCalories : 0;

  if (ratio < 0.15) return list[1];
  if (ratio < 0.30) return list[2];
  if (ratio < 0.45) return list[3];
  if (ratio < 0.60) return list[4];
  if (ratio < 0.75) return list[5];
  if (ratio < 0.90) return list[6];
  if (ratio < 1.00) return list[7];
  if (ratio <= 1.08) return list[8];
  if (ratio <= 1.20) return list[9];
  if (ratio <= 1.35) return list[10];
  if (ratio <= 1.50) return list[11];
  if (ratio <= 1.75) return list[12];
  if (ratio <= 2.00) return list[13];
  return list[14];
}

function getFittedCounterFontSize(
  formattedText: string,
  maxWidthPx: number,
  baseFontPx: number,
  minFontPx = 8.5
): number {
  let digits = 0;
  let punct = 0;
  for (let i = 0; i < formattedText.length; i++) {
    const ch = formattedText.charCodeAt(i);
    // ',' (44), '.' (46), space (32)
    if (ch === 44 || ch === 46 || ch === 32) {
      punct++;
    } else {
      digits++;
    }
  }
  const estimatedEmUnits = Math.max(1, digits * 0.65 + punct * 0.36);
  const fitted = Math.min(baseFontPx, maxWidthPx / estimatedEmUnits);
  return Math.max(minFontPx, Math.floor(fitted * 10) / 10);
}

function getFittedMacroFontSize(
  fullText: string,
  maxWidthPx: number,
  baseFontPx: number,
  minFontPx = 5.5
): number {
  let totalEm = 0;
  for (let i = 0; i < fullText.length; i++) {
    const ch = fullText.charCodeAt(i);
    if (ch === 32) {
      totalEm += 0.34;
    } else if (ch === 44 || ch === 46) {
      totalEm += 0.38;
    } else if (ch === 47) {
      totalEm += 0.56;
    } else if (ch === 0x063a) {
      totalEm += 0.68;
    } else {
      totalEm += 0.63;
    }
  }
  const emUnits = Math.max(1, totalEm);
  const rawFitted = Math.min(baseFontPx, maxWidthPx / emUnits);
  return Math.max(minFontPx, Math.floor(rawFitted * 10) / 10);
}


export const DailySummaryCard: React.FC<DailySummaryCardProps> = ({
  formattedDateLabel,
  totalCalories,
  labelCaloriesUnit,
  isRTL,
  totalProtein = 0,
  totalCarbs = 0,
  totalFat = 0,
  labelProtein = 'بروتين',
  labelCarbs = 'كربوهيدرات',
  labelFat = 'دهون',
  targetCalories = 2000,
  targetProtein = 100,
  targetCarbs = 150,
  targetFat = 70,
  effectiveLanguage = 'ar',
  onOpenGoals,
}) => {
  const safeTargetCalories = targetCalories > 0 ? targetCalories : 2000;
  const safeTargetProtein = targetProtein > 0 ? targetProtein : 100;
  const safeTargetCarbs = targetCarbs > 0 ? targetCarbs : 150;
  const safeTargetFat = targetFat > 0 ? targetFat : 70;

  const radius = 64;
  const circumference = 2 * Math.PI * radius;

  // Snapshot initial values once per mount from last persisted metrics
  const initialMountSnapshotRef = useRef<AnimatedMetrics>(
    lastPersistedMetrics && lastPersistedMetrics.dateLabel === formattedDateLabel
      ? {
          calories: lastPersistedMetrics.calories,
          protein: lastPersistedMetrics.protein,
          carbs: lastPersistedMetrics.carbs,
          fat: lastPersistedMetrics.fat,
        }
      : { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );

  const displayedRef = useRef<AnimatedMetrics>({ ...initialMountSnapshotRef.current });
  const hasInitializedDomRef = useRef<boolean>(false);
  const animFrameRef = useRef<number | null>(null);
  const delayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Direct DOM refs for 0-overhead GPU transitions and 0-re-render counter updates
  const circleRef = useRef<SVGCircleElement | null>(null);
  const proteinBarRef = useRef<HTMLDivElement | null>(null);
  const carbsBarRef = useRef<HTMLDivElement | null>(null);
  const fatBarRef = useRef<HTMLDivElement | null>(null);
  const calInnerRef = useRef<HTMLDivElement | null>(null);
  const macroColRef = useRef<HTMLDivElement | null>(null);
  const ringInnerWidthRef = useRef<number>(
    typeof window !== 'undefined' && window.innerWidth >= 640 ? 95 : 78
  );
  const macroColWidthRef = useRef<number>(
    typeof window !== 'undefined' && window.innerWidth >= 640 ? 165 : 102
  );
  const lastCalTextLenRef = useRef<number>(-1);
  const lastRemTextLenRef = useRef<number>(-1);
  const lastProLineLenRef = useRef<number>(-1);
  const lastCarbLineLenRef = useRef<number>(-1);
  const lastFatLineLenRef = useRef<number>(-1);
  const calTextRef = useRef<HTMLSpanElement | null>(null);
  const remTitleRef = useRef<HTMLSpanElement | null>(null);
  const remValueRef = useRef<HTMLSpanElement | null>(null);
  const proteinLineRef = useRef<HTMLSpanElement | null>(null);
  const carbsLineRef = useRef<HTMLSpanElement | null>(null);
  const fatLineRef = useRef<HTMLSpanElement | null>(null);
  const proteinTextRef = useRef<HTMLSpanElement | null>(null);
  const carbsTextRef = useRef<HTMLSpanElement | null>(null);
  const fatTextRef = useRef<HTMLSpanElement | null>(null);

  const prevTargetsRef = useRef({
    calories: safeTargetCalories,
    protein: safeTargetProtein,
    carbs: safeTargetCarbs,
    fat: safeTargetFat,
  });

  const writeVisualsImmediate = (vals: AnimatedMetrics) => {
    const calRatio = Math.min(1, Math.max(0, vals.calories / safeTargetCalories));
    const proRatio = Math.min(1, Math.max(0, vals.protein / safeTargetProtein));
    const carbRatio = Math.min(1, Math.max(0, vals.carbs / safeTargetCarbs));
    const fatRatio = Math.min(1, Math.max(0, vals.fat / safeTargetFat));

    if (circleRef.current) {
      circleRef.current.style.transition = 'none';
      circleRef.current.style.strokeDashoffset = String(circumference * (1 - calRatio));
    }
    if (proteinBarRef.current) {
      proteinBarRef.current.style.transition = 'none';
      proteinBarRef.current.style.transform = `scaleX(${proRatio})`;
    }
    if (carbsBarRef.current) {
      carbsBarRef.current.style.transition = 'none';
      carbsBarRef.current.style.transform = `scaleX(${carbRatio})`;
    }
    if (fatBarRef.current) {
      fatBarRef.current.style.transition = 'none';
      fatBarRef.current.style.transform = `scaleX(${fatRatio})`;
    }
  };

  const applyCounterTypography = (
    calStr: string,
    remStr: string,
    proStr: string,
    carbStr: string,
    fatStr: string,
    force = false
  ) => {
    const innerW = ringInnerWidthRef.current;
    const isSm = innerW >= 86;

    if (calTextRef.current && (force || lastCalTextLenRef.current !== calStr.length)) {
      lastCalTextLenRef.current = calStr.length;
      const safeRingWidth = Math.max(46, innerW - 10);
      const calBasePx = isSm ? 30 : 24;
      const fittedCalPx = getFittedCounterFontSize(calStr, safeRingWidth, calBasePx, 8.5);
      calTextRef.current.style.fontSize = `${fittedCalPx}px`;
    }

    if (remValueRef.current && (force || lastRemTextLenRef.current !== remStr.length)) {
      lastRemTextLenRef.current = remStr.length;
      const safeRemWidth = isSm ? 108 : 80;
      const remBasePx = isSm ? 36 : 24;
      const fittedRemPx = getFittedCounterFontSize(remStr, safeRemWidth, remBasePx, 12);
      remValueRef.current.style.fontSize = `${fittedRemPx}px`;
    }

    const colW = macroColWidthRef.current;
    const isSmMacro = colW >= 135;
    // Account for column horizontal padding, icon width, gap, and a small safety margin
    const safeMacroTextWidth = Math.max(52, colW - (isSmMacro ? 46 : 32));
    const macroBasePx = isSmMacro ? 14 : 12;
    const macroUnit = effectiveLanguage === 'ar' ? 'غ' : 'g';

    const fitMacroLine = (
      el: HTMLSpanElement | null,
      lenRef: React.MutableRefObject<number>,
      valStr: string,
      targetVal: number
    ) => {
      if (!el) return;
      const fullStr = `${valStr} / ${targetVal.toLocaleString('en-US')} ${macroUnit}`;
      if (force || lenRef.current !== fullStr.length) {
        lenRef.current = fullStr.length;
        const fontSizePx = getFittedMacroFontSize(
          fullStr,
          safeMacroTextWidth,
          macroBasePx,
          5.5
        );
        el.style.fontSize = `${fontSizePx}px`;
      }
    };

    fitMacroLine(proteinLineRef.current, lastProLineLenRef, proStr, safeTargetProtein);
    fitMacroLine(carbsLineRef.current, lastCarbLineLenRef, carbStr, safeTargetCarbs);
    fitMacroLine(fatLineRef.current, lastFatLineLenRef, fatStr, safeTargetFat);
  };

  const writeCounterTexts = (vals: AnimatedMetrics, forceTypography = false) => {
    const calInt = Math.round(vals.calories);
    const proInt = Math.round(vals.protein);
    const carbInt = Math.round(vals.carbs);
    const fatInt = Math.round(vals.fat);
    const remInt = safeTargetCalories - calInt;

    const calStr = calInt.toLocaleString('en-US');
    const remStr = Math.abs(remInt).toLocaleString('en-US');
    const proStr = proInt.toLocaleString('en-US');
    const carbStr = carbInt.toLocaleString('en-US');
    const fatStr = fatInt.toLocaleString('en-US');

    if (calTextRef.current) {
      calTextRef.current.textContent = calStr;
    }
    if (remTitleRef.current) {
      if (remInt >= 0) {
        remTitleRef.current.textContent =
          effectiveLanguage === 'fa'
            ? 'باقی‌مانده'
            : effectiveLanguage === 'ku'
            ? 'ماوە'
            : effectiveLanguage === 'tk'
            ? 'قالانی'
            : isRTL
            ? 'بقي لك'
            : 'Remaining';
      } else {
        remTitleRef.current.textContent =
          effectiveLanguage === 'fa'
            ? 'اضافه مصرف'
            : effectiveLanguage === 'ku'
            ? 'زیادەڕۆیی'
            : effectiveLanguage === 'tk'
            ? 'آرتیق'
            : isRTL
            ? 'تجاوزت'
            : 'Over by';
      }
    }
    if (remValueRef.current) {
      remValueRef.current.textContent = remStr;
    }
    if (proteinTextRef.current) {
      proteinTextRef.current.textContent = proStr;
    }
    if (carbsTextRef.current) {
      carbsTextRef.current.textContent = carbStr;
    }
    if (fatTextRef.current) {
      fatTextRef.current.textContent = fatStr;
    }

    applyCounterTypography(calStr, remStr, proStr, carbStr, fatStr, forceTypography);
  };

  // Keep inner ring and macro column widths synced across viewport resizes without forcing reflows during rAF
  useEffect(() => {
    const updateMeasuredWidths = () => {
      if (calInnerRef.current && calInnerRef.current.clientWidth > 0) {
        ringInnerWidthRef.current = calInnerRef.current.clientWidth;
      } else {
        ringInnerWidthRef.current = window.innerWidth >= 640 ? 95 : 78;
      }
      if (macroColRef.current && macroColRef.current.clientWidth > 0) {
        macroColWidthRef.current = macroColRef.current.clientWidth;
      } else {
        macroColWidthRef.current = window.innerWidth >= 640 ? 165 : 102;
      }
      const calStr = calTextRef.current?.textContent || '0';
      const remStr = remValueRef.current?.textContent || '0';
      const proStr = proteinTextRef.current?.textContent || '0';
      const carbStr = carbsTextRef.current?.textContent || '0';
      const fatStr = fatTextRef.current?.textContent || '0';
      applyCounterTypography(calStr, remStr, proStr, carbStr, fatStr, true);
    };

    updateMeasuredWidths();
    window.addEventListener('resize', updateMeasuredWidths);
    return () => window.removeEventListener('resize', updateMeasuredWidths);
  }, [safeTargetProtein, safeTargetCarbs, safeTargetFat, isRTL, effectiveLanguage]);

  // Before first paint, lock SVG circle & GPU bars to the previous snapshot so there is zero jump/flash
  useLayoutEffect(() => {
    if (calInnerRef.current && calInnerRef.current.clientWidth > 0) {
      ringInnerWidthRef.current = calInnerRef.current.clientWidth;
    }
    if (macroColRef.current && macroColRef.current.clientWidth > 0) {
      macroColWidthRef.current = macroColRef.current.clientWidth;
    }
    if (!hasInitializedDomRef.current) {
      hasInitializedDomRef.current = true;
      writeVisualsImmediate(displayedRef.current);
      writeCounterTexts(displayedRef.current, true);
    }
  });

  useEffect(() => {
    const target: AnimatedMetrics = {
      calories: Math.max(0, totalCalories || 0),
      protein: Math.max(0, totalProtein || 0),
      carbs: Math.max(0, totalCarbs || 0),
      fat: Math.max(0, totalFat || 0),
    };

    const start = { ...displayedRef.current };
    const hasChanged =
      Math.abs(target.calories - start.calories) > 0.01 ||
      Math.abs(target.protein - start.protein) > 0.01 ||
      Math.abs(target.carbs - start.carbs) > 0.01 ||
      Math.abs(target.fat - start.fat) > 0.01;

    const targetsChanged =
      prevTargetsRef.current.calories !== safeTargetCalories ||
      prevTargetsRef.current.protein !== safeTargetProtein ||
      prevTargetsRef.current.carbs !== safeTargetCarbs ||
      prevTargetsRef.current.fat !== safeTargetFat;
    prevTargetsRef.current = {
      calories: safeTargetCalories,
      protein: safeTargetProtein,
      carbs: safeTargetCarbs,
      fat: safeTargetFat,
    };

    if (!hasChanged) {
      if (targetsChanged) {
        if (circleRef.current) {
          circleRef.current.style.transition = `stroke-dashoffset 600ms ${EASE_OUT_QUAD_CSS}`;
          const calRatio = Math.min(1, Math.max(0, target.calories / safeTargetCalories));
          circleRef.current.style.strokeDashoffset = String(circumference * (1 - calRatio));
        }
        const barTransition = `transform 600ms ${EASE_OUT_QUAD_CSS}`;
        if (proteinBarRef.current) {
          proteinBarRef.current.style.transition = barTransition;
          proteinBarRef.current.style.transform = `scaleX(${Math.min(1, Math.max(0, target.protein / safeTargetProtein))})`;
        }
        if (carbsBarRef.current) {
          carbsBarRef.current.style.transition = barTransition;
          carbsBarRef.current.style.transform = `scaleX(${Math.min(1, Math.max(0, target.carbs / safeTargetCarbs))})`;
        }
        if (fatBarRef.current) {
          fatBarRef.current.style.transition = barTransition;
          fatBarRef.current.style.transform = `scaleX(${Math.min(1, Math.max(0, target.fat / safeTargetFat))})`;
        }
      } else {
        writeVisualsImmediate(target);
      }
      writeCounterTexts(target);
      lastPersistedMetrics = { ...target, dateLabel: formattedDateLabel };
      return;
    }

    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (delayTimerRef.current !== null) {
      clearTimeout(delayTimerRef.current);
      delayTimerRef.current = null;
    }

    // Re-enable smooth transition starting from exact current visual position
    const isFreshMountTransition =
      lastPersistedMetrics === null ||
      Math.abs(start.calories - initialMountSnapshotRef.current.calories) < 0.01;
    const settleDelay = isFreshMountTransition ? MOUNT_SETTLE_DELAY_MS : 0;

    const triggerSmoothFill = () => {
      // Ensure browser commits the initial frame before starting GPU transitions
      if (circleRef.current) {
        void circleRef.current.getBoundingClientRect();
        circleRef.current.style.transition = `stroke-dashoffset ${ANIMATION_DURATION_MS}ms ${EASE_OUT_QUAD_CSS}`;
        const calRatio = Math.min(1, Math.max(0, target.calories / safeTargetCalories));
        circleRef.current.style.strokeDashoffset = String(circumference * (1 - calRatio));
      }

      const barTransition = `transform ${ANIMATION_DURATION_MS}ms ${EASE_OUT_QUAD_CSS}`;
      if (proteinBarRef.current) {
        proteinBarRef.current.style.transition = barTransition;
        proteinBarRef.current.style.transform = `scaleX(${Math.min(1, Math.max(0, target.protein / safeTargetProtein))})`;
      }
      if (carbsBarRef.current) {
        carbsBarRef.current.style.transition = barTransition;
        carbsBarRef.current.style.transform = `scaleX(${Math.min(1, Math.max(0, target.carbs / safeTargetCarbs))})`;
      }
      if (fatBarRef.current) {
        fatBarRef.current.style.transition = barTransition;
        fatBarRef.current.style.transform = `scaleX(${Math.min(1, Math.max(0, target.fat / safeTargetFat))})`;
      }

      // Sync lightweight direct-DOM number counters (zero React re-renders!)
      const startTime = performance.now();
      let lastRoundedCal = -1;
      let lastRoundedPro = -1;
      let lastRoundedCarb = -1;
      let lastRoundedFat = -1;

      const tickNumbers = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / ANIMATION_DURATION_MS);
        // Exact easeOutQuad matching EASE_OUT_QUAD_CSS
        const eased = 1 - (1 - progress) * (1 - progress);

        const nextVals: AnimatedMetrics = {
          calories: start.calories + (target.calories - start.calories) * eased,
          protein: start.protein + (target.protein - start.protein) * eased,
          carbs: start.carbs + (target.carbs - start.carbs) * eased,
          fat: start.fat + (target.fat - start.fat) * eased,
        };
        displayedRef.current = nextVals;

        const rCal = Math.round(nextVals.calories);
        const rPro = Math.round(nextVals.protein);
        const rCarb = Math.round(nextVals.carbs);
        const rFat = Math.round(nextVals.fat);

        if (
          rCal !== lastRoundedCal ||
          rPro !== lastRoundedPro ||
          rCarb !== lastRoundedCarb ||
          rFat !== lastRoundedFat
        ) {
          lastRoundedCal = rCal;
          lastRoundedPro = rPro;
          lastRoundedCarb = rCarb;
          lastRoundedFat = rFat;
          writeCounterTexts(nextVals);
        }

        if (progress < 1) {
          animFrameRef.current = requestAnimationFrame(tickNumbers);
        } else {
          displayedRef.current = target;
          writeCounterTexts(target);
          lastPersistedMetrics = { ...target, dateLabel: formattedDateLabel };
          animFrameRef.current = null;
        }
      };

      animFrameRef.current = requestAnimationFrame(tickNumbers);
    };

    if (settleDelay > 0) {
      delayTimerRef.current = setTimeout(triggerSmoothFill, settleDelay);
    } else {
      animFrameRef.current = requestAnimationFrame(triggerSmoothFill);
    }

    return () => {
      if (delayTimerRef.current !== null) {
        clearTimeout(delayTimerRef.current);
        delayTimerRef.current = null;
      }
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      lastPersistedMetrics = { ...displayedRef.current, dateLabel: formattedDateLabel };
    };
  }, [
    totalCalories,
    totalProtein,
    totalCarbs,
    totalFat,
    safeTargetCalories,
    safeTargetProtein,
    safeTargetCarbs,
    safeTargetFat,
    formattedDateLabel,
    effectiveLanguage,
    isRTL,
    circumference,
  ]);

  return (
    <div className="space-y-3.5 sm:space-y-4">
      {/* Date Header: Aligned to Right matching the screenshot */}
      <div className="flex items-center justify-end px-1">
        <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-stone-600 dark:text-[#9fb39c]">
          <span>{formattedDateLabel}</span>
          <Calendar className="w-4 h-4 text-lime-600 dark:text-[#a3e635]" />
        </div>
      </div>

      {/* Hero Section: Plate on the LEFT (FLUSH TO SCREEN EDGE), Circle in the CENTER, Remaining on the RIGHT */}
      <div
        id="hero-calorie-section"
        className="relative -ml-4 sm:-ml-6 py-1 sm:py-2 bg-white/95 dark:bg-transparent border-0 shadow-none transition-colors overflow-hidden"
      >
        {/* Strictly LTR layout: Plate at x=0 screen edge, Circle center, Remaining on right */}
        <div className="flex items-center justify-between gap-1 sm:gap-2 w-full pr-4 sm:pr-6" dir="ltr">
          {/* 1. Gourmet Salad Plate Visual (TOUCHES EXACT LEFT SCREEN EDGE, ENLARGED) */}
          <div className="shrink-0 relative h-36 sm:h-44 md:h-48 w-32 sm:w-44 md:w-48 overflow-hidden flex items-center justify-start select-none">
            <img
              src={HERO_SALAD_PLATE_DATA_URI}
              loading="eager"
              decoding="sync"
              alt="Healthy Gourmet Salad with Grilled Chicken"
              className="h-full w-auto max-w-none object-cover object-left select-none pointer-events-none block [mask-image:linear-gradient(to_right,black_86%,transparent_100%)]"
            />
          </div>

          {/* 2. Circular Calorie Meter (IN THE CENTER) */}
          <div className="relative w-28 h-28 sm:w-34 sm:h-34 shrink-0 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 160 160">
              {/* Background Ring Track */}
              <circle
                cx="80"
                cy="80"
                r={radius}
                stroke="currentColor"
                strokeWidth="13"
                fill="transparent"
                className="text-stone-200/80 dark:text-[#182317]"
              />
              {/* Foreground GPU-Animated Progress Ring */}
              <circle
                ref={circleRef}
                cx="80"
                cy="80"
                r={radius}
                stroke="currentColor"
                strokeWidth="13"
                strokeDasharray={circumference}
                strokeLinecap="round"
                fill="transparent"
                className="text-lime-500 dark:text-[#a3e635]"
              />
            </svg>

            {/* Inner Ring Labels (constrained strictly inside the ring stroke clearance) */}
            <div
              ref={calInnerRef}
              className="absolute inset-[15%] rounded-full px-1.5 flex flex-col items-center justify-center text-center select-none pointer-events-none overflow-hidden"
              dir={isRTL ? 'rtl' : 'ltr'}
            >
              <span
                ref={calTextRef}
                id="today-total-calories"
                className="max-w-full whitespace-nowrap leading-none text-2xl sm:text-3xl font-black font-mono tracking-tight text-stone-900 dark:text-white tabular-nums"
              />
              <span className="max-w-full truncate text-[10px] sm:text-xs font-semibold text-stone-500 dark:text-[#9fb39c] mt-0.5 leading-tight">
                {effectiveLanguage === 'fa'
                  ? 'کالری'
                  : effectiveLanguage === 'ku'
                  ? 'کالۆری'
                  : effectiveLanguage === 'tk'
                  ? 'کالوری'
                  : isRTL
                  ? 'سعرة حرارية'
                  : 'Calories'}
              </span>
              <span
                className={`max-w-[84%] truncate font-medium text-stone-400 dark:text-[#768e73] mt-0.5 leading-tight tabular-nums ${
                  safeTargetCalories >= 10000
                    ? 'text-[8.5px] sm:text-[9.5px]'
                    : 'text-[10px] sm:text-[11px]'
                }`}
              >
                {effectiveLanguage === 'fa'
                  ? `از ${safeTargetCalories.toLocaleString('en-US')}`
                  : effectiveLanguage === 'ku'
                  ? `لە ${safeTargetCalories.toLocaleString('en-US')}`
                  : effectiveLanguage === 'tk'
                  ? `من ${safeTargetCalories.toLocaleString('en-US')}`
                  : isRTL
                  ? `من ${safeTargetCalories.toLocaleString('en-US')}`
                  : `of ${safeTargetCalories.toLocaleString('en-US')}`}
              </span>
            </div>
          </div>

          {/* 3. Remaining Calories Column (STRICTLY ON THE RIGHT) */}
          <div className="flex flex-col items-center justify-center text-center shrink-0 min-w-[72px] sm:min-w-[95px]" dir={isRTL ? 'rtl' : 'ltr'}>
            <span
              ref={remTitleRef}
              className="text-xs sm:text-sm font-bold text-stone-600 dark:text-[#9fb39c] whitespace-nowrap"
            />
            <span
              ref={remValueRef}
              className="text-2xl sm:text-4xl font-black font-mono tracking-tight text-lime-600 dark:text-[#a3e635] leading-tight whitespace-nowrap tabular-nums"
            />
            <span className="text-xs sm:text-sm font-bold text-stone-500 dark:text-[#9fb39c]">
              {labelCaloriesUnit}
            </span>
          </div>
        </div>
      </div>

      {/* Macronutrients Card: 3 columns with GPU-composited scaleX progress bars */}
      <div
        id="macronutrients-summary-card"
        onClick={onOpenGoals}
        className="p-3.5 sm:p-4 rounded-3xl bg-white/95 dark:bg-[#121811] border border-stone-200/90 dark:border-[#1d271a] shadow-xs cursor-pointer hover:border-lime-500/50 transition-colors"
        title={
          effectiveLanguage === 'ar'
            ? 'اضغط لتعديل أهداف الماكروز'
            : effectiveLanguage === 'fa'
            ? 'برای ویرایش اهداف درشت‌مغذی‌ها کلیک کنید'
            : effectiveLanguage === 'ku'
            ? 'دابگرە بۆ گۆڕینی ئامانجی ماکرۆکان'
            : effectiveLanguage === 'tk'
            ? 'ماقساتلاری ئۆیتگەتمەک ئۆچین باسیڭ'
            : 'Click to adjust goals'
        }
        dir={isRTL ? 'rtl' : 'ltr'}
      >
        <div className="grid grid-cols-3 divide-x divide-stone-100 dark:divide-[#1d271a] rtl:divide-x-reverse text-center">
          {/* Column 1 (Right): بروتين with green bicep icon */}
          <div ref={macroColRef} className="px-1 sm:px-2 space-y-1.5 min-w-0">
            <div className="flex items-center justify-center gap-1 sm:gap-1.5 min-w-0 min-h-[20px] text-xs sm:text-sm font-bold text-stone-800 dark:text-stone-100 font-mono tabular-nums overflow-hidden">
              <ProteinBicepIcon size={20} className="text-[#72a830] dark:text-[#afd570] w-4 h-4 sm:w-5 sm:h-5" />
              <span
                ref={proteinLineRef}
                className="whitespace-nowrap inline-block leading-none"
              >
                <span ref={proteinTextRef} /> / {safeTargetProtein.toLocaleString('en-US')} {effectiveLanguage === 'ar' ? 'غ' : 'g'}
              </span>
            </div>
            <span className="block text-[11px] sm:text-xs font-bold text-stone-500 dark:text-[#9fb39c] truncate">
              {labelProtein}
            </span>
            <div className="w-full h-1.5 rounded-full bg-stone-200/80 dark:bg-[#1a2318] overflow-hidden">
              <div
                ref={proteinBarRef}
                className={`w-full h-full rounded-full bg-[#72a830] dark:bg-[#afd570] will-change-transform ${isRTL ? 'origin-right' : 'origin-left'}`}
              />
            </div>
          </div>

          {/* Column 2 (Center): كربوهيدرات with golden wheat icon */}
          <div className="px-1 sm:px-2 space-y-1.5 min-w-0">
            <div className="flex items-center justify-center gap-1 sm:gap-1.5 min-w-0 min-h-[20px] text-xs sm:text-sm font-bold text-stone-800 dark:text-stone-100 font-mono tabular-nums overflow-hidden">
              <CarbsWheatIcon size={20} className="text-[#d99b1e] dark:text-[#f6c957] w-4 h-4 sm:w-5 sm:h-5" />
              <span
                ref={carbsLineRef}
                className="whitespace-nowrap inline-block leading-none"
              >
                <span ref={carbsTextRef} /> / {safeTargetCarbs.toLocaleString('en-US')} {effectiveLanguage === 'ar' ? 'غ' : 'g'}
              </span>
            </div>
            <span className="block text-[11px] sm:text-xs font-bold text-stone-500 dark:text-[#9fb39c] truncate">
              {labelCarbs}
            </span>
            <div className="w-full h-1.5 rounded-full bg-stone-200/80 dark:bg-[#1a2318] overflow-hidden">
              <div
                ref={carbsBarRef}
                className={`w-full h-full rounded-full bg-[#d99b1e] dark:bg-[#f6c957] will-change-transform ${isRTL ? 'origin-right' : 'origin-left'}`}
              />
            </div>
          </div>

          {/* Column 3 (Left): دهون with orange droplet icon */}
          <div className="px-1 sm:px-2 space-y-1.5 min-w-0">
            <div className="flex items-center justify-center gap-1 sm:gap-1.5 min-w-0 min-h-[20px] text-xs sm:text-sm font-bold text-stone-800 dark:text-stone-100 font-mono tabular-nums overflow-hidden">
              <FatDropletIcon size={20} className="text-[#d97228] dark:text-[#e88d4b] w-4 h-4 sm:w-5 sm:h-5" />
              <span
                ref={fatLineRef}
                className="whitespace-nowrap inline-block leading-none"
              >
                <span ref={fatTextRef} /> / {safeTargetFat.toLocaleString('en-US')} {effectiveLanguage === 'ar' ? 'غ' : 'g'}
              </span>
            </div>
            <span className="block text-[11px] sm:text-xs font-bold text-stone-500 dark:text-[#9fb39c] truncate">
              {labelFat}
            </span>
            <div className="w-full h-1.5 rounded-full bg-stone-200/80 dark:bg-[#1a2318] overflow-hidden">
              <div
                ref={fatBarRef}
                className={`w-full h-full rounded-full bg-[#d97228] dark:bg-[#e88d4b] will-change-transform ${isRTL ? 'origin-right' : 'origin-left'}`}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Motivational / Goal Progress Banner matching the exact illustrated capsule design */}
      <div
        id="motivational-goal-banner"
        dir="ltr"
        className="relative overflow-hidden rounded-[28px] sm:rounded-[34px] h-[60px] sm:h-[72px] border border-[#5a704c]/70 dark:border-[#4b5f40]/75 shadow-[inset_0_1px_1px_rgba(255,255,255,0.18),0_6px_18px_rgba(0,0,0,0.28)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.14),0_8px_24px_rgba(0,0,0,0.5)] flex items-center justify-center select-none"
      >
        <img
          src={GOAL_BANNER_BG_DATA_URI}
          alt=""
          aria-hidden="true"
          loading="eager"
          decoding="sync"
          onError={(e) => {
            if (!e.currentTarget.src.endsWith('/assets/images/goal-banner-bg.png')) {
              e.currentTarget.src = '/assets/images/goal-banner-bg.png';
            }
          }}
          className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-[28px] sm:rounded-[34px] pointer-events-none ring-1 ring-inset ring-white/10"
        />
        <span
          dir={isRTL ? 'rtl' : 'ltr'}
          className="relative z-10 px-11 sm:px-20 max-w-full truncate text-center text-[12px] sm:text-[14.5px] font-semibold tracking-normal text-[#eef3ea] drop-shadow-[0_1px_3px_rgba(0,0,0,0.65)] leading-snug transition-all duration-300"
        >
          {getMotivationalPhrase(totalCalories, safeTargetCalories, effectiveLanguage, isRTL)}
        </span>
      </div>
    </div>
  );
};
