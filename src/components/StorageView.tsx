import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  Trash2,
  Download,
  Upload,
  X,
  Check,
} from 'lucide-react';
import { AppLogo } from './AppLogo';
import {
  clearAllFoodData,
  getCompleteBackupData,
  restoreCompleteBackupData,
} from '../services/db';
import {
  encryptBackupPayload,
  decryptBackupPayload,
  downloadBackupFile,
} from '../services/backupCrypto';
import { DayRecord } from '../types';
import { EffectiveLanguage } from '../services/settings';
import { SETTINGS_BOTANICAL_BG_DATA_URI } from '../assets/dishDataUris';

interface StorageViewProps {
  onBack: () => void;
  onDataReset: () => void;
  onDataRestored: (restoredRecord: DayRecord) => void;
  effectiveLanguage: EffectiveLanguage;
  isRTL: boolean;
}

/** 3D perspective storage tray/drive matching SettingsView */
function StorageDriveIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.95"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4.6 13.4 6.5 6.9A2.1 2.1 0 0 1 8.5 5.4h7a2.1 2.1 0 0 1 2 1.5l1.9 6.5" />
      <rect x="4" y="13.4" width="16" height="5.2" rx="2.1" />
      <line x1="7.8" y1="16" x2="14.2" y2="16" />
      <circle cx="16.8" cy="16" r="0.65" fill="currentColor" stroke="none" />
    </svg>
  );
}

