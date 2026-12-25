import { useState, useEffect } from 'react';
import {
  type LanguageChoice,
  type EffectiveLanguage,
  type ThemeChoice,
  getInitialSettings,
  saveLanguageChoice,
  saveThemeChoice,
  applyThemeToDOM,
  detectDeviceLanguage,
  TRANSLATIONS,
} from '../services/settings';

export function useAppSettings() {
  const [languageChoice, setLanguageChoice] = useState<LanguageChoice>(() => getInitialSettings().languageChoice);
  const [themeChoice, setThemeChoice] = useState<ThemeChoice>(() => {
    const initial = getInitialSettings().themeChoice;
    applyThemeToDOM(initial);
    return initial;
  });

  // Compute effective language based on choice + device detection
  const effectiveLanguage: EffectiveLanguage = languageChoice === 'auto'
    ? detectDeviceLanguage().effectiveLang
    : languageChoice;

  const isRTL = effectiveLanguage === 'ar' || effectiveLanguage === 'fa' || effectiveLanguage === 'ku' || effectiveLanguage === 'tk';
  const t = TRANSLATIONS[effectiveLanguage] || TRANSLATIONS.ar;

  // Sync document attributes (dir, lang)
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = effectiveLanguage;
      document.documentElement.dir = isRTL ? 'rtl' : 'ltr';
    }
  }, [effectiveLanguage, isRTL]);

  // Sync theme with DOM and listen to OS changes when in system mode
  useEffect(() => {
    if (typeof document === 'undefined') return;
    applyThemeToDOM(themeChoice);

    if (themeChoice === 'system') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const listener = () => {
        applyThemeToDOM('system');
      };
      mediaQuery.addEventListener('change', listener);
      return () => mediaQuery.removeEventListener('change', listener);
    }
  }, [themeChoice]);

  const updateLanguage = (choice: LanguageChoice) => {
    setLanguageChoice(choice);
    saveLanguageChoice(choice);
  };

  const updateTheme = (choice: ThemeChoice) => {
    applyThemeToDOM(choice);
    setThemeChoice(choice);
    saveThemeChoice(choice);
  };

  return {
    languageChoice,
    themeChoice,
    effectiveLanguage,
    isRTL,
    t,
    updateLanguage,
    updateTheme,
  };
}
