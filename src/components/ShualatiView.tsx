import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Snowflake } from 'lucide-react';
import type { EffectiveLanguage } from '../services/settings';
import type { UserGoal } from '../services/goalsService';
import type { DayRecord } from '../types';
import { addDaysISO, getDayOfWeekFromISO, getTodayISO, getWeekRange } from '../lib/date';
import {
  DEFAULT_FREEZE_STORAGE_KEY,
  FreezeManager,
  type FreezeState,
} from '../lib/FreezeManager';
import { StreakEngine, type DayBoxClass } from '../lib/StreakEngine';
import { FlameIcon } from './placeholders/FlameIcon';
import { AshIcon } from './placeholders/AshIcon';
import { TwigsIcon } from './placeholders/TwigsIcon';
import { IceCubeIcon } from './placeholders/IceCubeIcon';
import { FrozenFlameIcon } from './placeholders/FrozenFlameIcon';
import { AppOnlyGate } from './AppOnlyGate';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface ShualatiViewProps {
  effectiveLanguage: EffectiveLanguage;
  isRTL: boolean;
  todayRecord?: DayRecord | null;
  historyRecords?: DayRecord[];
  userGoals?: UserGoal[];
}

const WEEKDAYS_BY_LANG: Record<EffectiveLanguage, string[]> = {
  ar: ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  fa: ['یک‌شنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه', 'شنبه'],
  ku: ['یەکشەممە', 'دووشەممە', 'سێشەممە', 'چوارشەممە', 'پێنجشەممە', 'هەینی', 'شەممە'],
  tk: ['یەکشەنبە', 'دوشەنبە', 'سیشەنبە', 'چارشەنبە', 'پەنشەنبە', 'آنا', 'شەنبە'],
};

/**
 * Production Shualati (Streaks) view driven directly by Akeel's nutrition goals, meal logs, StreakEngine, and FreezeManager.
 */