const STORAGE_TEXT = {
  ar: {
    back: 'رجوع',
    storage: 'التخزين',
    deleteSectionTitle: 'إدارة السجل',
    deleteFoodHistoryTitle: 'حذف كامل السجل الغذائي',
    deleteFoodHistorySub: 'مسح جميع الوجبات والسجل المحفوظ نهائياً',
    delete: 'حذف',
    backupAndRestore: 'النسخ الاحتياطي',
    export: 'تصدير السجل',
    load: 'تحميل سجل',
    deleteWarning1: 'سيتم حذف كل سجلك الغذائي ولن تستطيع إعادته بعد إكمالك.',
    cancel: 'تراجع',
    deleteWarning2: 'هل أنت متأكد تماماً؟',
    noCancel: 'لا، تراجع',
    yes: 'نعم',
    exportTitle: 'تصدير السجل الغذائي',
    exportIncludes: 'يشمل الملف: السعرات والماكروز، التواريخ، الجداول الأسبوعية والشهرية، جميع الوجبات المحفوظة، الأهداف، وكامل سجل التاريخ.',
    exportSummaryCounts: (days: number, saved: number, meals: number) =>
      `${days} يوم • ${meals} وجبة مسجلة • ${saved} وجبة محفوظة`,
    download: 'تحميل',
    importWarning: 'إذا حمّلت سجلاً غذائياً آخر، فستفقد كل سجلك الحالي لصالح السجل المحمّل (السعرات، الماكروز، التواريخ، الجداول، الوجبات المحفوظة والتاريخ). هل أنت متأكد من تحميل سجل آخر؟',
    loadAnother: 'تحميل سجل آخر',
    deleteSuccess: 'تم حذف السجل الغذائي كاملاً بنجاح.',
    deleteError: 'حدث خطأ أثناء محاولة حذف البيانات.',
    exportSuccess: (filename: string) => `تم تصدير ملف السجل الكامل بنجاح (${filename}).`,
    exportError: 'حدث خطأ أثناء تصدير السجل.',
    importInvalid: 'عذراً، هذا الملف غير صالح. يرجى اختيار ملف (.akeel) تم تصديره من التطبيق.',
    importSuccess: 'تمت استعادة السجل الغذائي الكامل (السعرات، الماكروز، الجداول، الوجبات المحفوظة والتاريخ) بنجاح.',
    importError: 'الملف المحدد تالف أو غير صالح.',
  },
  en: {
    back: 'Back',
    storage: 'Storage',
    deleteSectionTitle: 'History Management',
    deleteFoodHistoryTitle: 'Delete All Food History',
    deleteFoodHistorySub: 'Permanently erase all logged meals and history',
    delete: 'Delete',
    backupAndRestore: 'Backup & Restore',
    export: 'Export',
    load: 'Load',
    deleteWarning1: 'All your food history will be deleted and you will not be able to recover it after completion.',
    cancel: 'Cancel',
    deleteWarning2: 'Are you completely sure?',
    noCancel: 'No, cancel',
    yes: 'Yes',
    exportTitle: 'Export Food History',
    exportIncludes: 'Includes: calories & macros, all dates, weekly/monthly chart tables, all saved meals, goals, and complete daily history.',
    exportSummaryCounts: (days: number, saved: number, meals: number) =>
      `${days} days • ${meals} logged meals • ${saved} saved meals`,
    download: 'Download',
    importWarning: 'If you load another food history, all your current records (calories, macros, dates, tables, saved meals, and history) will be replaced by the loaded one. Are you sure?',
    loadAnother: 'Load Another',
    deleteSuccess: 'All food history has been successfully cleared.',
    deleteError: 'Error while trying to clear data.',
    exportSuccess: (filename: string) => `Full backup file (${filename}) exported successfully.`,
    exportError: 'Error while exporting backup.',
    importInvalid: 'Invalid file! Please upload a valid (.akeel) file.',
    importSuccess: 'Full food history (calories, macros, tables, saved meals & history) restored successfully.',
    importError: 'Corrupted or unreadable backup file.',
  },
  fa: {
    back: 'بازگشت',
    storage: 'فضای ذخیره‌سازی',
    deleteSectionTitle: 'مدیریت سوابق',
    deleteFoodHistoryTitle: 'حذف کامل سوابق غذایی',
    deleteFoodHistorySub: 'پاک کردن دائمی تمام وعده‌ها و تاریخچه ذخیره‌شده',
    delete: 'حذف',
    backupAndRestore: 'پشتیبان‌گیری و بازیابی',
    export: 'خروجی گرفتن از سوابق',
    load: 'بارگذاری سوابق',
    deleteWarning1: 'تمام سوابق غذایی شما حذف خواهد شد و پس از تکمیل، بازگردانی آن ممکن نیست.',
    cancel: 'انصراف',
    deleteWarning2: 'آیا کاملاً اطمینان دارید؟',
    noCancel: 'خیر، بازگشت',
    yes: 'بله',
    exportTitle: 'خروجی گرفتن از سوابق غذایی',
    exportIncludes: 'شامل: کالری و درشت‌مغذی‌ها، تمام تاریخ‌ها، جدول‌های هفتگی و ماهانه، تمام وعده‌های ذخیره‌شده، اهداف و تاریخچه کامل.',
    exportSummaryCounts: (days: number, saved: number, meals: number) =>
      `${days} روز • ${meals} وعده ثبت‌شده • ${saved} وعده ذخیره‌شده`,
    download: 'دانلود',
    importWarning: 'در صورت بارگذاری سوابق جدید، تمام اطلاعات فعلی (کالری، ماکروها، تاریخ‌ها، جدول‌ها، وعده‌های ذخیره‌شده و تاریخچه) با پرونده جدید جایگزین خواهد شد. آیا مطمئن هستید؟',
    loadAnother: 'بارگذاری پرونده دیگر',
    deleteSuccess: 'تمام سوابق غذایی با موفقیت پاک شدند.',
    deleteError: 'هنگام تلاش برای حذف داده‌ها خطایی رخ داد.',
    exportSuccess: (filename: string) => `پرونده پشتیبان کامل با موفقیت صادر شد (${filename}).`,
    exportError: 'هنگام صادر کردن پشتیبان خطایی رخ داد.',
    importInvalid: 'فایل نامعتبر است! لطفاً یک فایل معتبر (.akeel) انتخاب کنید.',
    importSuccess: 'تمام سوابق غذایی با موفقیت بازیابی شد.',
    importError: 'فایل پشتیبان خراب یا نامعتبر است.',
  },
  ku: {
    back: 'گەڕانەوە',
    storage: 'پاشەکەوتکردن',
    deleteSectionTitle: 'بەڕێوەبردنی تۆمار',
    deleteFoodHistoryTitle: 'سڕینەوەی تەواوی مێژووی خۆراک',
    deleteFoodHistorySub: 'سڕینەوەی هەمیشەیی هەموو ژەمەکان و مێژووی پاشەکەوتکراو',
    delete: 'سڕینەوە',
    backupAndRestore: 'کۆپیکردنی پارێزراو و گەڕاندنەوە',
    export: 'هەناردەکردنی مێژوو',
    load: 'هێنانی مێژوو',
    deleteWarning1: 'تەواوی مێژووی خۆراکەکانت دەسڕدرێتەوە و ناتوانیت دوای تەواوکردن بیگەڕێنیتەوە.',
    cancel: 'پاشگەزبوونەوە',
    deleteWarning2: 'ئایا بە تەواوی دڵنیایت؟',
    noCancel: 'نەخێر، پاشگەزبوونەوە',
    yes: 'بەڵێ',
    exportTitle: 'هەناردەکردنی مێژووی خۆراک',
    exportIncludes: 'پێکدێت لە: کالۆری و ماکرۆکان، هەموو بەروارەکان، خشتەی هەفتانە و مانگانە، هەموو ژەمە پاشەکەوتکراوەکان، ئامانجەکان و تەواوی مێژوو.',
    exportSummaryCounts: (days: number, saved: number, meals: number) =>
      `${days} ڕۆژ • ${meals} ژەمی تۆمارکراو • ${saved} ژەمی پاشەکەوتکراو`,
    download: 'داگرتن',
    importWarning: 'ئەگەر مێژوویەکی دیکەی خۆراک بار بکەیت، هەموو تۆماری ئێستات (کالۆری، ماکرۆ، بەروار، خشتەکان، ژەمە پاشەکەوتکراوەکان و مێژوو) دەگۆڕدرێتەوە. ئایا دڵنیایت؟',
    loadAnother: 'هێنانی تۆمارێکی تر',
    deleteSuccess: 'تەواوی مێژووی خۆراک بە سەرکەوتوویی سڕایەوە.',
    deleteError: 'هەڵەیەک ڕوویدا لە کاتی هەوڵدانی سڕینەوەی داتاکان.',
    exportSuccess: (filename: string) => `پەڕگەی پشتیوانی تەواو بە سەرکەوتوویی هەناردە کرا (${filename}).`,
    exportError: 'هەڵەیەک ڕوویدا لە کاتی هەناردەکردنی پشتیوانی.',
    importInvalid: 'ببورە، ئەم پەڕگەیە نادروستە. تکایە پەڕگەیەکی دروستی (.akeel) دیاری بکە.',
    importSuccess: 'تەواوی مێژووی خۆراک بە سەرکەوتوویی گەڕێنرایەوە.',
    importError: 'پەڕگەی دیاریکراو تێکچووە یان نادروستە.',
  },
  tk: {
    back: 'ایزا',
    storage: 'یاد',
    deleteSectionTitle: 'تاریحی دولاندیرماق',
    deleteFoodHistoryTitle: 'آهلی ناهار تاریحینی پوز',
    deleteFoodHistorySub: 'یازیلان آهلی ناهارلاری وە تاریحی هەمیشەلیک پوز',
    delete: 'پوز',
    backupAndRestore: 'احتیاطلیق وە دیکەلتمە',
    export: 'اکسپورت ئەت',
    load: 'یۆکلە',
    deleteWarning1: 'آهلی ناهار تاریحیڭیز پوزولار وە تاماملانیڭیزدان سوڭ اونو ایزینا دیکەلدیپ بیلمەرسیڭیز.',
    cancel: 'یاتیر',
    deleteWarning2: 'دولی اینانیارسیڭیزمی؟',
    noCancel: 'یوق، یاتیر',
    yes: 'هاوا',
    exportTitle: 'ناهار تاریحینی اکسپورت ئەت',
    exportIncludes: 'ایچینە آلیار: کالوریلار وە ماکرولار، آهلی سەنەلەر، هەپدەلیک/آیلیق دیاگراملار، یاددا ساقلانان ناهارلار، ماقساتلار وە دولی تاریح.',
    exportSummaryCounts: (days: number, saved: number, meals: number) =>
      `${days} گۆن • ${meals} یازیلان ناهار • ${saved} ساقلانان ناهار`,
    download: 'یۆکلە',
    importWarning: 'باشقا ناهار تاریحینی یۆکلەسەڭیز، حاضیرکی آهلی یازگیلاریڭیز (کالوریلار، ماکرولار، سەنەلەر، تابلیسالار، ساقلانان ناهارلار وە تاریح) تازە فایل بیلەن چالیشیلار. اینانیارسیڭیزمی؟',
    loadAnother: 'باشقاسینی یۆکلە',
    deleteSuccess: 'آهلی ناهار تاریحی ئۆستۆنلۆکلی آراسالاندی.',
    deleteError: 'ماغلوماتلار پوزولاندا یالڭیشلیق یۆزە چیقدی.',
    exportSuccess: (filename: string) => `دولی احتیاطلیق فایلی (${filename}) ئۆستۆنلۆکلی اکسپورت ئادیلدی.`,
    exportError: 'احتیاطلیق فایلی اکسپورت ئادیلەندە یالڭیشلیق یۆزە چیقدی.',
    importInvalid: 'نادوغری فایل! دوغری (.akeel) احتیاطلیق فایلینی سایلاڭ.',
    importSuccess: 'دولی ناهار تاریحی (کالوریلار، ماکرولار، تابلیسالار، ساقلانان ناهارلار وە تاریح) ئۆستۆنلۆکلی دیکەلدی.',
    importError: 'زایالانان یا-دا نادوغری احتیاطلیق فایلی.',
  },
};

