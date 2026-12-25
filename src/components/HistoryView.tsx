import { useState, useEffect, useRef, useMemo, useCallback, memo } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  Flame,
  Info,
  Edit3,
  AlertCircle,
  AlertTriangle,
  Trash2,
  X,
} from 'lucide-react';
import type { DayRecord } from '../types';
import {
  getHistoryRecords,
  parseDateStr,
  formatCustomLocalizedDate,
  saveFullDayRecord,
  getTodayDateString,
  deleteDayRecord,
  restoreDeletedDayRecord,
} from '../services/db';
import { TRANSLATIONS, type EffectiveLanguage } from '../services/settings';
import { EditPastDateModal } from './EditPastDateModal';
import { AppLogo } from './AppLogo';

const HISTORY_PAGE_SIZE = 30;

interface HistoryViewProps {
  onBack: () => void;
  onHistoryUpdated?: () => void;
  initialHistory?: DayRecord[];
  effectiveLanguage?: EffectiveLanguage;
  isRTL?: boolean;
}

interface HistoryDayRowProps {
  record: DayRecord;
  isExpanded: boolean;
  effectiveLanguage: EffectiveLanguage;
  t: (typeof TRANSLATIONS)['ar'];
  onToggleExpand: (dateStr: string) => void;
  onEditRequest: (record: DayRecord) => void;
  onDeleteRequest: (record: DayRecord) => void;
}