export const ShualatiView: React.FC<ShualatiViewProps> = ({
  effectiveLanguage,
  isRTL,
  todayRecord,
  historyRecords = [],
  userGoals = [],
}) => {
  const { isInstalled, isIOS, install } = usePWAInstall();
  const [todayISO, setTodayISO] = useState<string>(() => getTodayISO());
  const isEn = effectiveLanguage === 'en';
  const isTk = effectiveLanguage === 'tk';
  const streakLocale: 'ar' | 'en' = isEn ? 'en' : 'ar';

  const freezeManager = useMemo(() => new FreezeManager(DEFAULT_FREEZE_STORAGE_KEY), []);
  const [freezeState, setFreezeState] = useState<FreezeState>(() => freezeManager.loadState());
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayISO());
  const [isFreezePanelOpen, setIsFreezePanelOpen] = useState<boolean>(false);
  const [isExtinguishingBrief, setIsExtinguishingBrief] = useState<boolean>(false);

  const extinguishTimerRef = useRef<number | null>(null);
  const freezeControlRef = useRef<HTMLDivElement | null>(null);

  // Refresh todayISO on focus/visibility or minute tick so midnight rollovers never leave stale day states.
  useEffect(() => {
    const refreshToday = () => {
      const nextISO = getTodayISO();
      setTodayISO((prev) => (prev === nextISO ? prev : nextISO));
    };

    const handleVisibilityOrFocus = () => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        refreshToday();
      }
    };

    window.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    const intervalId = window.setInterval(refreshToday, 60_000);

    return () => {
      window.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (extinguishTimerRef.current !== null) {
        window.clearTimeout(extinguishTimerRef.current);
      }
    };
  }, []);

  // Close the freeze popover on outside pointer tap or Escape key.
  useEffect(() => {
    if (!isFreezePanelOpen) return;

    const handleOutsideClick = (event: PointerEvent) => {
      if (
        freezeControlRef.current &&
        event.target instanceof Node &&
        !freezeControlRef.current.contains(event.target)
      ) {
        setIsFreezePanelOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsFreezePanelOpen(false);
      }
    };

    document.addEventListener('pointerdown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isFreezePanelOpen]);

  const weekRange = useMemo(() => getWeekRange(todayISO), [todayISO]);

  // Keep selectedDate valid if the calendar rolls over at midnight.
  useEffect(() => {
    if (!weekRange.dates.includes(selectedDate)) {
      setSelectedDate(todayISO);
    }
  }, [selectedDate, todayISO, weekRange.dates]);

  // Derive daily completion map directly from Akeel's existing Goals List & meal records.
  const checksByDate = useMemo(() => {
    const recordMap = new Map<string, DayRecord>();
    for (const rec of historyRecords) {
      recordMap.set(rec.dateStr, rec);
    }
    if (todayRecord) {
      recordMap.set(todayRecord.dateStr, todayRecord);
    }
    return StreakEngine.buildMapFromNutritionData(weekRange.dates, userGoals, recordMap, todayISO);
  }, [historyRecords, todayISO, todayRecord, userGoals, weekRange.dates]);

  const streakResult = useMemo(
    () =>
      StreakEngine.computeStreak(
        checksByDate,
        todayISO,
        streakLocale,
        freezeState.frozenDates
      ),
    [freezeState.frozenDates, checksByDate, streakLocale, todayISO]
  );

  // Automatically grant the first Ice Cube freeze on the very first day a box turns into a flame.
  useEffect(() => {
    if (!isInstalled) return;
    if (streakResult.hasEverCompleted && !freezeState.firstFlameAwarded) {
      const { state, awardedNow } = freezeManager.awardOnFirstFlame(true);
      if (awardedNow) {
        setFreezeState(state);
      }
    }
  }, [freezeManager, freezeState.firstFlameAwarded, isInstalled, streakResult.hasEverCompleted]);

  const dayEvaluations = useMemo(() => {
    return weekRange.dates.map((dateISO) => {
      const dayChecks = checksByDate[dateISO] ?? [];
      const evalResult = StreakEngine.evaluateDay(
        dateISO,
        dayChecks,
        todayISO,
        freezeState.frozenDates
      );
      return {
        ...evalResult,
        dayOfWeek: getDayOfWeekFromISO(dateISO),
        dayNum: dateISO.split('-')[2] ?? '',
      };
    });
  }, [freezeState.frozenDates, checksByDate, todayISO, weekRange.dates]);

  const selectedEvaluation = useMemo(() => {
    return (
      dayEvaluations.find((d) => d.date === selectedDate) ??
      dayEvaluations.find((d) => d.date === todayISO) ??
      dayEvaluations[0]
    );
  }, [dayEvaluations, selectedDate, todayISO]);

  // Most recent failed (ash) unfrozen day in the current week eligible for freeze protection.
  const latestFailedUnfrozenDay = useMemo(() => {
    return [...dayEvaluations]
      .reverse()
      .find((d) => d.boxClass === 'day-box--failed' && !d.isFrozen);
  }, [dayEvaluations]);

  const yesterdayISO = addDaysISO(todayISO, -1);
  const weekdays = WEEKDAYS_BY_LANG[effectiveLanguage] || WEEKDAYS_BY_LANG.ar;

  const getRelativeDayLabel = (iso: string): string => {
    if (iso === todayISO) return isTk ? 'شو گۆن' : isEn ? 'Today' : 'اليوم';
    if (iso === yesterdayISO) return isTk ? 'دۆین' : isEn ? 'Yesterday' : 'أمس';
    const match = dayEvaluations.find((d) => d.date === iso);
    return match ? weekdays[match.dayOfWeek] ?? iso : iso;
  };

  const getBoxStatusDescription = (boxClass: DayBoxClass, isFrozen: boolean): string => {
    if (isFrozen) {
      return isTk
        ? 'بوز دوڭدورما بیلەن قورالدی'
        : isEn
        ? 'Protected by Ice Freeze'
        : 'محمي بمكعب التجميد';
    }
    switch (boxClass) {
      case 'day-box--active':
        return isTk
          ? 'آهلی ماقساتلار یەرینە یەتیریلدی'
          : isEn
          ? 'All goals completed'
          : 'اكتملت الأهداف';
      case 'day-box--failed':
        return isTk
          ? 'تاماملانمان قوتاردی'
          : isEn
          ? 'Ended incomplete'
          : 'انتهى اليوم دون إكمال';
      case 'day-box':
        return isTk
          ? 'دوام ئادیار'
          : isEn
          ? 'In progress'
          : 'أهداف قيد التنفيذ';
      case 'day-box--empty':
      default:
        return isTk
          ? 'ئەنتەک ایشجەڭلیک یوق'
          : isEn
          ? 'No activity logged'
          : 'لم يُسجّل شيء بعد';
    }
  };

  // Trigger brief extinguish-then-reignite animation when freeze protects a day
  const runExtinguishReignitePulse = () => {
    if (extinguishTimerRef.current !== null) {
      window.clearTimeout(extinguishTimerRef.current);
    }
    setIsExtinguishingBrief(true);
    extinguishTimerRef.current = window.setTimeout(() => {
      setIsExtinguishingBrief(false);
      extinguishTimerRef.current = null;
    }, 480);
  };

  // Consumes 1 freeze strictly for a failed (ash) day, updates #freeze-number immediately, and runs brief extinguish-then-return cycle.
  const handleUseFreezeOnDay = (targetDate: string) => {
    const targetEval = dayEvaluations.find((d) => d.date === targetDate);
    if (!targetEval || targetEval.boxClass !== 'day-box--failed' || targetEval.isFrozen) {
      return;
    }

    const { success, state } = freezeManager.useFreezeOnDay(targetDate);
    if (!success) return;

    setFreezeState(state);
    setSelectedDate(targetDate);
    setIsFreezePanelOpen(false);

    // [PART 4 HOOK]: Trigger SpiderWeb cobweb clearing animation or bypass check when freeze protects a day.
    runExtinguishReignitePulse();
  };

  // Freeze is strictly allowed ONLY on failed/ash days (day-box--failed).
  const canFreezeSelectedDay =
    Boolean(selectedEvaluation) &&
    selectedEvaluation.boxClass === 'day-box--failed' &&
    !selectedEvaluation.isFrozen &&
    freezeState.count > 0;

  const isCounterProtected = streakResult.isProtected || isExtinguishingBrief;

  const streakUnitLabel = isTk
    ? 'ایزیگیدەرلی آلاو!'
    : isEn
    ? streakResult.streakCount === 1
      ? 'consecutive flame!'
      : 'consecutive flames!'
    : 'شعلات متتابعة!';

  const heroInfo = useMemo(() => {
    if (isExtinguishingBrief) {
      return {
        title: isTk
          ? 'بوز قالقانی ایشجەڭلەشدیریلیار...'
          : isEn
          ? 'Shielding with Ice Freeze...'
          : 'جارٍ تفعيل درع التجميد...',
        subtitle: isTk
          ? 'بوز دوڭدورما زینجیریڭیزی قوراپ ساقلایارقا آلاو قیسقا واقتلیق سۆنیار.'
          : isEn
          ? 'The flame briefly dims while Ice Freeze protects your streak.'
          : 'تمر الشعلة بانطفاء مؤقت ثم تعود محمية بالتجميد.',
        glowBg:
          'radial-gradient(circle, rgba(56, 189, 248, 0.24) 0%, rgba(161, 161, 170, 0.14) 55%, transparent 74%)',
        icon: (
          <AshIcon className="w-24 h-24 opacity-80 scale-90 transition-all duration-300 drop-shadow-[0_6px_16px_rgba(56,189,248,0.28)]" />
        ),
        effectiveFlameClass: 'streak-icon--ash',
      };
    }

    if (streakResult.flameState === 'flame') {
      if (streakResult.isProtected) {
        return {
          title: isTk
            ? 'آلاو بوز دوڭدورما بیلەن قورالدی'
            : isEn
            ? 'Flame protected by Ice Freeze'
            : 'شعلتك محمية بالتجميد',
          subtitle: isTk
            ? 'دوڭدورما قوراغی سەبابلی زینجیریڭیز نول بولمان ساقلاندی.'
            : isEn
            ? 'Your streak stayed intact thanks to your freeze protection.'
            : 'تم الحفاظ على سلسلتك دون أن تعود للصفر بفضل التجميد.',
          glowBg:
            'radial-gradient(circle, rgba(56, 189, 248, 0.30) 0%, rgba(14, 165, 233, 0.12) 55%, transparent 76%)',
          icon: (
            <FrozenFlameIcon className="w-24 h-24 drop-shadow-[0_8px_22px_rgba(56,189,248,0.48)]" />
          ),
          effectiveFlameClass: streakResult.flameClass,
        };
      }

      return {
        title: isTk ? 'آلاویڭیز یانیار' : isEn ? 'Your flame is lit' : 'شعلتك متقدة',
        subtitle: isTk
          ? 'آلاو زینجیریڭیزی ئۆسدۆرمەک ئۆچین گۆندەلیک ماقساتلاریڭیزی یەرینە یەتیرمانی دوام ئادیڭ.'
          : isEn
          ? 'Keep completing your daily targets to grow your flame streak.'
          : 'واصل إتمام أهدافك اليومية للحفاظ على اشتعال سلسلتك.',
        glowBg:
          'radial-gradient(circle, rgba(251, 109, 16, 0.28) 0%, rgba(255, 183, 3, 0.08) 55%, transparent 74%)',
        icon: (
          <FlameIcon className="w-24 h-24 drop-shadow-[0_8px_22px_rgba(251,109,16,0.45)]" />
        ),
        effectiveFlameClass: streakResult.flameClass,
      };
    }

    if (streakResult.flameState === 'ash') {
      return {
        title: isTk
          ? 'آلاو ئۆچۆپ کۆلە ئۆورۆلدی'
          : isEn
          ? 'Flame extinguished into ash'
          : 'انطفأت الشعلة وتحولت إلى رماد',
        subtitle: isTk
          ? 'بیر گۆنی سیپدیرماق زینجیریڭیزی 0-ا دۆشۆردی. کۆل گۆنۆندە دوڭدورما اولانیڭ یا-دا دولی گۆن تاماملاڭ.'
          : isEn
          ? 'A missed day reset your streak to 0. Use a freeze on the ash day or complete a full day.'
          : 'عاد العدّاد إلى صفر بعد تفويت يوم دون إكمال.',
        glowBg:
          'radial-gradient(circle, rgba(161, 161, 170, 0.22) 0%, rgba(251, 146, 60, 0.06) 55%, transparent 74%)',
        icon: <AshIcon className="w-24 h-24 drop-shadow-[0_8px_16px_rgba(251,146,60,0.22)]" />,
        effectiveFlameClass: streakResult.flameClass,
      };
    }

    return {
      title: isTk
        ? 'اودونلار یاقیلماغا تایار'
        : isEn
        ? 'Twigs ready to spark'
        : 'حطبات جاهزة للاشتعال',
      subtitle: isTk
        ? 'ایلکینجی آلاویڭیزی یاقماق وە بوز دوڭدورما آلماق ئۆچین بیرینجی گۆنۆڭ آهلی ماقساتلارینی تاماملاڭ.'
        : isEn
        ? 'Complete all goals for your first day to ignite your flame and earn an Ice Freeze.'
        : 'أكمل أهداف أول يوم لتشتعل شعلتك الأولى وتحصل على مكعب تجميد.',
      glowBg:
        'radial-gradient(circle, rgba(163, 230, 53, 0.18) 0%, rgba(156, 102, 68, 0.1) 55%, transparent 74%)',
      icon: <TwigsIcon className="w-24 h-24 drop-shadow-[0_6px_14px_rgba(181,242,77,0.2)]" />,
      effectiveFlameClass: streakResult.flameClass,
    };
  }, [isEn, isTk, isExtinguishingBrief, streakResult.flameClass, streakResult.flameState, streakResult.isProtected]);

  const freezePanelTargetDay =
    selectedEvaluation &&
    selectedEvaluation.boxClass === 'day-box--failed' &&
    !selectedEvaluation.isFrozen
      ? selectedEvaluation
      : latestFailedUnfrozenDay;

  if (!isInstalled) {
    return (
      <div dir={isRTL ? 'rtl' : 'ltr'} className="flex-1 w-full flex flex-col pb-24">
        <header className="sticky top-0 z-30 safe-area-top bg-[#f3f7ec]/88 dark:bg-[#081205]/88 backdrop-blur-md border-b border-stone-200/80 dark:border-[#1c2818]">
          <div className="max-w-xl mx-auto px-4 h-14 flex items-center justify-center">
            <h1 className="text-base sm:text-lg font-black text-[#17250e] dark:text-[#f2f6eb] truncate">
              {isTk ? 'آلاولاریم' : isEn ? 'Shualati' : 'شعلاتي'}
            </h1>
          </div>
        </header>

        <AppOnlyGate
          feature="shualati"
          effectiveLanguage={effectiveLanguage}
          isRTL={isRTL}
          isIOS={isIOS}
          onInstallPWA={install}
        />
      </div>
    );
  }

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} className="flex-1 w-full flex flex-col">
      {/* Compact Sticky Top App Bar */}
      <header className="sticky top-0 z-30 safe-area-top bg-[#f3f7ec]/88 dark:bg-[#081205]/88 backdrop-blur-md border-b border-stone-200/80 dark:border-[#1c2818]">
        <div className="max-w-xl mx-auto px-4 h-14 grid grid-cols-3 items-center relative">
          <div aria-hidden="true" />

          <h1 className="justify-self-center text-base sm:text-lg font-black text-[#17250e] dark:text-[#f2f6eb] truncate">
            {isTk ? 'آلاولاریم' : isEn ? 'Shualati' : 'شعلاتي'}
          </h1>

          {/* Top Corner Ice Cube Freeze Counter (#freeze-counter / #freeze-number) — always visible even at 0 */}
          <div ref={freezeControlRef} className="justify-self-end relative">
            <button
              id="freeze-counter"
              type="button"
              onClick={() => setIsFreezePanelOpen((prev) => !prev)}
              aria-expanded={isFreezePanelOpen}
              aria-label={
                isTk
                  ? `دوڭدورما کوبلاری: ${freezeState.count}`
                  : isEn
                  ? `Freeze items: ${freezeState.count}`
                  : `رصيد التجميد: ${freezeState.count}`
              }
              className={`min-h-[40px] px-2.5 py-1 rounded-full flex items-center gap-1.5 border transition active:scale-95 cursor-pointer ${
                freezeState.count > 0
                  ? 'bg-sky-50/95 dark:bg-sky-950/60 border-sky-300/90 dark:border-sky-600/60 text-sky-900 dark:text-sky-100'
                  : 'bg-stone-100/90 dark:bg-[#141e13] border-stone-200 dark:border-[#243420] text-stone-500 dark:text-stone-400'
              }`}
            >
              <IceCubeIcon className="w-6 h-6 shrink-0" />
              <span
                id="freeze-number"
                className="font-mono font-black text-sm tabular-nums leading-none"
              >
                {freezeState.count}
              </span>
            </button>

            {/* Quick Freeze Usage Popover */}
            {isFreezePanelOpen && (
              <div
                className={`absolute top-12 ${
                  isRTL ? 'left-0' : 'right-0'
                } z-40 w-72 p-4 rounded-2xl bg-white dark:bg-[#111b10] border border-sky-200 dark:border-sky-800/70 shadow-xl space-y-3`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <IceCubeIcon className="w-6 h-6 shrink-0" />
                    <span className="text-sm font-extrabold text-[#17250e] dark:text-[#f2f6eb]">
                      {isTk ? 'بوز قالقانی' : isEn ? 'Ice Freeze Shield' : 'مكعبات التجميد'}
                    </span>
                  </div>
                  <span className="text-xs font-mono font-black px-2 py-0.5 rounded-lg bg-sky-100 dark:bg-sky-900/50 text-sky-800 dark:text-sky-200 tabular-nums">
                    {freezeState.count}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-stone-600 dark:text-[#9cb198]">
                  {isTk
                    ? 'آلاو زینجیریڭیزیڭ نولا دۆشمەزلیگی ئۆچین 1 دوڭدورمانی دیڭە کۆل (سیپدیریلان) گۆنۆندە اولانیڭ.'
                    : isEn
                    ? 'Use 1 freeze strictly on an ash (missed) day so your flame streak stays alive without resetting.'
                    : 'استخدم مكعب ثلج واحد على يوم رماد فائت فقط لحمايته ومنع عودة شعلتك إلى الصفر.'}
                </p>

                {/* [PART 4 HOOK]: Integrate SpiderWeb clearing action inside this freeze drawer in Part 4 */}

                {freezeState.count > 0 && freezePanelTargetDay ? (
                  <button
                    id="btn-popover-use-freeze"
                    type="button"
                    onClick={() => handleUseFreezeOnDay(freezePanelTargetDay.date)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Snowflake className="w-4 h-4 shrink-0" />
                    <span>
                      {isTk
                        ? `${getRelativeDayLabel(freezePanelTargetDay.date)} گۆنۆنۆ دوڭدور`
                        : isEn
                        ? `Freeze ${getRelativeDayLabel(freezePanelTargetDay.date)}`
                        : `تجميد ${getRelativeDayLabel(freezePanelTargetDay.date)} (1 ثلج)`}
                    </span>
                  </button>
                ) : (
                  <p className="text-[11px] font-semibold text-stone-400 dark:text-[#6f856c]">
                    {freezeState.count === 0
                      ? isTk
                        ? 'دوڭدورما کوبیڭیز قالمادی (0).'
                        : isEn
                        ? 'No freeze items left in your balance.'
                        : 'نفد رصيد مكعبات التجميد لديك (0).'
                      : isTk
                      ? 'حاضیر دوڭدورما ماتاچ کۆل گۆنی یوق.'
                      : isEn
                      ? 'No ash (missed) day currently needs freeze protection.'
                      : 'لا يوجد يوم رماد فائت يحتاج لتجميد حالياً.'}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-xl mx-auto p-3.5 sm:p-6 safe-area-nav-pb space-y-5">
        {/* Streak Counter Bar & Three-State / Frozen Emblem (.streak-counter--protected when Freeze protects streak) */}
        <section
          className={`streak-counter ${
            isCounterProtected ? 'streak-counter--protected' : ''
          } p-6 rounded-3xl bg-white/95 dark:bg-[#10190e] border border-stone-200/85 dark:border-[#1e2b1b] space-y-4 transition-all`}
        >
          <div className="flex flex-col items-center text-center space-y-3">
            {/* Hero emblem switched via state: Twigs | Flame | Ash | FrozenFlame */}
            <div
              className={`streak-icon ${heroInfo.effectiveFlameClass} ${
                isCounterProtected ? 'streak-icon--extinguish-reignite' : ''
              } w-32 h-32 rounded-full flex items-center justify-center transition-all`}
              style={{ background: heroInfo.glowBg }}
            >
              {heroInfo.icon}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-baseline justify-center gap-2">
                <span
                  id="shualati-streak-count"
                  className="streak-number text-5xl font-black font-mono tabular-nums text-[#17250e] dark:text-white leading-none"
                >
                  {streakResult.streakCount}
                </span>
                <span
                  className={`text-sm sm:text-base font-extrabold ${
                    isCounterProtected
                      ? 'text-sky-600 dark:text-sky-300'
                      : 'text-amber-600 dark:text-amber-300'
                  }`}
                >
                  {streakUnitLabel}
                </span>
              </div>

              <h2 className="text-lg font-extrabold text-[#17250e] dark:text-[#f2f6eb]">
                {heroInfo.title}
              </h2>
              <p className="text-xs sm:text-sm leading-relaxed text-stone-600 dark:text-[#9cb198] max-w-xs mx-auto">
                {heroInfo.subtitle}
              </p>
            </div>
          </div>
        </section>

        {/* Weekly Grid Boxes — Full day names always placed cleanly underneath every box */}
        <section className="px-2.5 py-4 sm:p-5 rounded-3xl bg-white/95 dark:bg-[#10190e] border border-stone-200/85 dark:border-[#1e2b1b] space-y-4">
          <div className="flex items-center justify-between px-1.5">
            <h3 className="text-xs font-bold text-stone-500 dark:text-[#8ea38b]">
              {isTk ? 'حاضیرکی هەپدە (7 گۆن)' : isEn ? 'Current Week (7 Days)' : 'الأسبوع الحالي (7 أيام)'}
            </h3>
            <span className="text-[11px] font-mono tabular-nums text-stone-400 dark:text-[#6f856c]">
              {weekRange.startDate}
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-1.5 items-start">
            {dayEvaluations.map((day) => {
              const weekdayName = weekdays[day.dayOfWeek] ?? '';
              const isSelected = day.date === selectedDate;
              const isToday = day.date === todayISO;
              const isActiveFlame = day.boxClass === 'day-box--active';
              const isFailed = day.boxClass === 'day-box--failed';
              const isFrozenProtected = day.isFrozen && !isActiveFlame;
              const isInProgress = day.boxClass === 'day-box' && !isFrozenProtected;

              return (
                <div key={day.date} className="flex flex-col items-center gap-1.5 min-w-0">
                  <button
                    id={`shualati-day-${day.date}`}
                    type="button"
                    onClick={() => setSelectedDate(day.date)}
                    aria-current={isToday ? 'date' : undefined}
                    className={`${day.boxClass} w-full min-h-[68px] sm:min-h-[76px] py-2 px-0.5 rounded-2xl flex flex-col items-center justify-center transition cursor-pointer relative ${
                      isToday ? 'border-[3px]' : 'border'
                    } ${
                      isActiveFlame
                        ? isToday
                          ? 'bg-amber-500/18 dark:bg-amber-500/22 border-amber-500 dark:border-amber-400 ring-2 ring-amber-400/25'
                          : isSelected
                          ? 'bg-amber-500/18 dark:bg-amber-500/20 border-amber-500 dark:border-amber-400'
                          : 'bg-amber-500/10 dark:bg-amber-500/12 border-amber-400/50 dark:border-amber-500/35'
                        : isFrozenProtected
                        ? isToday
                          ? 'bg-sky-500/18 dark:bg-sky-500/22 border-sky-500 dark:border-sky-400 ring-2 ring-sky-400/25'
                          : isSelected
                          ? 'bg-sky-500/18 dark:bg-sky-500/20 border-sky-500 dark:border-sky-400'
                          : 'bg-sky-500/10 dark:bg-sky-950/50 border-sky-300 dark:border-sky-700/70'
                        : isFailed
                        ? `opacity-50 bg-stone-100/70 dark:bg-[#121911] ${
                            isSelected
                              ? 'border-stone-400 dark:border-stone-500'
                              : 'border-stone-200/60 dark:border-[#1b2419]'
                          }`
                        : isInProgress
                        ? isToday
                          ? 'bg-[#e7f4cf] dark:bg-[#1b2c15] border-lime-600 dark:border-[#a3e635] ring-2 ring-lime-500/25 dark:ring-[#a3e635]/20'
                          : isSelected
                          ? 'bg-[#e7f4cf] dark:bg-[#1b2c15] border-lime-500 dark:border-[#a3e635]'
                          : 'bg-lime-50/70 dark:bg-[#142212] border-lime-300 dark:border-[#2e4826]'
                        : isToday
                        ? 'bg-lime-50/60 dark:bg-[#152212] border-lime-600/85 dark:border-[#a3e635]/85 ring-2 ring-lime-500/20 dark:ring-[#a3e635]/15'
                        : isSelected
                        ? 'bg-stone-100 dark:bg-[#172315] border-stone-400 dark:border-[#415c3a]'
                        : 'bg-transparent border-stone-200/70 dark:border-[#1b2618] hover:bg-stone-100/60 dark:hover:bg-[#142012]'
                    }`}
                  >
                    {isActiveFlame ? (
                      <FlameIcon className="w-9 h-9" />
                    ) : isFrozenProtected ? (
                      <FrozenFlameIcon className="w-9 h-9" />
                    ) : (
                      <span
                        className={`font-mono tabular-nums ${
                          isFailed
                            ? 'text-xs text-stone-400 dark:text-[#5d6c5b] opacity-65'
                            : isToday
                            ? 'text-sm font-black text-[#17250e] dark:text-white'
                            : 'text-sm font-bold text-[#17250e] dark:text-[#d5e3cf]'
                        }`}
                      >
                        {day.dayNum}
                      </span>
                    )}
                  </button>

                  {/* Full, untruncated weekday name positioned cleanly underneath every box */}
                  <span
                    className={`text-[9.5px] sm:text-[11px] leading-tight tracking-tight sm:tracking-normal whitespace-nowrap text-center ${
                      isToday
                        ? 'font-black text-[#17250e] dark:text-white'
                        : isFailed
                        ? 'font-medium text-stone-400 dark:text-[#60705d] opacity-70'
                        : isFrozenProtected
                        ? 'font-bold text-sky-700 dark:text-sky-300'
                        : isActiveFlame
                        ? 'font-bold text-[#17250e] dark:text-[#d9e7d4]'
                        : isSelected
                        ? 'font-bold text-[#17250e] dark:text-[#eef4e8]'
                        : 'font-semibold text-stone-500 dark:text-[#8ea38b]'
                    }`}
                  >
                    {weekdayName}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Selected Day Status + Single-Tap Freeze Protection Button (strictly for Ash/Failed days) */}
          {/* [PART 4 HOOK]: SpiderWeb static cobweb indicator & interactive recovery dialog will connect here in Part 4 */}
          {selectedEvaluation && (
            <div className="pt-3 border-t border-stone-100 dark:border-[#1c2818] space-y-2.5 px-1.5">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="font-bold text-[#17250e] dark:text-[#eef4e8]">
                  {getRelativeDayLabel(selectedEvaluation.date)}{' '}
                  <span className="font-mono font-normal text-stone-400 dark:text-[#788f75] tabular-nums">
                    ({selectedEvaluation.date})
                  </span>
                </span>
                <span
                  className={`font-semibold ${
                    selectedEvaluation.isFrozen
                      ? 'text-sky-600 dark:text-sky-300'
                      : 'text-stone-600 dark:text-[#9cb198]'
                  }`}
                >
                  {getBoxStatusDescription(selectedEvaluation.boxClass, selectedEvaluation.isFrozen)}
                </span>
              </div>

              {canFreezeSelectedDay && (
                <button
                  id="btn-freeze-selected-day"
                  type="button"
                  onClick={() => handleUseFreezeOnDay(selectedEvaluation.date)}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-sky-50 dark:bg-sky-950/50 hover:bg-sky-100 dark:hover:bg-sky-900/60 border border-sky-300/80 dark:border-sky-600/60 text-sky-900 dark:text-sky-100 text-xs font-extrabold flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <IceCubeIcon className="w-5 h-5 shrink-0" />
                  <span>
                    {isTk
                      ? `${getRelativeDayLabel(selectedEvaluation.date)} گۆنۆنۆ قوراماق ئۆچین 1 دوڭدورما اولان`
                      : isEn
                      ? `Use 1 Freeze to protect ${getRelativeDayLabel(selectedEvaluation.date)}`
                      : `استخدام تجميد واحد لحماية ${getRelativeDayLabel(selectedEvaluation.date)}`}
                  </span>
                </button>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
