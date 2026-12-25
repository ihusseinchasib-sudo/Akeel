import type { DayRecord } from '../types';
import { formatCustomArabicDate, parseDateStr } from './db';

export interface WidgetDataPayload {
  title: string;
  formattedDateLabel: string;
  dayName: string;
  dateStr: string;
  totalCalories: number;
  protein: number;
  carbs: number;
  fat: number;
  updatedAt: number;
}

export const WIDGET_STORAGE_KEY = 'akeel_widget_today_data';
export const WIDGET_CHANNEL_NAME = 'akeel_widget_sync';
export const WIDGET_TAG = 'akeel-calorie-widget';

// Helper to extract macros from a DayRecord
export function extractMacrosFromRecord(record: DayRecord): { protein: number; carbs: number; fat: number } {
  let p = 0;
  let c = 0;
  let f = 0;
  if (record && record.meals) {
    const allMeals = [
      ...(record.meals.breakfast || []),
      ...(record.meals.lunch || []),
      ...(record.meals.dinner || []),
      ...(record.meals.snack || []),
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
  };
}

// Convert DayRecord to live WidgetDataPayload
export function buildWidgetPayload(record: DayRecord): WidgetDataPayload {
  const { protein, carbs, fat } = extractMacrosFromRecord(record);
  
  let formattedDate = record.formattedDateLabel;
  if (!formattedDate && record.dateStr) {
    try {
      const d = parseDateStr(record.dateStr);
      formattedDate = formatCustomArabicDate(d).formattedDateLabel;
    } catch {
      formattedDate = record.dateStr;
    }
  }

  return {
    title: 'إجمالي سعرات اليوم',
    formattedDateLabel: formattedDate || formatCustomArabicDate(new Date()).formattedDateLabel,
    dayName: record.dayName || formatCustomArabicDate(new Date()).dayName,
    dateStr: record.dateStr,
    totalCalories: Math.round(record.totalCalories || 0),
    protein,
    carbs,
    fat,
    updatedAt: Date.now(),
  };
}

// Persist and broadcast widget data across app, standalone widget page, and service worker
export function syncWidgetData(record: DayRecord): WidgetDataPayload {
  const payload = buildWidgetPayload(record);

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(WIDGET_STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {
      console.warn('[WidgetManager] LocalStorage write failed:', e);
    }

    // Broadcast channel for instantaneous cross-tab and standalone widget page update
    try {
      if ('BroadcastChannel' in window) {
        const bc = new BroadcastChannel(WIDGET_CHANNEL_NAME);
        bc.postMessage(payload);
        bc.close();
      }
    } catch (e) {
      // Ignore broadcast errors
    }

    // Notify Service Worker for Widget API updates
    try {
      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({
          type: 'UPDATE_WIDGET_DATA',
          data: payload,
        });
      }
    } catch (e) {
      // Ignore SW message errors
    }
  }

  return payload;
}

// Retrieve cached widget data
export function getCachedWidgetData(): WidgetDataPayload {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(WIDGET_STORAGE_KEY);
      if (raw) {
        return JSON.parse(raw);
      }
    } catch {
      // fallback below
    }
  }

  const { dayName, formattedDateLabel } = formatCustomArabicDate(new Date());
  return {
    title: 'إجمالي سعرات اليوم',
    formattedDateLabel,
    dayName,
    dateStr: new Date().toISOString().slice(0, 10),
    totalCalories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    updatedAt: Date.now(),
  };
}

// Widget API registration for Chromium / Android Web App Widget support
export async function registerAppWidget(): Promise<{
  supported: boolean;
  activeWidgets?: any[];
  message: string;
}> {
  if (typeof window === 'undefined') {
    return { supported: false, message: 'غير متوفر خارج المتصفح' };
  }

  const w = (window as any).widgets || (navigator as any).widgets;
  if (w && typeof w.getByTag === 'function') {
    try {
      const widgetList = await w.getByTag(WIDGET_TAG);
      if (widgetList && widgetList.length > 0) {
        return {
          supported: true,
          activeWidgets: widgetList,
          message: 'الويدجيت نشط حالياً على النظام',
        };
      } else {
        return {
          supported: true,
          activeWidgets: [],
          message: 'ميزة الويدجيت مدعومة! يمكنك إضافته إلى شاشة النظام من قائمة التطبيقات المثبتة.',
        };
      }
    } catch (error: any) {
      console.warn('[WidgetManager] Widget API call error:', error);
      return {
        supported: true,
        message: `تم التحقق من الـ Widget API (${error.message || 'جاهز للاستخدام'})`,
      };
    }
  }

  return {
    supported: false,
    message: 'الـ Widget API المباشر غير مدعوم في هذا المتصفح، يمكنك استخدام رابط الويدجيت المستقل أو إضافته كشاشة رئيسية.',
  };
}