const HistoryDayRow = memo(function HistoryDayRow({
  record,
  isExpanded,
  effectiveLanguage,
  t,
  onToggleExpand,
  onEditRequest,
  onDeleteRequest,
}: HistoryDayRowProps) {
  const localizedDateLabel = useMemo(
    () =>
      formatCustomLocalizedDate(parseDateStr(record.dateStr), effectiveLanguage)
        .formattedDateLabel,
    [record.dateStr, effectiveLanguage]
  );

  // Only compute category calorie sums when the card is actually expanded
  const categoryBreakdown = useMemo(() => {
    if (!isExpanded) return null;
    return {
      breakfast: Math.round(
        (record.meals.breakfast || []).reduce((s, i) => s + (i.calories || 0), 0)
      ),
      lunch: Math.round(
        (record.meals.lunch || []).reduce((s, i) => s + (i.calories || 0), 0)
      ),
      dinner: Math.round(
        (record.meals.dinner || []).reduce((s, i) => s + (i.calories || 0), 0)
      ),
      snack: Math.round(
        (record.meals.snack || []).reduce((s, i) => s + (i.calories || 0), 0)
      ),
    };
  }, [isExpanded, record.meals]);

  return (
    <div className="history-card-item border border-[#ccd9ba] dark:border-[#3a5026] rounded-[24px] overflow-hidden bg-white/88 dark:bg-gradient-to-br dark:from-[#223417]/92 dark:via-[#15210e]/95 dark:to-[#101a0a]/96 shadow-[0_10px_24px_rgba(32,52,18,0.05)] dark:shadow-[inset_0_1px_0_rgba(186,236,92,0.18),0_10px_28px_rgba(4,9,2,0.48)] transition">
      <button
        id={`btn-history-day-${record.dateStr}`}
        type="button"
        onClick={() => onToggleExpand(record.dateStr)}
        className="w-full p-4 flex items-center justify-between hover:bg-black/3 dark:hover:bg-white/3 transition cursor-pointer text-start"
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-[10px] bg-[#e6f2cf] dark:bg-[#233716] border border-[#c0d59d] dark:border-[#3f5929] flex items-center justify-center shrink-0">
            <Flame className="w-4 h-4 text-[#5b9b13] dark:text-[#b4ee62]" />
          </div>
          <span className="font-bold text-sm sm:text-base text-[#17250e] dark:text-[#f4f7ef]">
            {localizedDateLabel}:
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-full bg-[#e6f2cf] dark:bg-[#243817] border border-[#bfd59a] dark:border-[#415c29] font-bold text-xs sm:text-sm text-[#457b10] dark:text-[#bef264] font-mono">
            {Math.round(Math.max(0, record.totalCalories || 0)).toLocaleString('en-US')}{' '}
            {t.calories}
          </span>
          {isExpanded ? (
            <ChevronUp className="w-4 h-4 text-[#667757] dark:text-[#a2b095]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#667757] dark:text-[#a2b095]" />
          )}
        </div>
      </button>

      {isExpanded && categoryBreakdown && (
        <div className="p-4 pt-3 border-t border-[#d8e4c7] dark:border-[#2e401f] bg-[#f4f8ee]/80 dark:bg-[#111b0c]/75 space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-[#d8e4c7] dark:border-[#2c3d1e]">
            <span className="text-xs font-bold text-[#536643] dark:text-[#b4c1a6]">
              {t.loggedMealsBreakdown}
            </span>
            <div className="flex items-center gap-2">
              <button
                id={`btn-edit-history-${record.dateStr}`}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEditRequest(record);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold text-[#17250e] dark:text-[#eef3e6] bg-white dark:bg-[#1e2d15] hover:brightness-95 dark:hover:brightness-110 border border-[#c7d7b3] dark:border-[#3c5128] transition cursor-pointer shadow-2xs active:scale-95"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#558c16] dark:text-[#b4ee62]" />
                <span>
                  {effectiveLanguage === 'ar'
                    ? 'تعديل'
                    : effectiveLanguage === 'fa'
                    ? 'ویرایش'
                    : effectiveLanguage === 'ku'
                    ? 'دەستکاری'
                    : effectiveLanguage === 'tk'
                    ? 'ئۆیتگەت'
                    : 'Edit'}
                </span>
              </button>

              <button
                id={`btn-delete-history-${record.dateStr}`}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteRequest(record);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold text-red-600 dark:text-red-400 bg-white dark:bg-[#231515] hover:bg-red-50 dark:hover:bg-red-950/50 border border-red-200 dark:border-red-800/60 transition cursor-pointer shadow-2xs active:scale-95"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  {effectiveLanguage === 'ar'
                    ? 'حذف'
                    : effectiveLanguage === 'fa'
                    ? 'حذف'
                    : effectiveLanguage === 'ku'
                    ? 'سڕینەوە'
                    : effectiveLanguage === 'tk'
                    ? 'پوز'
                    : 'Delete'}
                </span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-[14px] bg-white dark:bg-[#172310] border border-[#c9d7b5] dark:border-[#324324] flex justify-between items-center">
              <span className="text-[#5d6e4e] dark:text-[#9ca890]">{t.breakfast}</span>
              <span className="font-mono font-bold text-[#17250e] dark:text-[#eef3e6]">
                {categoryBreakdown.breakfast.toLocaleString('en-US')} {t.calories}
              </span>
            </div>
            <div className="p-2.5 rounded-[14px] bg-white dark:bg-[#172310] border border-[#c9d7b5] dark:border-[#324324] flex justify-between items-center">
              <span className="text-[#5d6e4e] dark:text-[#9ca890]">{t.lunch}</span>
              <span className="font-mono font-bold text-[#17250e] dark:text-[#eef3e6]">
                {categoryBreakdown.lunch.toLocaleString('en-US')} {t.calories}
              </span>
            </div>
            <div className="p-2.5 rounded-[14px] bg-white dark:bg-[#172310] border border-[#c9d7b5] dark:border-[#324324] flex justify-between items-center">
              <span className="text-[#5d6e4e] dark:text-[#9ca890]">{t.dinner}</span>
              <span className="font-mono font-bold text-[#17250e] dark:text-[#eef3e6]">
                {categoryBreakdown.dinner.toLocaleString('en-US')} {t.calories}
              </span>
            </div>
            <div className="p-2.5 rounded-[14px] bg-white dark:bg-[#172310] border border-[#c9d7b5] dark:border-[#324324] flex justify-between items-center">
              <span className="text-[#5d6e4e] dark:text-[#9ca890]">{t.snack}</span>
              <span className="font-mono font-bold text-[#17250e] dark:text-[#eef3e6]">
                {categoryBreakdown.snack.toLocaleString('en-US')} {t.calories}
              </span>
            </div>
          </div>

          <div className="space-y-1.5 pt-1">
            {(['breakfast', 'lunch', 'dinner', 'snack'] as const).map((catKey) => {
              const items = record.meals[catKey] || [];
              if (items.length === 0) return null;
              return items.map((item, idx) => {
                const catLabel =
                  catKey === 'breakfast'
                    ? t.breakfast
                    : catKey === 'lunch'
                    ? t.lunch
                    : catKey === 'dinner'
                    ? t.dinner
                    : t.snack;
                return (
                  <div
                    key={item.id || `${catKey}-${idx}`}
                    className="text-xs p-2.5 rounded-[14px] bg-white dark:bg-[#172310] border border-[#c9d7b5] dark:border-[#324324] flex items-center justify-between text-[#17250e] dark:text-[#eef3e6]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1 pe-1">
                      {item.images && item.images.length > 0 && (
                        <img
                          src={item.images[0]}
                          alt={catLabel}
                          loading="lazy"
                          decoding="async"
                          className="w-8 h-8 rounded-lg object-cover border border-[#c7d7b3] dark:border-[#3c5128] shrink-0"
                        />
                      )}
                      <span className="truncate font-medium">
                        {catLabel}
                        {item.notes ? ` (${item.notes})` : ''}
                      </span>
                    </div>
                    <span className="font-mono font-bold text-[#4b8511] dark:text-[#b4ee62] shrink-0">
                      {Math.round(Math.max(0, item.calories || 0)).toLocaleString('en-US')}{' '}
                      {t.calories}
                    </span>
                  </div>
                );
              });
            })}
          </div>
        </div>
      )}
    </div>
  );
});

export function HistoryView({
  onHistoryUpdated,
  initialHistory,
  effectiveLanguage = 'ar',
  isRTL = true,
}: HistoryViewProps) {
  const [history, setHistory] = useState<DayRecord[]>(() => {
    if (Array.isArray(initialHistory) && initialHistory.length > 0) {
      const todayStr = getTodayDateString();
      return initialHistory.filter((r) => r.dateStr < todayStr);
    }
    return [];
  });
  const [loading, setLoading] = useState<boolean>(
    !(Array.isArray(initialHistory) && initialHistory.length > 0)
  );
  const [expandedDate, setExpandedDate] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState<number>(HISTORY_PAGE_SIZE);
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);

  // States for past date editing & confirmation dialogs
  const [pendingEditRecord, setPendingEditRecord] = useState<DayRecord | null>(null);
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [editingRecord, setEditingRecord] = useState<DayRecord | null>(null);

  // States for past date deletion flow (2-step confirmation)
  const [deletingRecord, setDeletingRecord] = useState<DayRecord | null>(null);
  const [deleteStep, setDeleteStep] = useState<1 | 2>(1);
  const [deleteCountdown, setDeleteCountdown] = useState<number>(5);

  // States for bottom floating undo snackbar
  const [undoDeletedRecord, setUndoDeletedRecord] = useState<DayRecord | null>(null);
  const [showUndoSnackbar, setShowUndoSnackbar] = useState<boolean>(false);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  const t = TRANSLATIONS[effectiveLanguage] || TRANSLATIONS.ar;

  useEffect(() => {
    let active = true;
    async function load(forceRefresh = false) {
      try {
        const records = await getHistoryRecords(forceRefresh);
        if (!active) return;
        const todayStr = getTodayDateString();
        const pastOnly = records.filter((r) => r.dateStr < todayStr);
        setHistory(pastOnly);
      } catch (e) {
        console.error('Failed to load history', e);
      } finally {
        if (active) setLoading(false);
      }
    }
    load(false);
    const handleBackupRestored = () => {
      setVisibleCount(HISTORY_PAGE_SIZE);
      void load(true);
    };
    window.addEventListener('akeel_backup_restored', handleBackupRestored);
    return () => {
      active = false;
      window.removeEventListener('akeel_backup_restored', handleBackupRestored);
    };
  }, []);

  // Automatically load more days progressively as user scrolls down
  useEffect(() => {
    if (loading || visibleCount >= history.length) return;
    const sentinel = loadMoreSentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((prev) => Math.min(history.length, prev + HISTORY_PAGE_SIZE));
        }
      },
      { rootMargin: '250px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [loading, visibleCount, history.length]);

  const visibleHistory = useMemo(
    () => history.slice(0, visibleCount),
    [history, visibleCount]
  );

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    if (deletingRecord && deleteStep === 2) {
      setDeleteCountdown(5);
      timer = setInterval(() => {
        setDeleteCountdown((prev) => {
          if (prev <= 1) {
            if (timer) clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [deletingRecord, deleteStep]);

  useEffect(() => {
    if (showUndoSnackbar) {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      undoTimerRef.current = setTimeout(() => {
        setShowUndoSnackbar(false);
        setUndoDeletedRecord(null);
      }, 6000);
    }
    return () => {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    };
  }, [showUndoSnackbar]);

  const toggleExpand = useCallback((dateStr: string) => {
    setExpandedDate((prev) => (prev === dateStr ? null : dateStr));
  }, []);

  const handleStartEditRequest = useCallback((record: DayRecord) => {
    const skipConfirm =
      typeof window !== 'undefined' &&
      localStorage.getItem('akeel_skip_past_date_edit_confirm') === 'true';

    if (skipConfirm) {
      setEditingRecord(record);
    } else {
      setPendingEditRecord(record);
      setDontShowAgain(false);
    }
  }, []);

  const handleProceedToEdit = () => {
    if (dontShowAgain && typeof window !== 'undefined') {
      localStorage.setItem('akeel_skip_past_date_edit_confirm', 'true');
    }
    if (pendingEditRecord) {
      setEditingRecord(pendingEditRecord);
    }
    setPendingEditRecord(null);
  };

  const handleSaveEditedDay = async (updatedRecord: DayRecord, removedItemIds: string[]) => {
    await saveFullDayRecord(updatedRecord.dateStr, updatedRecord.meals, removedItemIds);
    setHistory((prev) =>
      prev.map((r) => (r.dateStr === updatedRecord.dateStr ? updatedRecord : r))
    );
    if (onHistoryUpdated) {
      onHistoryUpdated();
    }
  };

  const handleStartDelete = useCallback((record: DayRecord) => {
    setDeletingRecord(record);
    setDeleteStep(1);
  }, []);

  const handleConfirmDeleteStep1 = () => {
    setDeleteStep(2);
    setDeleteCountdown(5);
  };

  const handleCancelDelete = () => {
    setDeletingRecord(null);
    setDeleteStep(1);
    setDeleteCountdown(5);
  };

  const handleFinalDelete = async () => {
    if (!deletingRecord) return;
    const targetRecord = deletingRecord;

    setDeletingRecord(null);
    setDeleteStep(1);
    setDeleteCountdown(5);

    setHistory((prev) => prev.filter((r) => r.dateStr !== targetRecord.dateStr));
    await deleteDayRecord(targetRecord.dateStr);

    if (onHistoryUpdated) {
      onHistoryUpdated();
    }

    setUndoDeletedRecord(targetRecord);
    setShowUndoSnackbar(true);
  };

  const handleUndoDelete = async () => {
    if (!undoDeletedRecord) return;
    const recordToRestore = undoDeletedRecord;

    setShowUndoSnackbar(false);
    setUndoDeletedRecord(null);

    await restoreDeletedDayRecord(recordToRestore);

    setHistory((prev) => {
      const exists = prev.some((r) => r.dateStr === recordToRestore.dateStr);
      if (exists) return prev;
      return [...prev, recordToRestore].sort((a, b) => (a.dateStr < b.dateStr ? 1 : -1));
    });

    if (onHistoryUpdated) {
      onHistoryUpdated();
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartYRef.current === null) return;
    const endY = e.changedTouches[0].clientY;
    const deltaY = endY - touchStartYRef.current;
    touchStartYRef.current = null;
    if (deltaY > 35) {
      setShowUndoSnackbar(false);
      setUndoDeletedRecord(null);
    }
  };

  return (
    <div
      id="history-full-screen"
      className="relative min-h-screen w-full overflow-x-hidden flex flex-col font-sans bg-gradient-to-b from-[#f3f7ec] via-[#ebf2df] to-[#e1ebd2] dark:from-[#0a1606] dark:via-[#0b1707] dark:to-[#071104] text-[#17250e] dark:text-[#f2f6eb] transition-colors"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      {/* Lightweight GPU-isolated atmospheric glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden isolate"
      >
        <div
          className="absolute -top-6 -left-8 w-52 h-52 rounded-full blur-xl transform-gpu opacity-70 dark:opacity-90"
          style={{
            background:
              'radial-gradient(circle, rgba(146, 214, 58, 0.3) 0%, rgba(122, 188, 42, 0.12) 50%, transparent 74%)',
          }}
        />
        <div
          className="absolute top-[42%] -right-10 w-48 h-48 rounded-full blur-xl transform-gpu opacity-60 dark:opacity-80"
          style={{
            background:
              'radial-gradient(circle, rgba(114, 176, 40, 0.22) 0%, rgba(86, 140, 26, 0.08) 52%, transparent 74%)',
          }}
        />
      </div>

      {/* Top Glass Header */}
      <header className="sticky top-0 z-30 safe-area-top bg-[#f3f7ec]/85 dark:bg-[#0a1606]/85 backdrop-blur-md border-b border-[#ccd9ba]/80 dark:border-[#2a3b1d]">
        <div className="max-w-xl mx-auto px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[12px] bg-[#e6f2cf] dark:bg-[#1e2f16] border border-[#c0d59d] dark:border-[#3e5428] flex items-center justify-center text-[#558c16] dark:text-[#b4ee62]">
              <Calendar className="w-4 h-4" />
            </div>
            <h1 className="text-lg font-extrabold text-[#17250e] dark:text-[#f4f7ef]">
              {effectiveLanguage === 'ar'
                ? 'سجلي'
                : effectiveLanguage === 'fa'
                ? 'تاریخچه من'
                : effectiveLanguage === 'ku'
                ? 'تۆمارەکانم'
                : effectiveLanguage === 'tk'
                ? 'تاریحیم'
                : t.historyLog}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0" dir="ltr">
            <AppLogo size={38} />
            <span className="font-extrabold text-xl sm:text-2xl tracking-tight text-[#17250e] dark:text-[#f2f6eb] font-sans">
              Akeel
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-xl w-full mx-auto p-4 sm:p-6 space-y-4 safe-area-main-pb">
        {/* Header Summary Card */}
        <div className="p-4 sm:p-5 rounded-[24px] bg-white/88 dark:bg-gradient-to-br dark:from-[#233617]/92 dark:to-[#121d0c]/95 border border-[#ccd9ba] dark:border-[#3a5026] shadow-[0_10px_24px_rgba(32,52,18,0.05)] dark:shadow-[inset_0_1px_0_rgba(186,236,92,0.2),0_10px_26px_rgba(4,9,2,0.45)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-[14px] bg-[#e6f2cf] dark:bg-[#223516] border border-[#c0d59d] dark:border-[#415c29] text-[#558c16] dark:text-[#b4ee62] flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-sm sm:text-base text-[#17250e] dark:text-[#f4f7ef]">
                {t.historyLog}
              </h2>
              <p className="text-xs text-[#5d6e4e] dark:text-[#96a388]">{t.historySub}</p>
            </div>
          </div>
          <div className="text-xs font-bold px-3 py-1 rounded-full bg-[#e6f2cf] dark:bg-[#243817] text-[#457b10] dark:text-[#bef264] border border-[#bfd59a] dark:border-[#415c29] shrink-0">
            {history.length}{' '}
            {effectiveLanguage === 'ar'
              ? 'أيام مسجلة'
              : effectiveLanguage === 'fa'
              ? 'روز ثبت‌شده'
              : effectiveLanguage === 'ku'
              ? 'ڕۆژی تۆمارکراو'
              : effectiveLanguage === 'tk'
              ? 'یازیلان گۆن'
              : 'logged days'}
          </div>
        </div>

        {/* History List */}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center space-y-3">
            <div className="w-8 h-8 border-3 border-[#c7d7b3] dark:border-[#3b5028] border-t-[#558c16] dark:border-t-[#b4ee62] rounded-full animate-spin" />
            <span className="text-sm font-medium text-[#5d6e4e] dark:text-[#a2af95]">
              {t.loadingHistory}
            </span>
          </div>
        ) : history.length === 0 ? (
          <div className="py-16 text-center space-y-3 bg-white/88 dark:bg-gradient-to-br dark:from-[#213316]/92 dark:to-[#121c0c]/96 rounded-[26px] border border-[#ccd9ba] dark:border-[#394e26] p-8 shadow-[0_12px_28px_rgba(32,52,18,0.06)] dark:shadow-[inset_0_1px_0_rgba(186,236,92,0.18),0_14px_34px_rgba(4,9,2,0.48)]">
            <div className="w-14 h-14 rounded-[18px] bg-[#e6f2cf] dark:bg-[#1f3016] border border-[#c0d59d] dark:border-[#3e5428] text-[#558c16] dark:text-[#b4ee62] mx-auto flex items-center justify-center">
              <Info className="w-7 h-7 stroke-[1.7]" />
            </div>
            <p className="text-base font-bold text-[#17250e] dark:text-[#f4f7ef]">{t.noHistoryData}</p>
            <p className="text-xs sm:text-sm text-[#5d6e4e] dark:text-[#98a48c] max-w-sm mx-auto leading-relaxed">
              {t.historyArchiveNotice}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleHistory.map((record) => (
              <HistoryDayRow
                key={record.dateStr}
                record={record}
                isExpanded={expandedDate === record.dateStr}
                effectiveLanguage={effectiveLanguage}
                t={t}
                onToggleExpand={toggleExpand}
                onEditRequest={handleStartEditRequest}
                onDeleteRequest={handleStartDelete}
              />
            ))}

            {visibleCount < history.length && (
              <div ref={loadMoreSentinelRef} className="pt-2 pb-4 flex justify-center">
                <button
                  id="btn-load-more-history"
                  type="button"
                  onClick={() =>
                    setVisibleCount((prev) => Math.min(history.length, prev + HISTORY_PAGE_SIZE))
                  }
                  className="px-5 py-2 rounded-full text-xs font-bold text-[#3f572c] dark:text-[#d8e6c6] bg-white/85 dark:bg-[#192812]/90 border border-[#c7d7b3] dark:border-[#3c5128] hover:brightness-95 transition cursor-pointer"
                >
                  {effectiveLanguage === 'ar'
                    ? `عرض المزيد (${history.length - visibleCount})`
                    : effectiveLanguage === 'fa'
                    ? `نمایش بیشتر (${history.length - visibleCount})`
                    : effectiveLanguage === 'ku'
                    ? `زیاتر پیشان بدە (${history.length - visibleCount})`
                    : effectiveLanguage === 'tk'
                    ? `هاس کۆپ گۆرکەز (${history.length - visibleCount})`
                    : `Show more (${history.length - visibleCount})`}
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Confirmation Modal before editing a past date */}
      {pendingEditRecord && (
        <div
          id="confirm-edit-past-date-backdrop"
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
          onClick={() => setPendingEditRecord(null)}
        >
          <div
            id="confirm-edit-past-date-card"
            className="w-full max-w-sm bg-[#f7faf2] dark:bg-gradient-to-b dark:from-[#1d2c14] dark:to-[#101a0a] rounded-[26px] p-5 border border-[#c7d7b3] dark:border-[#3c5128] shadow-2xl space-y-4 text-[#17250e] dark:text-[#f2f6eb]"
            onClick={(e) => e.stopPropagation()}
            dir={isRTL ? 'rtl' : 'ltr'}
          >
            <div className="flex items-center gap-2.5 text-amber-600 dark:text-amber-400">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <h4 className="font-bold text-sm sm:text-base">
                {effectiveLanguage === 'ar'
                  ? 'تعديل تاريخ سابق'
                  : effectiveLanguage === 'fa'
                  ? 'ویرایش تاریخ گذشته'
                  : effectiveLanguage === 'ku'
                  ? 'دەستکاری تۆماری پێشوو'
                  : effectiveLanguage === 'tk'
                  ? 'ئۆڭکی یازگینی ئۆیتگەت'
                  : 'Edit Past Record'}
              </h4>
            </div>

            <p className="text-xs sm:text-sm text-[#5d6e4e] dark:text-[#b4c1a6] leading-relaxed">
              {effectiveLanguage === 'ar'
                ? 'أنت على وشك تعديل بيانات يوم سابق. سيتم تحديث مجموع سعرات هذا اليوم في السجل التاريخي.'
                : effectiveLanguage === 'fa'
                ? 'شما در حال ویرایش اطلاعات روز گذشته هستید. مجموع کالری این روز در تاریخچه به‌روزرسانی خواهد شد.'
                : effectiveLanguage === 'ku'
                ? 'تۆ لە ڕێگای دەستکاریکردنی زانیارییەکانی ڕۆژێکی ڕابردوویت. کۆی کالۆرییەکانی ئەو ڕۆژە لە تۆمارەکەدا نوێ دەکرێتەوە.'
                : effectiveLanguage === 'tk'
                ? 'سیز ئۆڭکی گۆنۆڭ ماغلوماتینی ئۆیتگەتمەکچی. شول گۆنۆڭ تاریحداقی جەمی کالورییاسی تازەلەنەر.'
                : 'You are about to edit a past day record. The total calories for that day in history will be updated.'}
            </p>

            <label className="flex items-center gap-2 pt-1 text-xs text-[#4f6140] dark:text-[#cdd6c1] cursor-pointer select-none">
              <input
                id="checkbox-dont-show-again"
                type="checkbox"
                checked={dontShowAgain}
                onChange={(e) => setDontShowAgain(e.target.checked)}
                className="w-4 h-4 rounded border-[#b9cd9d] accent-[#74b91e] cursor-pointer"
              />
              <span>
                {effectiveLanguage === 'ar'
                  ? 'عدم إظهار هذا التنبيه مرة أخرى'
                  : effectiveLanguage === 'fa'
                  ? 'عدم نمایش مجدد این هشدار'
                  : effectiveLanguage === 'ku'
                  ? 'جارێکی تر ئەم ئاگادارکردنەوەیە پیشان مەدەرەوە'
                  : effectiveLanguage === 'tk'
                  ? 'بو دۆیدوریشی قایدیپ گۆرکەزمە'
                  : "Don't show this alert again"}
              </span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                id="btn-cancel-edit-past"
                type="button"
                onClick={() => setPendingEditRecord(null)}
                className="px-4 py-2 rounded-full text-xs font-bold text-[#5d6e4e] dark:text-[#cdd6c1] hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                id="btn-confirm-edit-past"
                type="button"
                onClick={handleProceedToEdit}
                className="px-5 py-2 rounded-full text-xs font-extrabold text-[#0c1506] bg-gradient-to-b from-[#d8f374] to-[#b4e44e] border border-[#ecfe9e]/85 hover:brightness-105 transition shadow-xs cursor-pointer"
              >
                {effectiveLanguage === 'ar'
                  ? 'متابعة التعديل'
                  : effectiveLanguage === 'fa'
                  ? 'ادامه ویرایش'
                  : effectiveLanguage === 'ku'
                  ? 'بەردەوامبوون لە دەستکاری'
                  : effectiveLanguage === 'tk'
                  ? 'دوام ئەت'
                  : 'Proceed'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Past Date Modal */}
      {editingRecord && (
        <EditPastDateModal
          record={editingRecord}
          onClose={() => setEditingRecord(null)}
          onSave={handleSaveEditedDay}
          effectiveLanguage={effectiveLanguage}
          isRTL={isRTL}
        />
      )}

      {/* 1. FIRST CONFIRMATION MODAL */}
      {deletingRecord && deleteStep === 1 && (
        <div
          id="confirm-delete-day-step1-backdrop"
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
          onClick={handleCancelDelete}
        >
          <div
            id="confirm-delete-day-step1-card"
            className="w-full max-w-sm bg-[#f7faf2] dark:bg-gradient-to-b dark:from-[#1d2c14] dark:to-[#101a0a] rounded-[26px] p-5 sm:p-6 border border-[#c7d7b3] dark:border-[#3c5128] shadow-2xl space-y-4 text-[#17250e] dark:text-[#f2f6eb]"
            onClick={(e) => e.stopPropagation()}
            dir={isRTL ? 'rtl' : 'ltr'}
          >
            <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
              <div className="p-2.5 rounded-2xl bg-amber-500/15 border border-amber-400/40">
                <Trash2 className="w-5 h-5 shrink-0" />
              </div>
              <div>
                <h4 className="font-bold text-sm sm:text-base">
                  {effectiveLanguage === 'ar'
                    ? 'حذف سجل هذا اليوم'
                    : effectiveLanguage === 'fa'
                    ? 'حذف اطلاعات این روز'
                    : effectiveLanguage === 'ku'
                    ? 'سڕینەوەی ئەم ڕۆژە'
                    : effectiveLanguage === 'tk'
                    ? 'بو گۆنۆڭ یازگیسینی پوز'
                    : 'Delete Day Record'}
                </h4>
                <p className="text-[11px] text-[#5d6e4e] dark:text-[#98a48c] font-mono">
                  {formatCustomLocalizedDate(parseDateStr(deletingRecord.dateStr), effectiveLanguage).formattedDateLabel}
                </p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-[#4f6140] dark:text-[#b4c1a6] leading-relaxed">
              {effectiveLanguage === 'ar'
                ? 'هل تريد بالتأكيد حذف بيانات وجبات هذا اليوم من السجل التاريخي؟'
                : effectiveLanguage === 'fa'
                ? 'آیا از حذف اطلاعات وعده‌های غذایی این روز اطمینان دارید؟'
                : effectiveLanguage === 'ku'
                ? 'ئایا دڵنیایت لە سڕینەوەی ژەمەکانی ئەم ڕۆژە؟'
                : effectiveLanguage === 'tk'
                ? 'بو گۆنۆڭ ناهارلارینی تاریخدان پوزماق ایسلەیارسیڭیزمی؟'
                : 'Are you sure you want to delete the meals for this day from history?'}
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                id="btn-cancel-delete-step1"
                type="button"
                onClick={handleCancelDelete}
                className="px-4 py-2 rounded-full text-xs font-bold text-[#17250e] dark:text-[#eef3e6] bg-white dark:bg-[#1c2b14] border border-[#c7d7b3] dark:border-[#3c5128] transition cursor-pointer"
              >
                {effectiveLanguage === 'ar' ? 'تراجع' : t.cancel}
              </button>
              <button
                id="btn-confirm-delete-step1"
                type="button"
                onClick={handleConfirmDeleteStep1}
                className="px-4 py-2 rounded-full text-xs font-bold text-white bg-red-600 hover:bg-red-700 active:scale-95 transition shadow-xs cursor-pointer"
              >
                {effectiveLanguage === 'ar'
                  ? 'نعم'
                  : effectiveLanguage === 'fa'
                  ? 'بله'
                  : effectiveLanguage === 'ku'
                  ? 'بەڵێ'
                  : effectiveLanguage === 'tk'
                  ? 'هاوا'
                  : 'Yes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. SECOND CONFIRMATION MODAL */}
      {deletingRecord && deleteStep === 2 && (
        <div
          id="confirm-delete-day-step2-backdrop"
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4"
          onClick={handleCancelDelete}
        >
          <div
            id="confirm-delete-day-step2-card"
            className="w-full max-w-sm bg-[#f7faf2] dark:bg-gradient-to-b dark:from-[#231515] dark:to-[#120b0b] rounded-[26px] p-5 sm:p-6 border border-red-300 dark:border-red-900/60 shadow-2xl space-y-4 text-[#17250e] dark:text-[#f2f6eb]"
            onClick={(e) => e.stopPropagation()}
            dir={isRTL ? 'rtl' : 'ltr'}
          >
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
              <div className="p-2.5 rounded-2xl bg-red-500/15 border border-red-400/40">
                <AlertTriangle className="w-5 h-5 shrink-0" />
              </div>
              <div>
                <h4 className="font-bold text-sm sm:text-base">
                  {effectiveLanguage === 'ar'
                    ? 'تأكيد الحذف النهائي'
                    : effectiveLanguage === 'fa'
                    ? 'تأیید نهایی حذف'
                    : effectiveLanguage === 'ku'
                    ? 'دڵنیابوونەوەی کۆتایی'
                    : effectiveLanguage === 'tk'
                    ? 'سوڭقی تصدیقلاما'
                    : 'Final Confirmation'}
                </h4>
                <p className="text-[11px] text-[#5d6e4e] dark:text-[#c0a8a8] font-mono">
                  {formatCustomLocalizedDate(parseDateStr(deletingRecord.dateStr), effectiveLanguage).formattedDateLabel}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-[18px] bg-red-500/10 border border-red-500/30 text-center">
              <p className="text-xs sm:text-sm font-bold text-red-600 dark:text-red-300 leading-relaxed">
                {effectiveLanguage === 'ar'
                  ? 'هذا الحذف نهائي ولن تستطيع استرجاعه'
                  : effectiveLanguage === 'fa'
                  ? 'حذف نهایی است و امکان بازگردانی آن وجود نخواهد داشت'
                  : effectiveLanguage === 'ku'
                  ? 'سڕینەوەکە کۆتاییە و ناتوانیت بیگەڕێنیتەوە'
                  : effectiveLanguage === 'tk'
                  ? 'پوزماق هەمیشەلیکدیر و ایزینا قایتاریپ بولماز'
                  : 'Deletion is permanent and you will not be able to recover it'}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                id="btn-cancel-delete-step2"
                type="button"
                onClick={handleCancelDelete}
                className="px-4 py-2 rounded-full text-xs font-bold text-[#17250e] dark:text-[#eef3e6] bg-white dark:bg-[#1f291a] border border-[#c7d7b3] dark:border-[#3c5128] transition cursor-pointer"
              >
                {effectiveLanguage === 'ar' ? 'تراجع' : t.cancel}
              </button>

              <button
                id="btn-final-confirm-delete"
                type="button"
                disabled={deleteCountdown > 0}
                onClick={handleFinalDelete}
                className={`px-4 py-2 rounded-full text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-xs ${
                  deleteCountdown > 0
                    ? 'bg-stone-200 dark:bg-stone-800 text-stone-400 dark:text-stone-500 border border-stone-300 dark:border-stone-700 cursor-not-allowed opacity-60'
                    : 'bg-red-600 hover:bg-red-700 text-white cursor-pointer active:scale-95'
                }`}
              >
                <span>
                  {effectiveLanguage === 'ar'
                    ? 'نعم، احذفه'
                    : effectiveLanguage === 'fa'
                    ? 'بله، حذف کن'
                    : effectiveLanguage === 'ku'
                    ? 'بەڵێ، بیسڕەوە'
                    : effectiveLanguage === 'tk'
                    ? 'هاوا، پوز'
                    : 'Yes, delete it'}
                </span>
                {deleteCountdown > 0 && (
                  <span className="font-mono text-xs font-bold">({deleteCountdown})</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. FLOATING UNDO SNACKBAR */}
      {showUndoSnackbar && (
        <div
          id="snackbar-undo-delete"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="fixed bottom-24 inset-x-4 max-w-md mx-auto z-60 bg-[#f4f8ee]/95 dark:bg-[#1a2813]/95 text-[#17250e] dark:text-[#f2f6eb] border border-[#b9d48d] dark:border-[#4b672f] backdrop-blur-md shadow-2xl rounded-full p-2.5 px-4 flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-5 duration-300 select-none"
          dir={isRTL ? 'rtl' : 'ltr'}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              id="btn-dismiss-undo-snackbar"
              type="button"
              onClick={() => {
                setShowUndoSnackbar(false);
                setUndoDeletedRecord(null);
              }}
              className="p-1 rounded-full text-[#667757] dark:text-[#98a48c] hover:text-[#17250e] dark:hover:text-white transition cursor-pointer shrink-0"
              aria-label={t.close}
              title={t.close}
            >
              <X className="w-4 h-4" />
            </button>
            <span className="text-xs sm:text-sm font-semibold truncate">
              {effectiveLanguage === 'ar'
                ? 'اضغط للتراجع عن الحذف'
                : effectiveLanguage === 'fa'
                ? 'برای لغو حذف ضربه بزنید'
                : effectiveLanguage === 'ku'
                ? 'بۆ گەڕانەوە لە سڕینەوە دابگرە'
                : effectiveLanguage === 'tk'
                ? 'پوزماغی ایزا قایتارماق ئۆچین باسیڭ'
                : 'Click to undo deletion'}
            </span>
          </div>

          <button
            id="btn-undo-delete-action"
            type="button"
            onClick={handleUndoDelete}
            className="py-1.5 px-4 rounded-full bg-gradient-to-b from-[#d8f374] to-[#b4e44e] text-[#0c1506] text-xs font-extrabold transition shadow-xs active:scale-95 cursor-pointer shrink-0"
          >
            {effectiveLanguage === 'ar'
              ? 'تراجع'
              : effectiveLanguage === 'fa'
              ? 'بازگشت'
              : effectiveLanguage === 'ku'
              ? 'گەڕانەوە'
              : effectiveLanguage === 'tk'
              ? 'ایزا آل'
              : 'Undo'}
          </button>
        </div>
      )}
    </div>
  );
}

export const HistoryModal = HistoryView;
