import React, { useState, useEffect } from 'react';
import { Check, X } from 'lucide-react';
import { MicroConfettiBurst } from './MicroConfettiBurst';
import type { UserGoal } from '../services/goalsService';
import type { EffectiveLanguage } from '../services/settings';
import type { DayRecord } from '../types';

export interface EvaluatedGoal {
  goal: UserGoal;
  target: number;
  actual: number;
  unit: string;
  label: string;
  isAchieved: boolean;
}

interface MidnightGoalAuditModalProps {
  yesterdayRecord?: DayRecord | null;
  goals?: UserGoal[];
  customEvaluatedGoals?: EvaluatedGoal[];
  onComplete: () => void;
  effectiveLanguage?: EffectiveLanguage;
  isRTL?: boolean;
}

type Stage =
  | 'intro_question'
  | 'lets_check'
  | 'goals_eval'
  | 'goals_fading'
  | 'salute'
  | 'fade_out';

const AUDIT_COPY: Record<
  EffectiveLanguage,
  {
    skip: string;
    introQuestion: string;
    letsCheck: string;
    greatJob: string;
    keepGoing: string;
    tieMessage: string;
    caloriesUnit: string;
    proteinUnit: string;
    carbsUnit: string;
    fatUnit: string;
    caloriesLabel: string;
    proteinLabel: string;
    carbsLabel: string;
    fatLabel: string;
  }
> = {
  ar: {
    skip: 'تخطي',
    introQuestion: 'هل حققت أهدافك بالأمس؟',
    letsCheck: 'لنتحقق!',
    greatJob: 'أداء جميل!',
    keepGoing: 'الفشل ليس النهاية دوماً',
    tieMessage: 'اليوم سيكون أفضل من الأمس؟ أنت من ستقرر',
    caloriesUnit: 'سعرة حرارية',
    proteinUnit: 'g بروتين',
    carbsUnit: 'g كربوهيدرات',
    fatUnit: 'g دهون',
    caloriesLabel: 'السعرات الحرارية',
    proteinLabel: 'البروتين',
    carbsLabel: 'الكربوهيدرات',
    fatLabel: 'الدهون',
  },
  en: {
    skip: 'Skip',
    introQuestion: 'Did you hit your goals yesterday?',
    letsCheck: "Let's check!",
    greatJob: 'Great job!',
    keepGoing: 'A setback is never the end',
    tieMessage: 'Will today beat yesterday? You decide',
    caloriesUnit: 'kcal',
    proteinUnit: 'g protein',
    carbsUnit: 'g carbs',
    fatUnit: 'g fat',
    caloriesLabel: 'Calories',
    proteinLabel: 'Protein',
    carbsLabel: 'Carbs',
    fatLabel: 'Fat',
  },
  fa: {
    skip: 'رد شدن',
    introQuestion: 'آیا دیروز به اهداف خود رسیدید؟',
    letsCheck: 'بیایید بررسی کنیم!',
    greatJob: 'عملکرد عالی!',
    keepGoing: 'شکست هرگز پایان راه نیست',
    tieMessage: 'آیا امروز از دیروز بهتر خواهد بود؟ شما تصمیم می‌گیرید',
    caloriesUnit: 'کالری',
    proteinUnit: 'گرم پروتئین',
    carbsUnit: 'گرم کربوهیدرات',
    fatUnit: 'گرم چربی',
    caloriesLabel: 'کالری',
    proteinLabel: 'پروتئین',
    carbsLabel: 'کربوهیدرات',
    fatLabel: 'چربی',
  },
  ku: {
    skip: 'تێپەڕاندن',
    introQuestion: 'ئایا دوێنێ گەیشتیتە ئامانجەکانت؟',
    letsCheck: 'با بپشکنین!',
    greatJob: 'ئاستێکی نایاب!',
    keepGoing: 'شکست هەرگیز کۆتایی نییە',
    tieMessage: 'ئایا ئەمڕۆ لە دوێنێ باشتر دەبێت؟ تۆ بڕیار دەدەیت',
    caloriesUnit: 'کالۆری',
    proteinUnit: 'گم پڕۆتین',
    carbsUnit: 'گم کاربۆهیدرات',
    fatUnit: 'گم چەوری',
    caloriesLabel: 'کالۆری',
    proteinLabel: 'پڕۆتین',
    carbsLabel: 'کاربۆهیدرات',
    fatLabel: 'چەوری',
  },
  tk: {
    skip: 'گئچیر',
    introQuestion: 'دۆین ماقساتلاریڭیزا یەتدیڭیزمی؟',
    letsCheck: 'بارلالیڭ!',
    greatJob: 'آجاییپ نەتیجە!',
    keepGoing: 'شووسوزلیق هیچ واقت سوڭی دالدیر',
    tieMessage: 'شو گۆن دۆیندەن قووی بولارمی؟ مۆڭا سیز قارار بئریارسیڭیز',
    caloriesUnit: 'کالوری',
    proteinUnit: 'گم پروتئین',
    carbsUnit: 'گم کارب',
    fatUnit: 'گم یاغ',
    caloriesLabel: 'کالوری',
    proteinLabel: 'پروتئین',
    carbsLabel: 'کارب',
    fatLabel: 'یاغ',
  },
};

