import { useState, useEffect, useRef, useMemo } from 'react';
import { X, Calendar, ChevronDown, ChevronUp, Flame, Info, Edit3 } from 'lucide-react';
import type { DayRecord, MealItem } from '../types';
import { getHistoryRecords, parseDateStr, formatCustomLocalizedDate, saveFullDayRecord } from '../services/db';
import { TRANSLATIONS, type EffectiveLanguage } from '../services/settings';
import { EditPastDateModal } from './EditPastDateModal';

const HISTORY_MODAL_PAGE_SIZE = 30;

interface HistoryModalProps {
  onClose: () => void;
  onHistoryUpdated?: () => void;
  effectiveLanguage?: EffectiveLanguage;
  isRTL?: boolean;
}

const HISTORY_MODAL_COPY: Record<
  EffectiveLanguage,
  {
    editInfoTitle: string;
    edit: string;
    confirmPastTitle: string;
    confirmPastDesc: string;
    dontShowAgain: string;
    continueEdit: string;
    exit: string;
  }
> = {
  ar: {
    editInfoTitle: 'تعديل معلومات هذا التاريخ',
    edit: 'تعديل',
    confirmPastTitle: 'هل تريد تغيير معلومات تاريخ سابق؟',
    confirmPastDesc: 'يمكنك تعديل الوجبات، حذفها، أو إضافة وجبة جديدة لم تسجلها في هذا التاريخ.',
    dontShowAgain: 'عدم الإظهار مرة أخرى',
    continueEdit: 'إكمال وتعديل',
    exit: 'خروج',
  },
  en: {
    editInfoTitle: 'Edit information for this date',
    edit: 'Edit',
    confirmPastTitle: 'Do you want to change information for a past date?',
    confirmPastDesc: 'You can modify meals, remove them, or add any forgotten meal for this date.',
    dontShowAgain: 'Do not show again',
    continueEdit: 'Continue and Edit',
    exit: 'Exit',
  },
  fa: {
    editInfoTitle: 'ویرایش اطلاعات این تاریخ',
    edit: 'ویرایش',
    confirmPastTitle: 'آیا می‌خواهید اطلاعات یک تاریخ گذشته را تغییر دهید؟',
    confirmPastDesc: 'می‌توانید وعده‌ها را ویرایش یا حذف کنید، یا وعده جدیدی که در این تاریخ ثبت نشده است اضافه نمایید.',
    dontShowAgain: 'دیگر نمایش نده',
    continueEdit: 'ادامه و ویرایش',
    exit: 'خروج',
  },
  ku: {
    editInfoTitle: 'دەستکاریکردنی زانیارییەکانی ئەم بەروارە',
    edit: 'دەستکاری',
    confirmPastTitle: 'دەتەوێت زانیارییەکانی بەروارێکی ڕابردوو بگۆڕیت؟',
    confirmPastDesc: 'دەتوانیت ژەمەکان دەستکاری بکەیت، بیانسڕیتەوە، یان ژەمێکی نوێ بۆ ئەم بەروارە زیاد بکەیت.',
    dontShowAgain: 'جارێکی تر پیشانی مەدە',
    continueEdit: 'بەردەوامبوون و دەستکاری',
    exit: 'دەرچوون',
  },
  tk: {
    editInfoTitle: 'بو سئنانەڭ ماغلوماتینی ئۆیتگەت',
    edit: 'ئۆیتگەت',
    confirmPastTitle: 'ئۆڭکی سئنانەڭ ماغلوماتینی ئۆیتگەتمەک ایسلەیارسیڭیزمی؟',
    confirmPastDesc: 'بو سئنانەڭ ناهارلارینی ئۆیتگەدیپ، پوزوپ یا-دا یاددان چیقان تازە ناهاری قوشوپ بیلەرسیڭیز.',
    dontShowAgain: 'قایدیپ گۆرکەزمە',
    continueEdit: 'دوام ئەت وە ئۆیتگەت',
    exit: 'چیق',
  },
};

