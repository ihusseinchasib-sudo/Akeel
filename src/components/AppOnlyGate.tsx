import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, X } from 'lucide-react';
import type { EffectiveLanguage } from '../services/settings';

export type GatedFeature = 'goals' | 'shualati';

interface AppOnlyGateProps {
  feature: GatedFeature;
  effectiveLanguage: EffectiveLanguage;
  isRTL: boolean;
  isIOS: boolean;
  onInstallPWA: () => Promise<boolean>;
}

interface GateCopy {
  noticeGoals: string;
  noticeShualati: string;
  downloadBtn: string;
  iosTitle: string;
  iosStep1: string;
  iosStep2: string;
  iosStep3: string;
  browserTitle: string;
  browserStep: string;
  apkStep: string;
  understood: string;
  close: string;
}

const GATE_COPY: Record<EffectiveLanguage, GateCopy> = {
  ar: {
    noticeGoals: 'لا تفتح قائمة الأهداف في الموقع إلا بعد تحميل التطبيق PWA و APK',
    noticeShualati: 'لا تفتح شعلاتي في الموقع إلا بعد تحميل التطبيق PWA و APK',
    downloadBtn: 'تحميل',
    iosTitle: 'تثبيت التطبيق على iPhone',
    iosStep1: '1. اضغط على زر المشاركة (Share) في أسفل شاشة Safari.',
    iosStep2: '2. مرر للأسفل واختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen).',
    iosStep3: '3. افتح التطبيق من الشاشة الرئيسية لتعمل جميع الميزات مباشرة.',
    browserTitle: 'تثبيت التطبيق',
    browserStep:
      'اضغط على قائمة المتصفح (⋮) أو شريط العنوان، ثم اختر «تثبيت التطبيق» (Install App) أو «إضافة إلى الشاشة الرئيسية».',
    apkStep:
      'أو لتحميل نسخة APK: افتح الإعدادات داخل التطبيق واضغط على زر تحميل APK والذي سينقلك مباشرة إلى GitHub لتحميل التطبيق وتثبيته.',
    understood: 'فهمت ذلك',
    close: 'إغلاق',
  },
  en: {
    noticeGoals: 'Goals list is unlocked once you install the app via PWA or APK',
    noticeShualati: 'Shualati is unlocked once you install the app via PWA or APK',
    downloadBtn: 'Install',
    iosTitle: 'Install App on iPhone',
    iosStep1: '1. Tap the Share button at the bottom of Safari.',
    iosStep2: '2. Scroll down and select "Add to Home Screen".',
    iosStep3: '3. Open the app from your Home Screen to unlock all features.',
    browserTitle: 'Install App',
    browserStep:
      'Open the browser menu (⋮) or address bar and select "Install App" or "Add to Home Screen".',
    apkStep:
      'Or to download the APK: open Settings inside the app and tap Download APK, which takes you directly to GitHub to download and install it.',
    understood: 'Got it',
    close: 'Close',
  },
  fa: {
    noticeGoals: 'فهرست اهداف در سایت فقط پس از نصب اپلیکیشن PWA و APK باز می‌شود',
    noticeShualati: 'بخش شعلاتی در سایت فقط پس از نصب اپلیکیشن PWA و APK باز می‌شود',
    downloadBtn: 'نصب',
    iosTitle: 'نصب برنامه روی آیفون',
    iosStep1: '۱. دکمه اشتراک‌گذاری (Share) در پایین صفحه Safari را لمس کنید.',
    iosStep2: '۲. به پایین بکشید و «Add to Home Screen» را انتخاب کنید.',
    iosStep3: '۳. برنامه را از صفحه اصلی باز کنید تا همه ویژگی‌ها فعال شوند.',
    browserTitle: 'نصب برنامه',
    browserStep:
      'منوی مرورگر (⋮) یا نوار آدرس را باز کرده و «Install App» یا «Add to Home Screen» را انتخاب کنید.',
    apkStep:
      'یا برای دانلود APK: وارد تنظیمات برنامه شوید و روی دکمه دانلود APK بزنید تا به صفحه دانلود در GitHub منتقل شوید.',
    understood: 'متوجه شدم',
    close: 'بستن',
  },
  ku: {
    noticeGoals: 'لیستی ئامانجەکان لە ماڵپەڕ تەنها دوای دامەزراندنی ئەپی PWA و APK دەکرێتەوە',
    noticeShualati: 'شعلاتی لە ماڵپەڕ تەنها دوای دامەزراندنی ئەپی PWA و APK دەکرێتەوە',
    downloadBtn: 'دامەزراندن',
    iosTitle: 'دامەزراندنی ئەپ لەسەر ئایفۆن',
    iosStep1: '١. دوگمەی هاوبەشکردن (Share) لە خوارەوەی Safari دابگرە.',
    iosStep2: '٢. بڕۆ خوارەوە و «Add to Home Screen» هەڵبژێرە.',
    iosStep3: '٣. ئەپەکە لە شاشەی سەرەکی بکەرەوە بۆ چالاکبوونی هەموو تایبەتمەندییەکان.',
    browserTitle: 'دامەزراندنی ئەپ',
    browserStep:
      'مێنووی وێبگەڕ (⋮) یان شریتی ناونیشان بکەرەوە و «Install App» یان «Add to Home Screen» هەڵبژێرە.',
    apkStep:
      'یان بۆ داگرتنی APK: بچۆ ناو ڕێکخستنەکان لە ئەپەکە و دوگمەی داگرتنی APK دابگرە کە دەتباتە GitHub بۆ داگرتن و دامەزراندن.',
    understood: 'تێگەیشتم',
    close: 'داخستن',
  },
  tk: {
    noticeGoals: 'ماقساتلار ساناوی پروگرامانی PWA وە APK آرقالی قورنانیڭیزدان سوڭ آچیلیار',
    noticeShualati: 'آلاولاریم بۆلۆمی پروگرامانی PWA وە APK آرقالی قورنانیڭیزدان سوڭ آچیلیار',
    downloadBtn: 'قورنا',
    iosTitle: 'پروگرامانی iPhone-دا قورناڭ',
    iosStep1: '1. Safari-نیڭ آشاقینداعی پایلاش (Share) دۆومەسینە باسیڭ.',
    iosStep2: '2. آشاق سۆیشۆریپ «باش ئەکرانا قوش» (Add to Home Screen) سایلاڭ.',
    iosStep3: '3. آهلی آیراتینلیقلاری آچماق ئۆچین پروگرامانی باش ئەکراندان آچیڭ.',
    browserTitle: 'پروگرامانی قورنا',
    browserStep:
      'براوزەریڭ مئنیوسینی (⋮) یا-دا سالغی زولاغینی آچیپ «پروگرامانی قورنا» (Install App) یا-دا «باش ئەکرانا قوش» سایلاڭ.',
    apkStep:
      'یا-دا APK نوسغاسینی یۆکلەمەک ئۆچین: پروگرامانیڭ ایچیندەکی سازلامالار بۆلۆمینە گیریپ، GitHub-ا گۆنی گئچیریان APK یۆکلە دۆومەسینە باسیڭ.',
    understood: 'دۆشۆندیم',
    close: 'یاپ',
  },
};

