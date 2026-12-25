import { useState } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Check,
  Globe,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import {
  LanguageChoice,
  EffectiveLanguage,
  ThemeChoice,
  detectDeviceLanguage,
  TRANSLATIONS,
} from '../services/settings';
import { AppLogo } from './AppLogo';
import { SETTINGS_BOTANICAL_BG_DATA_URI } from '../assets/dishDataUris';

interface SettingsViewProps {
  languageChoice: LanguageChoice;
  themeChoice: ThemeChoice;
  effectiveLanguage: EffectiveLanguage;
  onLanguageChange: (choice: LanguageChoice) => void;
  onThemeChange: (choice: ThemeChoice) => void;
  onOpenStorage?: () => void;
  onBack: () => void;
}

/** Filled artist palette matching the target Settings mockup */
function PaletteLimeIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2.25C6.62 2.25 2.25 6.32 2.25 11.4c0 3.04 1.62 5.33 4.02 6.01 1.15.33 1.72 1.1 1.68 2.02-.04.93.54 2.32 2.15 2.32 6.13 0 11.65-4.37 11.65-10.35C21.75 6.32 17.38 2.25 12 2.25Zm-4.35 9.25a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5Zm2.5-4.15a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5Zm4.65-.15a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5Zm2.65 4.3a1.35 1.35 0 1 1 0-2.7 1.35 1.35 0 0 1 0 2.7Zm-2.3 5.2a1.65 1.65 0 1 1 0-3.3 1.65 1.65 0 0 1 0 3.3Z" />
    </svg>
  );
}

/** 3D perspective storage tray/drive matching both header and Storage card squircle */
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

/** System auto-theme cog with inner crescent/arc matching the active pill icon */
function SystemAutoIcon({ className = 'w-[18px] h-[18px]' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 3.1 13.7 5.2l2.6-.5.7 2.5 2.4 1-.6 2.5 1.8 1.9-1.8 1.9.6 2.5-2.4 1-.7 2.5-2.6-.5L12 20.9l-1.7-2.1-2.6.5-.7-2.5-2.4-1 .6-2.5L3.4 12l1.8-1.9-.6-2.5 2.4-1 .7-2.5 2.6.5L12 3.1Z" />
      <path d="M13.6 9.3a3.1 3.1 0 1 0 0 5.4" />
    </svg>
  );
}

/** Clean 8-ray sun icon matching the Light theme pill */
function SunPillIcon({ className = 'w-[18px] h-[18px]' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="3.6" />
      <path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.45 1.45M16.55 16.55 18 18M18 6l-1.45 1.45M7.45 16.55 6 18" />
    </svg>
  );
}

/** Clean crescent moon outline matching the Dark theme pill */
function MoonPillIcon({ className = 'w-[18px] h-[18px]' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M20.2 14.3A8.3 8.3 0 0 1 9.7 3.8a8.5 8.5 0 1 0 10.5 10.5Z" />
    </svg>
  );
}