export function HistoryModal({
  onClose,
  onHistoryUpdated,
  effectiveLanguage = 'ar',
  isRTL = true,
}: HistoryModalProps) {
  const [history, setHistory] = useState<DayRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedDate, setExpandedDate] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState<number>(HISTORY_MODAL_PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const [pendingEditRecord, setPendingEditRecord] = useState<DayRecord | null>(null);
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [editingRecord, setEditingRecord] = useState<DayRecord | null>(null);

  const t = TRANSLATIONS[effectiveLanguage] || TRANSLATIONS.ar;
  const copy = HISTORY_MODAL_COPY[effectiveLanguage] || HISTORY_MODAL_COPY.ar;

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const records = await getHistoryRecords();
        if (active) setHistory(records);
      } catch (e) {
        console.error('Failed to load history', e);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (loading || visibleCount >= history.length) return;
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((prev) => Math.min(history.length, prev + HISTORY_MODAL_PAGE_SIZE));
        }
      },
      { rootMargin: '200px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [loading, visibleCount, history.length]);

  const visibleHistory = useMemo(
    () => history.slice(0, visibleCount),
    [history, visibleCount]
  );

  const toggleExpand = (dateStr: string) => {
    setExpandedDate((prev) => (prev === dateStr ? null : dateStr));
  };

  const handleStartEditRequest = (record: DayRecord) => {
    const skipConfirm =
      typeof window !== 'undefined' &&
      localStorage.getItem('akeel_skip_past_date_edit_confirm') === 'true';

    if (skipConfirm) {
      setEditingRecord(record);
    } else {
      setPendingEditRecord(record);
      setDontShowAgain(false);
    }
  };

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

  return (
    <div
      id="history-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060d04]/78 backdrop-blur-xs px-3 sm:px-4 safe-area-modal-p"
      onClick={onClose}
    >
      <div
        id="history-modal-container"
        className="w-full max-w-lg max-h-[85vh] bg-[#f8fbf3] dark:bg-gradient-to-b dark:from-[#172610] dark:via-[#101c0b] dark:to-[#0a1306] rounded-[30px] overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.45)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(190,242,100,0.22)] border border-[#c9d7b5] dark:border-[#3c5429] flex flex-col text-[#17250e] dark:text-[#f2f6eb]"
        onClick={(e) => e.stopPropagation()}
        dir={isRTL ? 'rtl' : 'ltr'}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#d7e2c7] dark:border-[#2d411f] bg-[#edf3e2] dark:bg-[#15220e]/90 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-2xl bg-[#dfecc7] dark:bg-[#223516] text-[#457b10] dark:text-[#c7eb5d] border border-[#bdd09c] dark:border-[#415c2b]">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-[#17250e] dark:text-[#f2f6eb]">{t.historyLog}</h3>
              <p className="text-xs text-[#647b50] dark:text-[#9eb587]">{t.historySub}</p>
            </div>
          </div>
          <button
            id="btn-close-history"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center bg-white/80 dark:bg-[#1b2b12] border border-[#c5d4af] dark:border-[#3a5226] text-[#5c7249] dark:text-[#9eb587] hover:text-[#17250e] dark:hover:text-[#f2f6eb] transition cursor-pointer"
            title={t.close}
            aria-label={t.close}
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-[#5f754c] dark:text-[#9eb587] space-y-2">
              <div className="w-6 h-6 border-2 border-[#a7c285] border-t-[#457b10] dark:border-t-[#c7eb5d] rounded-full animate-spin" />
              <span className="text-xs font-medium">{t.loadingHistory}</span>
            </div>
          ) : history.length === 0 ? (
            <div className="py-16 text-center text-[#5f754c] dark:text-[#9eb587] space-y-3">
              <Info className="w-10 h-10 mx-auto text-[#7d9566] dark:text-[#7e9968] stroke-[1.5]" />
              <p className="text-sm font-bold text-[#17250e] dark:text-[#f2f6eb]">{t.noHistoryData}</p>
              <p className="text-xs max-w-xs mx-auto leading-relaxed">
                {t.historyArchiveNotice}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleHistory.map((record) => {
                const isExpanded = expandedDate === record.dateStr;

                const bCalories = isExpanded
                  ? Math.round((record.meals.breakfast || []).reduce((s, i) => s + (i.calories || 0), 0))
                  : 0;
                const lCalories = isExpanded
                  ? Math.round((record.meals.lunch || []).reduce((s, i) => s + (i.calories || 0), 0))
                  : 0;
                const dCalories = isExpanded
                  ? Math.round((record.meals.dinner || []).reduce((s, i) => s + (i.calories || 0), 0))
                  : 0;
                const sCalories = isExpanded
                  ? Math.round((record.meals.snack || []).reduce((s, i) => s + (i.calories || 0), 0))
                  : 0;

                const parsedDate = parseDateStr(record.dateStr);
                const localizedDateLabel = formatCustomLocalizedDate(parsedDate, effectiveLanguage).formattedDateLabel;

                return (
                  <div
                    key={record.dateStr}
                    className="history-card-item border border-[#ccd9ba] dark:border-[#3c5128] rounded-[22px] overflow-hidden bg-white/90 dark:bg-[#16240f]/95 transition"
                  >
                    <button
                      id={`btn-history-day-${record.dateStr}`}
                      onClick={() => toggleExpand(record.dateStr)}
                      className="w-full p-4 flex items-center justify-between hover:bg-[#f1f6e8] dark:hover:bg-[#1c2e14] transition cursor-pointer text-start"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-[#e6f2cf] dark:bg-[#223516] border border-[#bdd09c] dark:border-[#415c2b] flex items-center justify-center shrink-0">
                          <Flame className="w-4 h-4 text-[#4c8611] dark:text-[#c7eb5d]" />
                        </div>
                        <span className="font-bold text-sm sm:text-base text-[#17250e] dark:text-[#f2f6eb]">
                          {localizedDateLabel}:
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs sm:text-sm px-2.5 py-1 rounded-full bg-[#e9f5d0] dark:bg-[#c5ef56]/15 border border-[#c3d997] dark:border-[#a9dc42]/35 text-[#365f0d] dark:text-[#d8f374] font-mono">
                          {Math.round(record.totalCalories || 0).toLocaleString('en-US')} {t.calories}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-[#698055] dark:text-[#9eb587]" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-[#698055] dark:text-[#9eb587]" />
                        )}
                      </div>
                    </button>

                    {/* Expanded details */}
                    {isExpanded && (
                      <div className="p-4 pt-3 border-t border-[#d8e3c8] dark:border-[#2d411f] bg-[#f5f9ef] dark:bg-[#101c0b] space-y-3">
                        <div className="flex items-center justify-between pb-1.5 border-b border-[#dde8ce] dark:border-[#26381a]">
                          <span className="text-xs font-semibold text-[#5b7149] dark:text-[#a4bc8d]">
                            {t.loggedMealsBreakdown}
                          </span>
                          <button
                            id={`btn-edit-history-${record.dateStr}`}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleStartEditRequest(record);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold text-[#1f3112] dark:text-[#d8f374] bg-[#e6f2cf] dark:bg-[#223516] hover:bg-[#daecc0] dark:hover:bg-[#2c451c] border border-[#bdd09c] dark:border-[#476430] transition cursor-pointer shadow-2xs active:scale-95"
                            title={copy.editInfoTitle}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{copy.edit}</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="p-2.5 rounded-2xl bg-white/90 dark:bg-[#182710] border border-[#d2dec0] dark:border-[#344923] flex justify-between">
                            <span className="text-[#5e744b] dark:text-[#a4bc8d]">{t.breakfast}:</span>
                            <span className="font-bold font-mono text-[#17250e] dark:text-[#f2f6eb]">{(bCalories || 0).toLocaleString('en-US')} {t.calories}</span>
                          </div>
                          <div className="p-2.5 rounded-2xl bg-white/90 dark:bg-[#182710] border border-[#d2dec0] dark:border-[#344923] flex justify-between">
                            <span className="text-[#5e744b] dark:text-[#a4bc8d]">{t.lunch}:</span>
                            <span className="font-bold font-mono text-[#17250e] dark:text-[#f2f6eb]">{(lCalories || 0).toLocaleString('en-US')} {t.calories}</span>
                          </div>
                          <div className="p-2.5 rounded-2xl bg-white/90 dark:bg-[#182710] border border-[#d2dec0] dark:border-[#344923] flex justify-between">
                            <span className="text-[#5e744b] dark:text-[#a4bc8d]">{t.dinner}:</span>
                            <span className="font-bold font-mono text-[#17250e] dark:text-[#f2f6eb]">{(dCalories || 0).toLocaleString('en-US')} {t.calories}</span>
                          </div>
                          <div className="p-2.5 rounded-2xl bg-white/90 dark:bg-[#182710] border border-[#d2dec0] dark:border-[#344923] flex justify-between">
                            <span className="text-[#5e744b] dark:text-[#a4bc8d]">{t.snack}:</span>
                            <span className="font-bold font-mono text-[#17250e] dark:text-[#f2f6eb]">{(sCalories || 0).toLocaleString('en-US')} {t.calories}</span>
                          </div>
                        </div>

                        {Object.entries(record.meals).some(([, arr]) => (arr as MealItem[]).length > 0) ? (
                          <div className="space-y-1.5 pt-1">
                            {Object.entries(record.meals).flatMap(([catKey, items]) =>
                              (items as MealItem[]).map((item, idx) => {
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
                                    key={`${catKey}-${idx}`}
                                    className="text-xs p-2.5 rounded-xl bg-white/90 dark:bg-[#182710] border border-[#d2dec0] dark:border-[#344923] flex items-center justify-between text-[#17250e] dark:text-[#f2f6eb]"
                                  >
                                    <div className="flex items-center gap-2 min-w-0 flex-1 pe-1">
                                      {item.images && item.images.length > 0 && (
                                        <img
                                          src={item.images[0]}
                                          alt={catLabel}
                                          loading="lazy"
                                          decoding="async"
                                          className="w-7 h-7 rounded-lg object-cover border border-[#c7d6b3] dark:border-[#3c5128] shrink-0"
                                        />
                                      )}
                                      <span className="truncate font-medium">
                                        {catLabel}
                                        {item.notes ? ` (${item.notes})` : ''}
                                      </span>
                                    </div>
                                    <span className="font-mono font-bold text-[#457b10] dark:text-[#bef264] shrink-0">
                                      {Math.round(item.calories || 0).toLocaleString('en-US')} {t.calories}
                                    </span>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        ) : (
                          <p className="text-xs text-[#6e845b] dark:text-[#8ea579] italic py-1">
                            {t.noDataRegistered}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              {visibleCount < history.length && (
                <div ref={sentinelRef} className="pt-2 pb-1 flex justify-center">
                  <button
                    type="button"
                    onClick={() =>
                      setVisibleCount((prev) => Math.min(history.length, prev + HISTORY_MODAL_PAGE_SIZE))
                    }
                    className="px-4 py-1.5 rounded-full text-xs font-bold text-[#3f572c] dark:text-[#d8e6c6] bg-white/85 dark:bg-[#1b2b12] border border-[#c5d4af] dark:border-[#3a5226] cursor-pointer"
                  >
                    +{history.length - visibleCount}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* First Confirmation Dialog */}
      {pendingEditRecord && (
        <div
          id="confirm-edit-past-date-backdrop"
          className="fixed inset-0 z-60 flex items-center justify-center bg-[#060d04]/78 backdrop-blur-xs p-4"
          onClick={() => setPendingEditRecord(null)}
        >
          <div
            id="confirm-edit-past-date-modal"
            className="w-full max-w-sm bg-[#f8fbf3] dark:bg-gradient-to-b dark:from-[#1a2a12] dark:to-[#101a0a] rounded-[28px] p-5 shadow-2xl border border-[#c9d7b5] dark:border-[#3e5429] text-center space-y-4 animate-fadeIn"
            onClick={(e) => e.stopPropagation()}
            dir={isRTL ? 'rtl' : 'ltr'}
          >
            <div className="w-12 h-12 rounded-2xl bg-[#e6f2cf] dark:bg-[#223516] text-[#457b10] dark:text-[#c7eb5d] border border-[#bdd09c] dark:border-[#44612c] mx-auto flex items-center justify-center">
              <Edit3 className="w-5 h-5" />
            </div>

            <div className="space-y-1">
              <h4 className="font-bold text-base text-[#17250e] dark:text-[#f2f6eb]">
                {copy.confirmPastTitle}
              </h4>
              <p className="text-xs text-[#5d734b] dark:text-[#a2b88b] leading-relaxed">
                {copy.confirmPastDesc}
              </p>
            </div>

            <div className="pt-1 flex justify-center">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none text-xs text-[#4f643e] dark:text-[#b6cc9f]">
                <input
                  type="checkbox"
                  id="checkbox-dont-show-again-past-date"
                  checked={dontShowAgain}
                  onChange={(e) => setDontShowAgain(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#8fc82a] border-[#b7c89f] dark:border-[#4b6731] cursor-pointer"
                />
                <span className="text-xs">
                  {copy.dontShowAgain}
                </span>
              </label>
            </div>

            <div className="flex items-center gap-2 w-full pt-1">
              <button
                id="btn-confirm-edit-past-date"
                type="button"
                onClick={handleProceedToEdit}
                className="flex-1 py-2.5 px-4 rounded-full bg-gradient-to-b from-[#d8f374] via-[#c7eb5d] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/85 font-extrabold text-xs sm:text-sm shadow-[0_6px_16px_rgba(186,232,72,0.24)] transition cursor-pointer"
              >
                {copy.continueEdit}
              </button>
              <button
                id="btn-cancel-edit-past-date"
                type="button"
                onClick={() => setPendingEditRecord(null)}
                className="flex-1 py-2.5 px-4 rounded-full bg-[#e9f0df] dark:bg-[#1a2912] hover:bg-[#dce8cd] dark:hover:bg-[#223516] text-[#354c24] dark:text-[#d8e6c6] border border-[#c5d4af] dark:border-[#3c5428] font-semibold text-xs sm:text-sm transition cursor-pointer"
              >
                {copy.exit}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Past Date Edit Modal */}
      {editingRecord && (
        <EditPastDateModal
          record={editingRecord}
          onClose={() => setEditingRecord(null)}
          onSave={handleSaveEditedDay}
          effectiveLanguage={effectiveLanguage}
          isRTL={isRTL}
        />
      )}
    </div>
  );
}