export function StorageView({
  onBack,
  onDataReset,
  onDataRestored,
  effectiveLanguage,
  isRTL,
}: StorageViewProps) {
  const st = STORAGE_TEXT[effectiveLanguage] || STORAGE_TEXT.ar;

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [isDeleteModal1Open, setIsDeleteModal1Open] = useState(false);
  const [deleteTimer, setDeleteTimer] = useState(5);
  const [isDeleteModal2Open, setIsDeleteModal2Open] = useState(false);

  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportCounts, setExportCounts] = useState<{ days: number; saved: number; meals: number } | null>(null);

  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importTimer, setImportTimer] = useState(5);
  const [isImporting, setIsImporting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    if (isDeleteModal1Open && deleteTimer > 0) {
      interval = setInterval(() => {
        setDeleteTimer((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isDeleteModal1Open, deleteTimer]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    if (isImportModalOpen && importTimer > 0) {
      interval = setInterval(() => {
        setImportTimer((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isImportModalOpen, importTimer]);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => {
      setFeedback(null);
    }, 5000);
    return () => clearTimeout(timer);
  }, [feedback]);

  const handleOpenDeleteDialog = () => {
    setDeleteTimer(5);
    setIsDeleteModal1Open(true);
    setIsDeleteModal2Open(false);
    setFeedback(null);
  };

  const handleProceedToDeleteStep2 = () => {
    if (deleteTimer > 0) return;
    setIsDeleteModal1Open(false);
    setIsDeleteModal2Open(true);
  };

  const handleConfirmFinalDelete = async () => {
    try {
      await clearAllFoodData();
      setIsDeleteModal2Open(false);
      onDataReset();
      setFeedback({
        type: 'success',
        message: st.deleteSuccess,
      });
    } catch (e) {
      console.error('Failed to clear food data', e);
      setIsDeleteModal2Open(false);
      setFeedback({
        type: 'error',
        message: st.deleteError,
      });
    }
  };

  const handleOpenExportDialog = async () => {
    setIsExportModalOpen(true);
    setFeedback(null);
    try {
      const preview = await getCompleteBackupData();
      const totalLoggedMeals = preview.dayRecords.reduce((acc, rec) => {
        if (!rec.meals) return acc;
        return (
          acc +
          (rec.meals.breakfast?.length || 0) +
          (rec.meals.lunch?.length || 0) +
          (rec.meals.dinner?.length || 0) +
          (rec.meals.snack?.length || 0)
        );
      }, 0);
      setExportCounts({
        days: preview.dayRecords.length,
        saved: preview.savedMeals?.length || 0,
        meals: totalLoggedMeals,
      });
    } catch {
      setExportCounts(null);
    }
  };

  const handleExecuteExport = async () => {
    try {
      setIsExporting(true);
      const backupData = await getCompleteBackupData();
      const encryptedString = await encryptBackupPayload(backupData);

      const d = new Date();
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const filename = `akeel_backup_${dateStr}.akeel`;

      downloadBackupFile(encryptedString, filename);

      setIsExportModalOpen(false);
      setFeedback({
        type: 'success',
        message: st.exportSuccess(filename),
      });
    } catch (e) {
      console.error('Export error', e);
      setFeedback({
        type: 'error',
        message: st.exportError,
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleOpenImportDialog = () => {
    setImportTimer(5);
    setIsImportModalOpen(true);
    setFeedback(null);
  };

  const handleTriggerFileSelect = () => {
    if (importTimer > 0) return;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileUploaded = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setIsImporting(true);
      const fileText = await file.text();

      if (!fileText.trim().startsWith('AKEEL_ENCRYPTED_VAULT_V1')) {
        setIsImportModalOpen(false);
        setFeedback({
          type: 'error',
          message: st.importInvalid,
        });
        return;
      }

      const parsedBackup = await decryptBackupPayload(fileText);
      const restoredToday = await restoreCompleteBackupData(parsedBackup);

      setIsImportModalOpen(false);
      onDataRestored(restoredToday);

      setFeedback({
        type: 'success',
        message: st.importSuccess,
      });
    } catch (e: unknown) {
      console.error('Import error:', e);
      setIsImportModalOpen(false);
      setFeedback({
        type: 'error',
        message: st.importError,
      });
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div
      id="storage-full-screen"
      className="relative min-h-screen overflow-x-hidden bg-gradient-to-b from-[#f3f7ec] via-[#ecf3e2] to-[#e2ecd4] dark:from-[#0a1608] dark:via-[#0b1607] dark:to-[#081205] text-[#17240e] dark:text-[#f0f4eb] flex flex-col font-sans transition-colors duration-300"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      {/* Hidden File Input for .akeel files */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUploaded}
        accept=".akeel,application/octet-stream,text/plain,*/*"
        className="hidden"
      />

      {/* Identical Botanical Olive Ambient Texture & Bottom Wave + Leaves Artwork */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden select-none z-0">
        <div
          className="absolute -top-24 -right-24 w-[380px] h-[380px] rounded-full opacity-25 dark:opacity-30 blur-3xl"
          style={{
            background: 'radial-gradient(circle, rgba(132, 204, 22, 0.22) 0%, rgba(10, 22, 8, 0) 70%)',
          }}
        />
        <div
          className="absolute top-1/3 -left-28 w-[340px] h-[340px] rounded-full opacity-15 dark:opacity-25 blur-3xl"
          style={{
            background: 'radial-gradient(circle, rgba(96, 152, 32, 0.22) 0%, rgba(10, 22, 8, 0) 72%)',
          }}
        />

        {/* Delicate faint diagonal curve silhouettes behind cards */}
        <svg
          viewBox="0 0 420 760"
          preserveAspectRatio="xMidYMid slice"
          className="hidden dark:block w-full h-full opacity-[0.14]"
          aria-hidden="true"
        >
          <path
            d="M-60,340 C90,260 220,420 480,290 L480,420 C230,520 80,380 -60,470 Z"
            fill="url(#oliveAmbientWaveStorage)"
          />
          <path
            d="M-40,560 C110,490 250,620 460,490 L460,640 C240,720 100,600 -40,680 Z"
            fill="url(#oliveAmbientWaveStorage)"
          />
          <defs>
            <linearGradient id="oliveAmbientWaveStorage" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3c6216" stopOpacity="0.15" />
              <stop offset="55%" stopColor="#659e25" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#1b2e0a" stopOpacity="0.05" />
            </linearGradient>
          </defs>
        </svg>

        {/* Exact Bottom Botanical Leaves + Wave Artwork matching SettingsView */}
        <div className="absolute inset-x-0 bottom-0 flex justify-center">
          <div className="relative w-full max-w-xl">
            <img
              src={SETTINGS_BOTANICAL_BG_DATA_URI}
              onError={(e) => {
                const target = e.currentTarget;
                if (!target.dataset.fallbackUsed) {
                  target.dataset.fallbackUsed = '1';
                  target.src = '/assets/images/settings-botanical-bg.png';
                }
              }}
              alt=""
              aria-hidden="true"
              className="w-full h-auto max-h-[40vh] sm:max-h-[340px] object-cover object-bottom opacity-45 dark:opacity-100 saturate-125 dark:saturate-100 mix-blend-multiply dark:mix-blend-normal"
            />
          </div>
        </div>
      </div>

      {/* Seamless Floating Navigation Header matching SettingsView */}
      <header className="relative z-30 safe-area-pt pb-1 px-4 max-w-xl w-full mx-auto flex items-center justify-between">
        <button
          id="btn-storage-back"
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/80 dark:bg-[#172511]/85 border border-[#cad8b8] dark:border-[#394e26]/80 text-[#1d2c12] dark:text-[#e7ede0] hover:bg-white dark:hover:bg-[#1f3117] text-xs sm:text-sm font-medium active:scale-95 transition shadow-xs dark:shadow-[inset_0_1px_0_rgba(164,218,88,0.14)] cursor-pointer backdrop-blur-md"
          title={st.back}
        >
          {isRTL ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          <span>{st.back}</span>
        </button>

        <h1 className="text-sm sm:text-base font-bold text-[#1d2c12] dark:text-[#eef2e6]/90 tracking-tight flex items-center gap-2">
          <StorageDriveIcon className="w-[18px] h-[18px] text-[#6aa822] dark:text-[#98dc44]" />
          <span>{st.storage}</span>
        </h1>

        <div className="w-9 h-9 flex items-center justify-center opacity-95">
          <AppLogo size={34} />
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-20 flex-1 max-w-xl w-full mx-auto px-4 pt-4 safe-area-nav-pb space-y-6">
        {/* Toast / Notification Banner */}
        {feedback && (
          <div
            id="storage-feedback-banner"
            className="p-3.5 rounded-[20px] bg-white/90 dark:bg-[#152010]/95 backdrop-blur-md border border-[#c7d7b3] dark:border-[#496331] text-[#17250e] dark:text-[#eef2e6] shadow-md dark:shadow-[inset_0_1px_0_rgba(170,224,92,0.18),0_10px_24px_rgba(4,9,2,0.55)] flex items-center justify-between gap-3 text-xs sm:text-sm animate-in fade-in slide-in-from-top-2 duration-200"
          >
            <div className="flex items-center gap-2.5">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                  feedback.type === 'success'
                    ? 'bg-[#e6f4ce] dark:bg-[#253819] text-[#5f9e1a] dark:text-[#98dc44]'
                    : 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                }`}
              >
                {feedback.type === 'success' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <X className="w-3.5 h-3.5" />
                )}
              </div>
              <span className="font-medium leading-snug">{feedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="p-1.5 rounded-full hover:bg-[#eaf3dc] dark:hover:bg-[#24341a] text-[#546b3e] dark:text-[#9aa28d] cursor-pointer transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* ======================================================== */}
        {/* 1. DELETE ENTIRE FOOD HISTORY                            */}
        {/* ======================================================== */}
        <section id="section-delete-storage" className="space-y-2.5">
          <div className="flex items-center gap-2.5 px-1.5">
            <Trash2 className="w-[21px] h-[21px] text-[#6aa822] dark:text-[#98dc44] shrink-0" strokeWidth={2} />
            <h2 className="text-[15px] sm:text-base font-bold text-[#18270f] dark:text-[#f1f5ec]">
              {st.deleteSectionTitle}
            </h2>
          </div>

          <div className="w-full px-4 py-4 rounded-[24px] bg-white/85 dark:bg-gradient-to-b dark:from-[#1b2814]/95 dark:via-[#152010]/95 dark:to-[#192512]/95 border border-[#c7d7b3] dark:border-[#384b25]/95 shadow-sm dark:shadow-[inset_0_1px_0_rgba(170,224,92,0.2),0_10px_28px_rgba(4,9,2,0.58)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-[14px] bg-[#eaf3dc] dark:bg-[#2a3820]/95 border border-[#c8d8b3] dark:border-[#3f532f]/75 text-[#496331] dark:text-[#d7d9b3] flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" strokeWidth={1.9} />
              </div>

              <div className="flex flex-col min-w-0">
                <span className="font-bold text-[15px] sm:text-base text-[#17250e] dark:text-[#f1f5ec] leading-snug">
                  {st.deleteFoodHistoryTitle}
                </span>
                <span className="text-xs text-[#596d46] dark:text-[#9aa28d] mt-0.5 leading-snug truncate">
                  {st.deleteFoodHistorySub}
                </span>
              </div>
            </div>

            <button
              id="btn-delete-full-history"
              type="button"
              onClick={handleOpenDeleteDialog}
              className="px-4 py-2.5 rounded-[16px] bg-white/85 dark:bg-gradient-to-b dark:from-[#24301c]/95 dark:to-[#1b2515]/95 border border-[#c7d5b5] dark:border-[#384a28] hover:border-rose-400/70 dark:hover:border-rose-500/50 text-[#28391c] dark:text-[#e8ede0] hover:text-rose-700 dark:hover:text-rose-300 font-bold text-xs sm:text-sm transition active:scale-95 cursor-pointer shrink-0 shadow-2xs"
            >
              <span>{st.delete}</span>
            </button>
          </div>
        </section>

        {/* ======================================================== */}
        {/* 2. BACKUP & RESTORE (النسخ الاحتياطي)                   */}
        {/* ======================================================== */}
        <section id="section-backup-storage" className="space-y-2.5">
          <div className="flex items-center gap-2.5 px-1.5">
            <StorageDriveIcon className="w-[22px] h-[22px] text-[#6aa822] dark:text-[#98dc44] shrink-0" />
            <h2 className="text-[15px] sm:text-base font-bold text-[#18270f] dark:text-[#f1f5ec]">
              {st.backupAndRestore}
            </h2>
          </div>

          {/* Outer pill container matching SettingsView Theme track */}
          <div className="p-[7px] rounded-[26px] bg-[#dde8cd]/90 dark:bg-gradient-to-b dark:from-[#141d0f]/95 dark:to-[#0f170b]/95 border border-[#c6d6b1] dark:border-[#324422]/90 shadow-xs dark:shadow-[inset_0_1px_0_rgba(164,218,88,0.14),0_10px_26px_rgba(4,9,2,0.5)] grid grid-cols-2 gap-2">
            {/* Button 1: Export (Chartreuse-Lime primary pill matching SettingsView active pill) */}
            <button
              id="btn-export-history"
              type="button"
              onClick={handleOpenExportDialog}
              className="min-h-[52px] py-2.5 px-3 rounded-[19px] bg-gradient-to-b from-[#d5ef6e] via-[#c6ea5c] to-[#b8e24f] text-[#0c1506] font-bold border border-[#e7fc95]/85 shadow-[0_4px_18px_rgba(186,232,72,0.28),inset_0_1px_0_rgba(255,255,255,0.45)] hover:brightness-105 text-[14px] sm:text-[15px] transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
            >
              <Download className="w-[18px] h-[18px] shrink-0" strokeWidth={2.2} />
              <span>{st.export}</span>
            </button>

            {/* Button 2: Import (Dark olive recessed pill matching SettingsView inactive pills) */}
            <button
              id="btn-import-history"
              type="button"
              onClick={handleOpenImportDialog}
              className="min-h-[52px] py-2.5 px-3 rounded-[19px] bg-white/75 dark:bg-gradient-to-b dark:from-[#212c1a]/95 dark:to-[#1a2414]/95 text-[#2d3e20] dark:text-[#e7ece0] font-semibold border border-[#c7d5b5] dark:border-[#303e25]/85 hover:bg-white dark:hover:border-[#496033] text-[14px] sm:text-[15px] transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
            >
              <Upload className="w-[18px] h-[18px] text-[#546b3e] dark:text-[#c0c8ad] shrink-0" strokeWidth={2} />
              <span>{st.load}</span>
            </button>
          </div>
        </section>
      </main>

      {/* Bottom-left version tag matching SettingsView */}
      <footer
        dir="ltr"
        className="fixed bottom-4 left-5 z-20 pointer-events-none select-none"
      >
        <span
          id="storage-version-tag"
          className="text-[13px] font-sans font-normal text-[#384b29]/85 dark:text-[#bcc5b3]/90 tracking-wide"
        >
          1.5
        </span>
      </footer>

      {/* ========================================================================= */}
      {/* DIALOG 1: Delete Warning Dialog (with 5-second countdown lock on Delete) */}
      {/* ========================================================================= */}
      {isDeleteModal1Open && (
        <div
          id="modal-delete-step1-backdrop"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
        >
          <div
            id="modal-delete-step1-card"
            className="w-full max-w-sm bg-white/95 dark:bg-gradient-to-b dark:from-[#1b2814] dark:to-[#111a0c] rounded-[26px] p-5 border border-[#c7d7b3] dark:border-[#3d5229] shadow-2xl space-y-4 text-[#17250e] dark:text-[#f0f4eb]"
            dir={isRTL ? 'rtl' : 'ltr'}
          >
            <p className="text-xs sm:text-sm font-medium text-[#2d3e20] dark:text-[#dfe6d5] leading-relaxed">
              {st.deleteWarning1}
            </p>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                id="btn-delete-cancel-step1"
                type="button"
                onClick={() => setIsDeleteModal1Open(false)}
                className="px-4 py-2 rounded-[14px] text-xs sm:text-sm font-medium text-[#496331] dark:text-[#c7ceb6] hover:bg-[#eaf3dc] dark:hover:bg-[#233219] transition cursor-pointer"
              >
                {st.cancel}
              </button>

              <button
                id="btn-delete-confirm-step1"
                type="button"
                disabled={deleteTimer > 0}
                onClick={handleProceedToDeleteStep2}
                className={`px-4 py-2 rounded-[14px] text-xs sm:text-sm font-bold transition ${
                  deleteTimer > 0
                    ? 'bg-[#e8f0db] dark:bg-[#1a2414] text-[#7c8c6c] dark:text-[#6e7b62] border border-[#cad7b7] dark:border-[#2c3b21] cursor-not-allowed opacity-70'
                    : 'bg-gradient-to-b from-[#d5ef6e] via-[#c6ea5c] to-[#b8e24f] text-[#0c1506] border border-[#e7fc95]/85 shadow-sm active:scale-95 cursor-pointer'
                }`}
              >
                <span>
                  {deleteTimer > 0
                    ? `${st.delete} (${deleteTimer})`
                    : st.delete}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* DIALOG 2: Second Confirmation ("هل انت متاكد تماماً؟") */}
      {/* ========================================================================= */}
      {isDeleteModal2Open && (
        <div
          id="modal-delete-step2-backdrop"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
        >
          <div
            id="modal-delete-step2-card"
            className="w-full max-w-sm bg-white/95 dark:bg-gradient-to-b dark:from-[#1b2814] dark:to-[#111a0c] rounded-[26px] p-5 border border-[#c7d7b3] dark:border-[#3d5229] shadow-2xl space-y-4 text-[#17250e] dark:text-[#f0f4eb]"
            dir={isRTL ? 'rtl' : 'ltr'}
          >
            <h3 className="font-bold text-sm sm:text-base text-[#17250e] dark:text-[#f1f5ec]">
              {st.deleteWarning2}
            </h3>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                id="btn-delete-cancel-step2"
                type="button"
                onClick={() => setIsDeleteModal2Open(false)}
                className="px-4 py-2 rounded-[14px] text-xs sm:text-sm font-medium text-[#496331] dark:text-[#c7ceb6] hover:bg-[#eaf3dc] dark:hover:bg-[#233219] transition cursor-pointer"
              >
                {st.noCancel}
              </button>

              <button
                id="btn-delete-final-confirm"
                type="button"
                onClick={handleConfirmFinalDelete}
                className="px-4 py-2 rounded-[14px] bg-gradient-to-b from-[#d5ef6e] via-[#c6ea5c] to-[#b8e24f] text-[#0c1506] border border-[#e7fc95]/85 font-bold text-xs sm:text-sm shadow-sm transition active:scale-95 cursor-pointer"
              >
                {st.yes}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* DIALOG 3: Export Confirmation Dialog (تحميل / تراجع) */}
      {/* ========================================================================= */}
      {isExportModalOpen && (
        <div
          id="modal-export-backdrop"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
        >
          <div
            id="modal-export-card"
            className="w-full max-w-sm bg-white/95 dark:bg-gradient-to-b dark:from-[#1b2814] dark:to-[#111a0c] rounded-[26px] p-5 border border-[#c7d7b3] dark:border-[#3d5229] shadow-2xl space-y-4 text-[#17250e] dark:text-[#f0f4eb]"
            dir={isRTL ? 'rtl' : 'ltr'}
          >
            <div className="space-y-2">
              <h3 className="font-bold text-sm sm:text-base text-[#17250e] dark:text-[#f1f5ec]">
                {st.exportTitle}
              </h3>
              <p className="text-xs text-[#4b6036] dark:text-[#b4c3a4] leading-relaxed">
                {st.exportIncludes}
              </p>
              {exportCounts && (
                <div className="px-3 py-2 rounded-[14px] bg-[#edf5de] dark:bg-[#16220f] border border-[#cadab5] dark:border-[#334622] text-[11px] font-bold text-[#3f5b24] dark:text-[#b6de69]">
                  {st.exportSummaryCounts(exportCounts.days, exportCounts.saved, exportCounts.meals)}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                id="btn-export-cancel"
                type="button"
                onClick={() => setIsExportModalOpen(false)}
                className="px-4 py-2 rounded-[14px] text-xs sm:text-sm font-medium text-[#496331] dark:text-[#c7ceb6] hover:bg-[#eaf3dc] dark:hover:bg-[#233219] transition cursor-pointer"
              >
                {st.cancel}
              </button>

              <button
                id="btn-export-download"
                type="button"
                disabled={isExporting}
                onClick={handleExecuteExport}
                className="px-4 py-2 rounded-[14px] bg-gradient-to-b from-[#d5ef6e] via-[#c6ea5c] to-[#b8e24f] text-[#0c1506] border border-[#e7fc95]/85 font-bold text-xs sm:text-sm shadow-sm transition active:scale-95 cursor-pointer flex items-center gap-1.5"
              >
                {isExporting ? (
                  <div className="w-3.5 h-3.5 border-2 border-[#0c1506] border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{st.download}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* DIALOG 4: Import Confirmation Dialog (with 5-second countdown on تحميل سجل آخر) */}
      {/* ========================================================================= */}
      {isImportModalOpen && (
        <div
          id="modal-import-backdrop"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
        >
          <div
            id="modal-import-card"
            className="w-full max-w-sm bg-white/95 dark:bg-gradient-to-b dark:from-[#1b2814] dark:to-[#111a0c] rounded-[26px] p-5 border border-[#c7d7b3] dark:border-[#3d5229] shadow-2xl space-y-4 text-[#17250e] dark:text-[#f0f4eb]"
            dir={isRTL ? 'rtl' : 'ltr'}
          >
            <p className="text-xs sm:text-sm font-medium text-[#2d3e20] dark:text-[#dfe6d5] leading-relaxed">
              {st.importWarning}
            </p>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                id="btn-import-cancel"
                type="button"
                onClick={() => setIsImportModalOpen(false)}
                className="px-4 py-2 rounded-[14px] text-xs sm:text-sm font-medium text-[#496331] dark:text-[#c7ceb6] hover:bg-[#eaf3dc] dark:hover:bg-[#233219] transition cursor-pointer"
              >
                {st.cancel}
              </button>

              <button
                id="btn-import-confirm"
                type="button"
                disabled={importTimer > 0 || isImporting}
                onClick={handleTriggerFileSelect}
                className={`px-4 py-2 rounded-[14px] font-bold text-xs sm:text-sm transition flex items-center gap-1.5 ${
                  importTimer > 0 || isImporting
                    ? 'bg-[#e8f0db] dark:bg-[#1a2414] text-[#7c8c6c] dark:text-[#6e7b62] border border-[#cad7b7] dark:border-[#2c3b21] cursor-not-allowed opacity-70'
                    : 'bg-gradient-to-b from-[#d5ef6e] via-[#c6ea5c] to-[#b8e24f] text-[#0c1506] border border-[#e7fc95]/85 shadow-sm active:scale-95 cursor-pointer'
                }`}
              >
                {isImporting ? (
                  <div className="w-3.5 h-3.5 border-2 border-[#0c1506] border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>
                  {importTimer > 0
                    ? `${st.loadAnother} (${importTimer})`
                    : st.loadAnother}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