export function SettingsView({
  languageChoice,
  themeChoice,
  effectiveLanguage,
  onLanguageChange,
  onThemeChange,
  onOpenStorage,
  onBack,
}: SettingsViewProps) {
  const [isLangDropdownOpen, setIsLangDropdownOpen] = useState(false);

  const t = TRANSLATIONS[effectiveLanguage] || TRANSLATIONS.ar;
  const isRTL = effectiveLanguage === 'ar' || effectiveLanguage === 'fa' || effectiveLanguage === 'ku' || effectiveLanguage === 'tk';

  const deviceDetection = detectDeviceLanguage();

  const getCurrentLangLabel = () => {
    if (languageChoice === 'auto') {
      if (deviceDetection.isUnsupported) {
        if (effectiveLanguage === 'ar') return 'تلقائي (الإنجليزية - لغة الجهاز غير مدعومة)';
        if (effectiveLanguage === 'fa') return 'خودکار (انگلیسی - زبان دستگاه پشتیبانی نمی‌شود)';
        if (effectiveLanguage === 'ku') return 'خودکار (ئینگلیزی - زمانی ئامێر بەردەست نییە)';
        if (effectiveLanguage === 'tk') return 'آوتو (ایڭلیسچە - ئەنجام دیلی قولدانیلمایار)';
        return 'Auto (English - Device language unsupported)';
      }
      if (effectiveLanguage === 'ar') return 'تلقائي (حسب الجهاز)';
      if (effectiveLanguage === 'fa') return 'خودکار (بر اساس دستگاه)';
      if (effectiveLanguage === 'ku') return 'خودکار (بەپێی ئامێر)';
      if (effectiveLanguage === 'tk') return 'آوتو (ئەنجاما گۆرە)';
      return 'Auto (System)';
    }
    if (languageChoice === 'ar') return 'العربية';
    if (languageChoice === 'fa') return 'فارسی';
    if (languageChoice === 'ku') return 'کوردی';
    if (languageChoice === 'tk') return 'تورکمنچه';
    return 'English';
  };

  return (
    <div
      id="settings-full-screen"
      className="relative min-h-screen overflow-x-hidden bg-gradient-to-b from-[#f3f7ec] via-[#ecf3e2] to-[#e2ecd4] dark:from-[#0a1608] dark:via-[#0b1607] dark:to-[#081205] text-[#17240e] dark:text-[#f0f4eb] flex flex-col font-sans transition-colors duration-300"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      {/* Subtle Background Ambient Leaf/Wave Texture (upper/mid backdrop) */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden select-none z-0">
        {/* Soft radial olive glow */}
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

        {/* Delicate faint diagonal curve silhouettes behind the cards (dark mode fidelity) */}
        <svg
          viewBox="0 0 420 760"
          preserveAspectRatio="xMidYMid slice"
          className="hidden dark:block w-full h-full opacity-[0.14]"
          aria-hidden="true"
        >
          <path
            d="M-60,340 C90,260 220,420 480,290 L480,420 C230,520 80,380 -60,470 Z"
            fill="url(#oliveAmbientWave)"
          />
          <path
            d="M-40,560 C110,490 250,620 460,490 L460,640 C240,720 100,600 -40,680 Z"
            fill="url(#oliveAmbientWave)"
          />
          <defs>
            <linearGradient id="oliveAmbientWave" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3c6216" stopOpacity="0.15" />
              <stop offset="55%" stopColor="#659e25" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#1b2e0a" stopOpacity="0.05" />
            </linearGradient>
          </defs>
        </svg>

        {/* Extracted & Cleaned Exact Bottom Botanical Leaves + Wave Artwork from Reference Mockup */}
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

      {/* Minimal Floating Navigation Header (blends seamlessly into top backdrop) */}
      <header className="relative z-30 safe-area-pt pb-1 px-4 max-w-xl w-full mx-auto flex items-center justify-between">
        <button
          id="btn-settings-back"
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/80 dark:bg-[#172511]/85 border border-[#cad8b8] dark:border-[#394e26]/80 text-[#1d2c12] dark:text-[#e7ede0] hover:bg-white dark:hover:bg-[#1f3117] text-xs sm:text-sm font-medium active:scale-95 transition shadow-xs dark:shadow-[inset_0_1px_0_rgba(164,218,88,0.14)] cursor-pointer backdrop-blur-md"
          title={t.back}
        >
          {isRTL ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          <span>{t.back}</span>
        </button>

        <h1 className="text-sm sm:text-base font-bold text-[#1d2c12] dark:text-[#eef2e6]/90 tracking-tight">
          {t.settings}
        </h1>

        <div className="w-9 h-9 flex items-center justify-center opacity-95">
          <AppLogo size={34} />
        </div>
      </header>

      {/* Main Settings Content Matching Reference Spacing & Proportions */}
      <main className="relative z-20 flex-1 max-w-xl w-full mx-auto px-4 pt-4 safe-area-nav-pb space-y-6">
        {/* ======================================================== */}
        {/* 1. LANGUAGE SETTINGS (اللغة)                            */}
        {/* ======================================================== */}
        <section id="section-language-settings" className="space-y-2.5">
          <div className="flex items-center gap-2.5 px-1.5">
            <Globe className="w-[22px] h-[22px] text-[#6aa822] dark:text-[#98dc44] shrink-0" strokeWidth={2} />
            <h2 className="text-[15px] sm:text-base font-bold text-[#18270f] dark:text-[#f1f5ec]">
              {t.languageTitle}
            </h2>
          </div>

          <div className="relative">
            <button
              id="btn-language-selector"
              type="button"
              onClick={() => setIsLangDropdownOpen(!isLangDropdownOpen)}
              className="w-full min-h-[60px] px-4 py-3.5 rounded-[24px] bg-white/85 dark:bg-gradient-to-b dark:from-[#1b2814]/95 dark:via-[#141e0f]/95 dark:to-[#182411]/95 border border-[#c7d7b3] dark:border-[#384b25]/95 shadow-sm dark:shadow-[inset_0_1px_0_rgba(170,224,92,0.2),0_10px_28px_rgba(4,9,2,0.58)] hover:border-[#8dc248] dark:hover:border-[#516d36] transition flex items-center justify-between text-start cursor-pointer active:scale-[0.992]"
            >
              {/* Start: Globe icon + selected label */}
              <div className="flex items-center gap-3 min-w-0">
                <Globe
                  className="w-[23px] h-[23px] text-[#546b3e] dark:text-[#c0c8ad] shrink-0"
                  strokeWidth={1.8}
                />
                <span className="font-medium text-[#17250e] dark:text-[#eef2e6] text-[15px] sm:text-base leading-tight truncate">
                  {getCurrentLangLabel()}
                </span>
              </div>

              {/* End: Clean Chevron */}
              <div className="text-[#4a5f37] dark:text-[#d5dcc8] shrink-0 ms-2">
                {isLangDropdownOpen ? (
                  <ChevronUp className="w-5 h-5" strokeWidth={2.2} />
                ) : (
                  <ChevronDown className="w-5 h-5" strokeWidth={2.2} />
                )}
              </div>
            </button>

            {/* Expandable Dropdown List */}
            {isLangDropdownOpen && (
              <div
                id="language-dropdown-menu"
                className="mt-2 p-1.5 rounded-[22px] bg-white/95 dark:bg-[#121c0d]/95 backdrop-blur-lg border border-[#c7d7b3] dark:border-[#3c5128] shadow-xl dark:shadow-[0_18px_42px_rgba(2,6,1,0.85)] space-y-1 animate-in fade-in slide-in-from-top-2 duration-150"
              >
                {/* Option 1: تلقائي */}
                <button
                  id="btn-lang-auto"
                  type="button"
                  onClick={() => {
                    onLanguageChange('auto');
                    setIsLangDropdownOpen(false);
                  }}
                  className={`w-full px-3.5 py-2 rounded-[16px] text-start flex items-center justify-between gap-2 transition cursor-pointer min-h-[42px] ${
                    languageChoice === 'auto'
                      ? 'bg-[#e6f4ce] dark:bg-[#233418] text-[#142209] dark:text-[#d2f365] font-bold'
                      : 'text-[#28391c] dark:text-[#dfe6d5] hover:bg-[#f2f8e8] dark:hover:bg-[#1b2913]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-sm leading-tight">{t.langAuto}</span>
                    {deviceDetection.isUnsupported ? (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-normal truncate">
                        {effectiveLanguage === 'ar'
                          ? 'غير مدعومة'
                          : effectiveLanguage === 'fa'
                          ? 'پشتیبانی‌نشده'
                          : effectiveLanguage === 'ku'
                          ? 'بەردەست نییە'
                          : effectiveLanguage === 'tk'
                          ? 'قولدانیلمایار'
                          : 'Unsupported'}
                      </span>
                    ) : (
                      <span className="text-xs text-[#5d714a] dark:text-[#98a688] font-normal leading-tight">
                        ({deviceDetection.effectiveLang === 'ar'
                          ? 'العربية'
                          : deviceDetection.effectiveLang === 'fa'
                            ? 'فارسی'
                            : deviceDetection.effectiveLang === 'ku'
                              ? 'کوردی'
                              : deviceDetection.effectiveLang === 'tk'
                                ? 'تورکمنچه'
                                : 'English'})
                      </span>
                    )}
                  </div>
                  {languageChoice === 'auto' && (
                    <Check className="w-4 h-4 text-[#5f9e1a] dark:text-[#c9ec5e] shrink-0" />
                  )}
                </button>

                {/* English */}
                <button
                  id="btn-lang-en"
                  type="button"
                  onClick={() => {
                    onLanguageChange('en');
                    setIsLangDropdownOpen(false);
                  }}
                  className={`w-full px-3.5 py-2 rounded-[16px] text-start flex items-center justify-between gap-2 transition cursor-pointer min-h-[42px] ${
                    languageChoice === 'en'
                      ? 'bg-[#e6f4ce] dark:bg-[#233418] text-[#142209] dark:text-[#d2f365] font-bold'
                      : 'text-[#28391c] dark:text-[#dfe6d5] hover:bg-[#f2f8e8] dark:hover:bg-[#1b2913]'
                  }`}
                >
                  <span className="text-sm font-sans leading-tight">English</span>
                  {languageChoice === 'en' && (
                    <Check className="w-4 h-4 text-[#5f9e1a] dark:text-[#c9ec5e] shrink-0" />
                  )}
                </button>

                {/* العربية */}
                <button
                  id="btn-lang-ar"
                  type="button"
                  onClick={() => {
                    onLanguageChange('ar');
                    setIsLangDropdownOpen(false);
                  }}
                  className={`w-full px-3.5 py-2 rounded-[16px] text-start flex items-center justify-between gap-2 transition cursor-pointer min-h-[42px] ${
                    languageChoice === 'ar'
                      ? 'bg-[#e6f4ce] dark:bg-[#233418] text-[#142209] dark:text-[#d2f365] font-bold'
                      : 'text-[#28391c] dark:text-[#dfe6d5] hover:bg-[#f2f8e8] dark:hover:bg-[#1b2913]'
                  }`}
                >
                  <span className="text-sm font-arabic leading-tight">العربية</span>
                  {languageChoice === 'ar' && (
                    <Check className="w-4 h-4 text-[#5f9e1a] dark:text-[#c9ec5e] shrink-0" />
                  )}
                </button>

                {/* فارسی */}
                <button
                  id="btn-lang-fa"
                  type="button"
                  onClick={() => {
                    onLanguageChange('fa');
                    setIsLangDropdownOpen(false);
                  }}
                  className={`w-full px-3.5 py-2 rounded-[16px] text-start flex items-center justify-between gap-2 transition cursor-pointer min-h-[42px] ${
                    languageChoice === 'fa'
                      ? 'bg-[#e6f4ce] dark:bg-[#233418] text-[#142209] dark:text-[#d2f365] font-bold'
                      : 'text-[#28391c] dark:text-[#dfe6d5] hover:bg-[#f2f8e8] dark:hover:bg-[#1b2913]'
                  }`}
                >
                  <span className="text-sm font-arabic leading-tight">فارسی</span>
                  {languageChoice === 'fa' && (
                    <Check className="w-4 h-4 text-[#5f9e1a] dark:text-[#c9ec5e] shrink-0" />
                  )}
                </button>

                {/* کوردی */}
                <button
                  id="btn-lang-ku"
                  type="button"
                  onClick={() => {
                    onLanguageChange('ku');
                    setIsLangDropdownOpen(false);
                  }}
                  className={`w-full px-3.5 py-2 rounded-[16px] text-start flex items-center justify-between gap-2 transition cursor-pointer min-h-[42px] ${
                    languageChoice === 'ku'
                      ? 'bg-[#e6f4ce] dark:bg-[#233418] text-[#142209] dark:text-[#d2f365] font-bold'
                      : 'text-[#28391c] dark:text-[#dfe6d5] hover:bg-[#f2f8e8] dark:hover:bg-[#1b2913]'
                  }`}
                >
                  <span className="text-sm font-arabic leading-tight">کوردی</span>
                  {languageChoice === 'ku' && (
                    <Check className="w-4 h-4 text-[#5f9e1a] dark:text-[#c9ec5e] shrink-0" />
                  )}
                </button>

                {/* تورکمنچه */}
                <button
                  id="btn-lang-tk"
                  type="button"
                  onClick={() => {
                    onLanguageChange('tk');
                    setIsLangDropdownOpen(false);
                  }}
                  className={`w-full px-3.5 py-2 rounded-[16px] text-start flex items-center justify-between gap-2 transition cursor-pointer min-h-[42px] ${
                    languageChoice === 'tk'
                      ? 'bg-[#e6f4ce] dark:bg-[#233418] text-[#142209] dark:text-[#d2f365] font-bold'
                      : 'text-[#28391c] dark:text-[#dfe6d5] hover:bg-[#f2f8e8] dark:hover:bg-[#1b2913]'
                  }`}
                >
                  <span className="text-sm font-arabic leading-tight">تورکمنچه</span>
                  {languageChoice === 'tk' && (
                    <Check className="w-4 h-4 text-[#5f9e1a] dark:text-[#c9ec5e] shrink-0" />
                  )}
                </button>
              </div>
            )}
          </div>
        </section>

        {/* ======================================================== */}
        {/* 2. THEME SETTINGS (مظهر التطبيق (THEME))                 */}
        {/* ======================================================== */}
        <section id="section-theme-settings" className="space-y-2.5">
          <div className="flex items-center gap-2.5 px-1.5">
            <PaletteLimeIcon className="w-[22px] h-[22px] text-[#6aa822] dark:text-[#98dc44] shrink-0" />
            <h2 className="text-[15px] sm:text-base font-bold text-[#18270f] dark:text-[#f1f5ec]">
              {t.appThemeTitle}
            </h2>
          </div>

          {/* Outer segmented track */}
          <div className="p-[7px] rounded-[26px] bg-[#dde8cd]/90 dark:bg-gradient-to-b dark:from-[#141d0f]/95 dark:to-[#0f170b]/95 border border-[#c6d6b1] dark:border-[#324422]/90 shadow-xs dark:shadow-[inset_0_1px_0_rgba(164,218,88,0.14),0_10px_26px_rgba(4,9,2,0.5)] grid grid-cols-3 gap-2">
            {/* 1. النظام (System) */}
            <button
              id="btn-theme-system"
              type="button"
              onClick={() => onThemeChange('system')}
              className={`min-h-[50px] py-2.5 px-2 rounded-[19px] flex items-center justify-center gap-2 text-[14px] sm:text-[15px] transition-all cursor-pointer active:scale-[0.98] ${
                themeChoice === 'system'
                  ? 'bg-gradient-to-b from-[#d5ef6e] via-[#c6ea5c] to-[#b8e24f] text-[#0c1506] font-bold border border-[#e7fc95]/85 shadow-[0_4px_18px_rgba(186,232,72,0.3),inset_0_1px_0_rgba(255,255,255,0.45)]'
                  : 'bg-white/75 dark:bg-gradient-to-b dark:from-[#212c1a]/95 dark:to-[#1a2414]/95 text-[#2d3e20] dark:text-[#e7ece0] font-medium border border-[#c7d5b5] dark:border-[#303e25]/85 hover:bg-white dark:hover:border-[#496033]'
              }`}
            >
              <SystemAutoIcon className="w-[18px] h-[18px] shrink-0" />
              <span>{t.themeAuto}</span>
            </button>

            {/* 2. نهاري (Light) */}
            <button
              id="btn-theme-light"
              type="button"
              onClick={() => onThemeChange('light')}
              className={`min-h-[50px] py-2.5 px-2 rounded-[19px] flex items-center justify-center gap-2 text-[14px] sm:text-[15px] transition-all cursor-pointer active:scale-[0.98] ${
                themeChoice === 'light'
                  ? 'bg-gradient-to-b from-[#d5ef6e] via-[#c6ea5c] to-[#b8e24f] text-[#0c1506] font-bold border border-[#e7fc95]/85 shadow-[0_4px_18px_rgba(186,232,72,0.3),inset_0_1px_0_rgba(255,255,255,0.45)]'
                  : 'bg-white/75 dark:bg-gradient-to-b dark:from-[#212c1a]/95 dark:to-[#1a2414]/95 text-[#2d3e20] dark:text-[#e7ece0] font-medium border border-[#c7d5b5] dark:border-[#303e25]/85 hover:bg-white dark:hover:border-[#496033]'
              }`}
            >
              <SunPillIcon className="w-[18px] h-[18px] shrink-0" />
              <span>{t.themeLight}</span>
            </button>

            {/* 3. ليلي (Dark) */}
            <button
              id="btn-theme-dark"
              type="button"
              onClick={() => onThemeChange('dark')}
              className={`min-h-[50px] py-2.5 px-2 rounded-[19px] flex items-center justify-center gap-2 text-[14px] sm:text-[15px] transition-all cursor-pointer active:scale-[0.98] ${
                themeChoice === 'dark'
                  ? 'bg-gradient-to-b from-[#d5ef6e] via-[#c6ea5c] to-[#b8e24f] text-[#0c1506] font-bold border border-[#e7fc95]/85 shadow-[0_4px_18px_rgba(186,232,72,0.3),inset_0_1px_0_rgba(255,255,255,0.45)]'
                  : 'bg-white/75 dark:bg-gradient-to-b dark:from-[#212c1a]/95 dark:to-[#1a2414]/95 text-[#2d3e20] dark:text-[#e7ece0] font-medium border border-[#c7d5b5] dark:border-[#303e25]/85 hover:bg-white dark:hover:border-[#496033]'
              }`}
            >
              <MoonPillIcon className="w-[18px] h-[18px] shrink-0" />
              <span>{t.themeDark}</span>
            </button>
          </div>
        </section>

        {/* ======================================================== */}
        {/* 3. DATA & STORAGE SETTINGS (البيانات والتخزين)           */}
        {/* ======================================================== */}
        <section id="section-storage-settings" className="space-y-2.5">
          <div className="flex items-center gap-2.5 px-1.5">
            <StorageDriveIcon className="w-[22px] h-[22px] text-[#6aa822] dark:text-[#98dc44] shrink-0" />
            <h2 className="text-[15px] sm:text-base font-bold text-[#18270f] dark:text-[#f1f5ec]">
              {t.dataAndStorageTitle}
            </h2>
          </div>

          <button
            id="btn-open-storage"
            type="button"
            onClick={onOpenStorage}
            className="w-full px-4 py-4 rounded-[24px] bg-white/85 dark:bg-gradient-to-b dark:from-[#1b2814]/95 dark:via-[#152010]/95 dark:to-[#192512]/95 border border-[#c7d7b3] dark:border-[#384b25]/95 shadow-sm dark:shadow-[inset_0_1px_0_rgba(170,224,92,0.2),0_10px_28px_rgba(4,9,2,0.58)] hover:border-[#8dc248] dark:hover:border-[#516d36] transition flex items-center justify-between text-start cursor-pointer active:scale-[0.992] group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              {/* Squircle icon badge */}
              <div className="w-11 h-11 rounded-[14px] bg-[#eaf3dc] dark:bg-[#2a3820]/95 border border-[#c8d8b3] dark:border-[#3f532f]/75 text-[#496331] dark:text-[#d7d9b3] flex items-center justify-center shrink-0 group-hover:scale-[1.03] transition-transform">
                <StorageDriveIcon className="w-[22px] h-[22px]" />
              </div>

              {/* 2-Line Stack */}
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-[15px] sm:text-base text-[#17250e] dark:text-[#f1f5ec] leading-snug">
                  {t.storageTitle}
                </span>
                <span className="text-xs text-[#596d46] dark:text-[#9aa28d] mt-0.5 leading-snug truncate">
                  {t.storageSubtitle}
                </span>
              </div>
            </div>

            {/* Trailing Chevron */}
            <div className="text-[#4a5f37] dark:text-[#d5dcc8] group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 transition-transform shrink-0 ms-2">
              {isRTL ? (
                <ChevronLeft className="w-5 h-5" strokeWidth={2.2} />
              ) : (
                <ChevronRight className="w-5 h-5" strokeWidth={2.2} />
              )}
            </div>
          </button>
        </section>
      </main>

      {/* Bottom-left version number matching reference mockup corner */}
      <footer
        dir="ltr"
        className="fixed bottom-4 left-5 z-20 pointer-events-none select-none"
      >
        <span
          id="app-version-tag"
          className="text-[13px] font-sans font-normal text-[#384b29]/85 dark:text-[#bcc5b3]/90 tracking-wide"
        >
          1.5
        </span>
      </footer>
    </div>
  );
}