export const MidnightGoalAuditModal: React.FC<MidnightGoalAuditModalProps> = ({
  yesterdayRecord,
  goals = [],
  customEvaluatedGoals,
  onComplete,
  effectiveLanguage = 'ar',
  isRTL = true,
}) => {
  const copy = AUDIT_COPY[effectiveLanguage] || AUDIT_COPY.ar;
  const [stage, setStage] = useState<Stage>('intro_question');
  const [visibleGoalCount, setVisibleGoalCount] = useState<number>(0);
  const [goalCircleStates, setGoalCircleStates] = useState<Array<'hidden' | 'circle' | 'checked' | 'failed'>>([]);

  const onCompleteRef = React.useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const evaluatedGoals: EvaluatedGoal[] = React.useMemo(() => {
    if (customEvaluatedGoals && customEvaluatedGoals.length > 0) {
      return customEvaluatedGoals;
    }

    if (!yesterdayRecord) {
      return goals.map((g) => ({
        goal: g,
        target: g.targetValue,
        actual: 0,
        unit:
          g.type === 'calories'
            ? copy.caloriesUnit
            : g.type === 'protein'
            ? copy.proteinUnit
            : g.type === 'carbs'
            ? copy.carbsUnit
            : copy.fatUnit,
        label:
          g.type === 'calories'
            ? copy.caloriesLabel
            : g.type === 'protein'
            ? copy.proteinLabel
            : g.type === 'carbs'
            ? copy.carbsLabel
            : copy.fatLabel,
        isAchieved: false,
      }));
    }

    const actualCalories = yesterdayRecord.totalCalories || 0;
    let actualProtein = 0;
    let actualCarbs = 0;
    let actualFat = 0;

    const meals = yesterdayRecord.meals || { breakfast: [], lunch: [], dinner: [], snack: [] };
    const allMealItems = [
      ...(meals.breakfast || []),
      ...(meals.lunch || []),
      ...(meals.dinner || []),
      ...(meals.snack || []),
    ];

    for (const item of allMealItems) {
      if (item.nutrients) {
        actualProtein += item.nutrients.protein || 0;
        actualCarbs += item.nutrients.carbs || 0;
        actualFat += item.nutrients.fat || 0;
      }
    }

    return goals.map((g) => {
      let actual = 0;
      let unit = '';
      let label = '';
      let isAchieved = false;

      switch (g.type) {
        case 'calories':
          actual = actualCalories;
          unit = copy.caloriesUnit;
          label = copy.caloriesLabel;
          isAchieved = actual >= g.targetValue * 0.85 && actual <= g.targetValue * 1.15;
          break;
        case 'protein':
          actual = actualProtein;
          unit = copy.proteinUnit;
          label = copy.proteinLabel;
          isAchieved = actual >= g.targetValue;
          break;
        case 'carbs':
          actual = actualCarbs;
          unit = copy.carbsUnit;
          label = copy.carbsLabel;
          isAchieved = actual >= g.targetValue * 0.85;
          break;
        case 'fat':
          actual = actualFat;
          unit = copy.fatUnit;
          label = copy.fatLabel;
          isAchieved = actual >= g.targetValue * 0.85;
          break;
      }

      return {
        goal: g,
        target: g.targetValue,
        actual: Math.round(actual),
        unit,
        label,
        isAchieved,
      };
    });
  }, [yesterdayRecord, goals, customEvaluatedGoals, copy]);

  const finalSummaryMessage = React.useMemo(() => {
    if (evaluatedGoals.length === 0) {
      return copy.tieMessage;
    }
    const achievedCount = evaluatedGoals.filter((g) => g.isAchieved).length;
    const failedCount = evaluatedGoals.length - achievedCount;

    if (achievedCount > failedCount) {
      return copy.greatJob;
    } else if (failedCount > achievedCount) {
      return copy.keepGoing;
    } else {
      return copy.tieMessage;
    }
  }, [evaluatedGoals, copy]);

  useEffect(() => {
    const expectedTotalMs =
      2000 +
      1400 +
      (evaluatedGoals.length > 0 ? 350 + evaluatedGoals.length * 1700 + 900 : 600) +
      450 +
      2100 +
      600;

    const failsafeTimer = setTimeout(() => {
      onCompleteRef.current?.();
    }, Math.max(14000, expectedTotalMs + 3500));

    return () => {
      clearTimeout(failsafeTimer);
    };
  }, [evaluatedGoals.length]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCompleteRef.current?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    let isCancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const safeTimeout = (fn: () => void, ms: number) => {
      const id = setTimeout(() => {
        if (!isCancelled) fn();
      }, ms);
      timers.push(id);
      return id;
    };

    if (stage === 'intro_question') {
      safeTimeout(() => {
        setStage('lets_check');
      }, 2000);
    } else if (stage === 'lets_check') {
      safeTimeout(() => {
        setStage('goals_eval');
      }, 1400);
    } else if (stage === 'goals_eval') {
      if (evaluatedGoals.length === 0) {
        safeTimeout(() => {
          setStage('salute');
        }, 600);
        return () => {
          isCancelled = true;
          timers.forEach(clearTimeout);
        };
      }

      let currentIdx = 0;
      const initialStates = new Array(evaluatedGoals.length).fill('hidden');
      setGoalCircleStates(initialStates);

      const runGoalStep = () => {
        if (isCancelled) return;
        if (currentIdx >= evaluatedGoals.length) {
          safeTimeout(() => {
            setStage('goals_fading');
          }, 900);
          return;
        }

        const idx = currentIdx;
        setVisibleGoalCount(idx + 1);

        safeTimeout(() => {
          setGoalCircleStates((prev) => {
            const next = [...prev];
            next[idx] = 'circle';
            return next;
          });

          safeTimeout(() => {
            setGoalCircleStates((prev) => {
              const next = [...prev];
              next[idx] = evaluatedGoals[idx].isAchieved ? 'checked' : 'failed';
              return next;
            });

            currentIdx++;
            safeTimeout(runGoalStep, 800);
          }, 550);
        }, 350);
      };

      safeTimeout(runGoalStep, 350);
    } else if (stage === 'goals_fading') {
      safeTimeout(() => {
        setStage('salute');
      }, 450);
    } else if (stage === 'salute') {
      safeTimeout(() => {
        setStage('fade_out');
      }, 2100);
    } else if (stage === 'fade_out') {
      safeTimeout(() => {
        onCompleteRef.current?.();
      }, 600);
    }

    return () => {
      isCancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [stage, evaluatedGoals]);

  return (
    <div
      id="midnight-audit-screen"
      className={`fixed inset-0 z-50 flex items-center justify-center px-6 safe-area-modal-p overflow-hidden bg-gradient-to-b from-[#f3f7ec] via-[#ebf2df] to-[#e1ebd2] dark:from-[#0a1606] dark:via-[#0b1707] dark:to-[#071104] text-[#17250e] dark:text-[#f2f6eb] transition-opacity duration-700 select-none ${
        stage === 'fade_out' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      {/* Lightweight atmospheric botanical glow */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden isolate" aria-hidden="true">
        <div
          className="absolute -top-16 -right-12 w-56 h-56 rounded-full blur-xl transform-gpu opacity-75 dark:opacity-100"
          style={{
            background: 'radial-gradient(circle, rgba(163,230,53,0.16) 0%, rgba(163,230,53,0) 72%)',
          }}
        />
        <div
          className="absolute -bottom-16 -left-12 w-56 h-56 rounded-full blur-xl transform-gpu opacity-75 dark:opacity-100"
          style={{
            background: 'radial-gradient(circle, rgba(132,204,22,0.14) 0%, rgba(132,204,22,0) 72%)',
          }}
        />
      </div>

      <style>{`
        @keyframes slideInFromRightRTL {
          0% {
            opacity: 0;
            transform: translateX(45px);
          }
          100% {
            opacity: 1;
            transform: translateX(0);
          }
        }
        @keyframes slideInFromLeftLTR {
          0% {
            opacity: 0;
            transform: translateX(-45px);
          }
          100% {
            opacity: 1;
            transform: translateX(0);
          }
        }
        @keyframes fadeInOutScale {
          0% {
            opacity: 0;
            transform: scale(0.94);
          }
          20% {
            opacity: 1;
            transform: scale(1);
          }
          80% {
            opacity: 1;
            transform: scale(1);
          }
          100% {
            opacity: 0;
            transform: scale(0.98);
          }
        }
        @keyframes revealTopToBottom {
          0% {
            opacity: 0;
            clip-path: inset(0 0 100% 0);
            transform: translateY(-8px);
          }
          100% {
            opacity: 1;
            clip-path: inset(0 0 0 0);
            transform: translateY(0);
          }
        }
        @keyframes gentleShake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-4px); }
          40% { transform: translateX(4px); }
          60% { transform: translateX(-3px); }
          80% { transform: translateX(3px); }
        }
        .animate-gentle-shake {
          animation: gentleShake 0.4s ease-in-out;
        }
        @keyframes confettiBurst {
          0% {
            opacity: 1;
            transform: translate(0, 0) scale(0.6) rotate(var(--rot-start, 0deg));
          }
          40% {
            opacity: 1;
            transform: translate(var(--target-x), var(--target-y)) scale(1.1) rotate(var(--rot-end, 90deg));
          }
          75% {
            opacity: 0.9;
            transform: translate(calc(var(--target-x) * 1.2), var(--fall-y)) scale(0.9) rotate(var(--rot-end, 180deg));
          }
          100% {
            opacity: 0;
            transform: translate(calc(var(--target-x) * 1.3), calc(var(--fall-y) + 18px)) scale(0.5) rotate(calc(var(--rot-end, 180deg) + 45deg));
          }
        }
        .micro-confetti-piece {
          animation: confettiBurst 0.95s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .animate-reveal-top-down {
          animation: revealTopToBottom 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .animate-slide-in-rtl {
          animation: slideInFromRightRTL 0.7s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .animate-slide-in-ltr {
          animation: slideInFromLeftLTR 0.7s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .animate-fade-scale {
          animation: fadeInOutScale 1.6s ease-in-out forwards;
        }
        @keyframes fadeInSalute {
          0% {
            opacity: 0;
            transform: scale(0.92) translateY(8px);
          }
          100% {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }
        .animate-fade-salute {
          animation: fadeInSalute 0.45s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>

      {/* Top Skip Button */}
      <button
        id="btn-skip-audit"
        type="button"
        onClick={() => onCompleteRef.current?.()}
        className="absolute top-5 start-5 z-50 py-2 px-3.5 rounded-full bg-white/85 dark:bg-[#172410]/95 hover:bg-white dark:hover:bg-[#1f3116] text-[#3f572c] dark:text-[#d8e6c6] text-xs font-bold backdrop-blur-xs transition-all cursor-pointer flex items-center gap-1.5 active:scale-95 border border-[#c7d7b3] dark:border-[#3e5428] shadow-sm"
        title={copy.skip}
      >
        <span>{copy.skip}</span>
        <X className="w-3.5 h-3.5" />
      </button>

      {/* STAGE 1 */}
      {stage === 'intro_question' && (
        <div className={`relative z-10 text-center max-w-md ${isRTL ? 'animate-slide-in-rtl' : 'animate-slide-in-ltr'}`}>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-[#17250e] dark:text-[#f2f6eb] leading-snug">
            {copy.introQuestion}
          </h2>
        </div>
      )}

      {/* STAGE 2 */}
      {stage === 'lets_check' && (
        <div className="relative z-10 text-center max-w-md animate-fade-scale">
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-[#4b8511] dark:text-[#c7eb5d] tracking-tight">
            {copy.letsCheck}
          </h2>
        </div>
      )}

      {/* STAGE 3: User Goals List in center of screen with sequential animations */}
      {(stage === 'goals_eval' || stage === 'goals_fading') && (
        <div
          className={`relative z-10 w-full max-w-md space-y-4 transition-all duration-500 ease-in-out ${
            stage === 'goals_fading' ? 'opacity-0 -translate-y-2 scale-[0.98]' : 'opacity-100 translate-y-0 scale-100'
          }`}
        >
          <div className="space-y-3.5">
            {evaluatedGoals.map((eg, idx) => {
              const isVisible = idx < visibleGoalCount;
              const circleState = goalCircleStates[idx] || 'hidden';

              return (
                <div
                  key={eg.goal.id}
                  className={`p-4 rounded-[24px] bg-white/90 dark:bg-gradient-to-br dark:from-[#233617]/92 dark:via-[#15220e]/95 dark:to-[#101a0a]/96 border border-[#ccd9ba] dark:border-[#3c5128] shadow-[0_12px_28px_rgba(25,45,10,0.08)] dark:shadow-[0_14px_32px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(186,236,92,0.2)] flex items-center justify-between transition-all duration-300 ${
                    isVisible ? 'animate-reveal-top-down' : 'opacity-0 invisible'
                  }`}
                  style={{
                    visibility: isVisible ? 'visible' : 'hidden',
                  }}
                >
                  {/* Goal Text & Number */}
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-[#e6f2cf] dark:bg-[#223516] text-[#355415] dark:text-[#c7eb5d] font-mono font-bold text-xs flex items-center justify-center shrink-0 border border-[#bfd59a] dark:border-[#415a2a]">
                      {idx + 1}
                    </span>
                    <div>
                      <span className="text-sm sm:text-base font-bold text-[#17250e] dark:text-[#f2f6eb] block">
                        {idx + 1}. {eg.target.toLocaleString('en-US')} {eg.unit}
                      </span>
                    </div>
                  </div>

                  {/* Status Circle: empty -> chartreuse check (success) OR red cross with gentle shake (failed) */}
                  <div className="shrink-0 flex items-center justify-center">
                    {circleState === 'hidden' && (
                      <div className="w-7 h-7 rounded-full border-2 border-transparent" />
                    )}

                    {circleState === 'circle' && (
                      <div className="w-7 h-7 rounded-full border-2 border-[#a5bc88] dark:border-[#4b6731] animate-in zoom-in-50 duration-200" />
                    )}

                    {circleState === 'checked' && (
                      <div className="relative w-7 h-7 rounded-full bg-gradient-to-b from-[#d8f374] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/85 flex items-center justify-center shadow-[0_4px_14px_rgba(186,232,72,0.45)] animate-in zoom-in-75 duration-300">
                        <Check className="w-4 h-4 stroke-[3]" />
                        <MicroConfettiBurst />
                      </div>
                    )}

                    {circleState === 'failed' && (
                      <div className="w-7 h-7 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-md animate-gentle-shake">
                        <X className="w-4 h-4 stroke-[3]" />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* STAGE 4: Final Summary Message */}
      {(stage === 'salute' || stage === 'fade_out') && (
        <div className="relative z-10 text-center max-w-lg px-6 animate-fade-salute">
          <div className="p-6 sm:p-8 rounded-[28px] bg-white/90 dark:bg-gradient-to-br dark:from-[#233617]/95 dark:via-[#15220e]/95 dark:to-[#101a0a]/96 border border-[#ccd9ba] dark:border-[#3c5128] shadow-[0_20px_50px_rgba(25,45,10,0.12)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(186,236,92,0.22)]">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-black text-[#17250e] dark:text-[#f2f6eb] tracking-tight leading-snug">
              {finalSummaryMessage}
            </h2>
          </div>
        </div>
      )}
    </div>
  );
};