/**
 * Shared gate screen shown when a user visits Goals or Shualati in a regular web browser instead of PWA or APK.
 */
export const AppOnlyGate: React.FC<AppOnlyGateProps> = ({
  feature,
  effectiveLanguage,
  isRTL,
  isIOS,
  onInstallPWA,
}) => {
  const copy = GATE_COPY[effectiveLanguage] || GATE_COPY.ar;
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    if (!guideOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setGuideOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [guideOpen]);

  const handleDownload = async () => {
    if (isIOS) {
      setGuideOpen(true);
      return;
    }
    const success = await onInstallPWA();
    if (!success) {
      setGuideOpen(true);
    }
  };

  const noticeText = feature === 'goals' ? copy.noticeGoals : copy.noticeShualati;
  const btnId = feature === 'goals' ? 'btn-download-pwa-goals' : 'btn-download-pwa-shualati';

  const modalContent =
    guideOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-xs px-4 sm:px-6 safe-area-modal-p overflow-y-auto"
            onClick={() => setGuideOpen(false)}
          >
            <div
              className="w-full max-w-sm max-h-[85dvh] overflow-y-auto rounded-[26px] bg-[#f7faf2] dark:bg-gradient-to-b dark:from-[#1d2c14] dark:to-[#101a0a] p-5 border border-[#c7d7b3] dark:border-[#3c5128] shadow-2xl space-y-4 my-auto"
              onClick={(e) => e.stopPropagation()}
              dir={isRTL ? 'rtl' : 'ltr'}
              role="dialog"
              aria-modal="true"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#17250e] dark:text-[#f4f7ef]">
                  {isIOS ? copy.iosTitle : copy.browserTitle}
                </h3>
                <button
                  type="button"
                  onClick={() => setGuideOpen(false)}
                  className="p-1.5 rounded-full text-[#667757] dark:text-[#98a48c] cursor-pointer shrink-0"
                  aria-label={copy.close}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs sm:text-sm text-[#4f6140] dark:text-[#b4c1a6] text-start leading-relaxed">
                {isIOS ? (
                  <>
                    <p>{copy.iosStep1}</p>
                    <p>{copy.iosStep2}</p>
                    <p>{copy.iosStep3}</p>
                  </>
                ) : (
                  <p>{copy.browserStep}</p>
                )}
                <p>{copy.apkStep}</p>
              </div>

              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className={
                  isIOS
                    ? 'w-full py-2.5 rounded-full bg-gradient-to-b from-[#d8f374] to-[#b4e44e] text-[#0c1506] text-xs font-extrabold cursor-pointer'
                    : 'w-full py-2.5 rounded-full bg-white dark:bg-[#1e2c16] border border-[#c7d7b3] dark:border-[#3b5028] text-[#17250e] dark:text-[#eef3e6] text-xs font-bold cursor-pointer'
                }
              >
                {isIOS ? copy.understood : copy.close}
              </button>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <main className="relative z-10 flex-1 max-w-xl w-full mx-auto p-4 sm:p-6 flex flex-col items-center justify-center text-center my-auto">
      <div className="w-full max-w-md p-6 sm:p-8 rounded-[28px] bg-white/88 dark:bg-gradient-to-br dark:from-[#243818]/92 dark:to-[#111b0b]/96 border border-[#ccd9ba] dark:border-[#3d5328] shadow-[0_14px_34px_rgba(32,52,18,0.08)] dark:shadow-[inset_0_1px_0_rgba(188,236,96,0.24),0_16px_38px_rgba(4,9,2,0.56)] flex flex-col items-center justify-center space-y-6 text-center animate-in fade-in duration-300">
        <div className="w-16 h-16 rounded-[20px] bg-[#e6f2cf] dark:bg-[#223516] border border-[#c0d59d] dark:border-[#415c29] text-[#558c16] dark:text-[#b4ee62] flex items-center justify-center shadow-[inset_0_1px_0_rgba(188,236,96,0.24)]">
          <Download className="w-8 h-8" />
        </div>

        <p className="text-base sm:text-lg font-bold text-[#17250e] dark:text-[#f4f7ef] leading-relaxed max-w-xs">
          {noticeText}
        </p>

        <button
          id={btnId}
          type="button"
          onClick={handleDownload}
          className="w-full sm:w-48 py-3.5 px-6 rounded-full bg-gradient-to-b from-[#d8f374] via-[#c7eb5d] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/85 text-base font-extrabold shadow-[0_8px_22px_rgba(186,232,72,0.28)] hover:brightness-105 active:scale-95 transition flex items-center justify-center cursor-pointer"
        >
          {copy.downloadBtn}
        </button>
      </div>

      {modalContent}
    </main>
  );
};
