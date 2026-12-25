import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import {
  Camera,
  Trash2,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  UtensilsCrossed,
  AlertTriangle,
  Image as ImageIcon,
  RefreshCw,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Pencil,
  Lightbulb,
  Square,
  ScanBarcode,
  Mic,
} from 'lucide-react';
import { validateFoodInput, type ValidationResult } from '../utils/foodValidator';
import { LOADING_TIPS } from '../data/loadingTips';
import { TRANSLATIONS, type EffectiveLanguage } from '../services/settings';
import { processImageFiles } from '../utils/imageUtils';
import { SavedMealsModal } from './SavedMealsModal';
import {
  addSavedMeal,
  buildMealInputKey,
  deleteSavedMeal,
  deriveSavedMealTitle,
  findMatchingSavedMeal,
  isMealSaved,
  type SavedMeal,
} from '../services/savedMealsService';
import {
  getCachedMealCalculation,
  triggerSilentBackgroundCalculation,
} from '../services/mealCalculationService';

interface TextDetailsStepProps {
  photos: string[];
  notes: string;
  onPhotosChange: (photos: string[]) => void;
  onNotesChange: (notes: string) => void;
  onRequestAddPhotos: () => void;
  onRequestScanBarcode?: () => void;
  onSubmit: (notes: string) => void;
  onCancelCalculation?: () => void;
  onBack: () => void;
  onDiscardDraft?: () => void;
  isLoading: boolean;
  effectiveLanguage?: EffectiveLanguage;
  isRTL?: boolean;
  errorMessage?: string | null;
  onClearError?: () => void;
}

/**
 * Custom layered two-frame stacked photo illustration with bright chartreuse (+) badge
 * matching the mockup centerpiece 1:1.
 */
function StackedPhotoPlusIllustration({ isDragging }: { isDragging: boolean }) {
  return (
    <div
      className={`relative w-[96px] h-[78px] flex items-center justify-center transition-transform duration-300 ${
        isDragging ? 'scale-105' : ''
      }`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 112 92"
        fill="none"
        className="w-full h-full"
      >
        {/* Back tilted photo frame */}
        <g transform="translate(26, 6) rotate(9)">
          <rect
            x="0"
            y="0"
            width="64"
            height="48"
            rx="10"
            className="fill-[#dfe8cf]/70 dark:fill-[#293820]/65 stroke-[#9fb189] dark:stroke-[#556844]"
            strokeWidth="2.2"
          />
          <path
            d="M11 35 L23 22 L33 31 L42 24 L53 35"
            className="stroke-[#90a379] dark:stroke-[#4c5e3c]"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Front tilted photo frame */}
        <g transform="translate(11, 22) rotate(-8)">
          <rect
            x="0"
            y="0"
            width="68"
            height="50"
            rx="11"
            className="fill-[#e9f2da]/95 dark:fill-[#394b2d]/85 stroke-[#5e7446] dark:stroke-[#a3b590]"
            strokeWidth="2.5"
          />
          {/* Sun / moon circle inside frame */}
          <circle
            cx="21"
            cy="17"
            r="4.2"
            className="fill-[#5e7446] dark:fill-[#b3c2a1]"
          />
          {/* Landscape hills inside frame */}
          <path
            d="M11 39 L24 26 L33 34 L44 21 L57 39 Z"
            className="fill-[#7c945f]/65 dark:fill-[#8da07a]/75 stroke-[#556b3e] dark:stroke-[#bac8aa]"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </g>

        {/* Vibrant chartreuse-lime (+) circular badge */}
        <g transform="translate(65, 50)">
          <circle
            cx="15"
            cy="15"
            r="14.5"
            className="fill-[#c5ef56] stroke-[#0e1a09] dark:stroke-[#162310]"
            strokeWidth="2.2"
          />
          <path
            d="M15 9.2 V20.8 M9.2 15 H20.8"
            stroke="#0e1808"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </div>
  );
}

export function TextDetailsStep({
  photos,
  notes,
  onPhotosChange,
  onNotesChange,
  onRequestAddPhotos,
  onRequestScanBarcode,
  onSubmit,
  onCancelCalculation,
  onBack,
  onDiscardDraft,
  isLoading,
  effectiveLanguage = 'ar',
  isRTL = true,
  errorMessage,
  onClearError,
}: TextDetailsStepProps) {
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [tipIndex, setTipIndex] = useState(() => Math.floor(Math.random() * LOADING_TIPS.length));
  const [fadeAnim, setFadeAnim] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessingUpload, setIsProcessingUpload] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Saved meals picker modal state & single-tap save / long-press open logic
  const [isSavedMealsOpen, setIsSavedMealsOpen] = useState(false);
  const [savedMealsVersion, setSavedMealsVersion] = useState(0);
  const [saveFeedback, setSaveFeedback] = useState<{
    text: string;
    tone: 'success' | 'info' | 'warning';
  } | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tipFadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isLongPressTriggeredRef = useRef(false);

  const stepCopy = useMemo(() => {
    const map: Record<
      EffectiveLanguage,
      {
        emptySaveWarning: string;
        photoMealSingle: string;
        photoMealCount: (n: number) => string;
        removedFromSaved: string;
        savedSuccess: string;
        bookmarkTitle: string;
        bookmarkAria: string;
        bookmarkHint: string;
        galleryShort: string;
        cameraShort: string;
        loadingShort: string;
        mealPhotoAlt: (n: number) => string;
      }
    > = {
      ar: {
        emptySaveWarning: 'اكتب وصف الوجبة أولاً لحفظها، أو اضغط مطولاً لفتح المحفوظات',
        photoMealSingle: 'وجبة مصورة',
        photoMealCount: (n) => `وجبة مصورة (${n})`,
        removedFromSaved: 'تمت إزالة الوجبة من المحفوظات',
        savedSuccess: 'تم حفظ الوجبة في المحفوظات بنجاح',
        bookmarkTitle: 'ضغطة واحدة: حفظ النص كوجبة في المحفوظات • ضغطة طويلة: فتح قائمة المحفوظات للإضافة',
        bookmarkAria: 'حفظ الوجبة بضغطة أو فتح المحفوظات بضغطة مطولة',
        bookmarkHint: 'ضغطة للحفظ في المحفوظات • ضغطة طويلة لفتح القائمة',
        galleryShort: 'المعرض',
        cameraShort: 'كاميرا',
        loadingShort: 'جارٍ التحميل...',
        mealPhotoAlt: (n) => `صورة الوجبة ${n}`,
      },
      en: {
        emptySaveWarning: 'Write a meal description first to save, or long-press to open saved meals',
        photoMealSingle: 'Photo Meal',
        photoMealCount: (n) => `Photo Meal (${n})`,
        removedFromSaved: 'Removed from saved meals',
        savedSuccess: 'Meal saved to saved meals',
        bookmarkTitle: 'Tap once: save description to Saved Meals • Long press: open Saved Meals list',
        bookmarkAria: 'Tap to save meal, long press to open saved meals',
        bookmarkHint: 'Tap bookmark to save • Long press for list',
        galleryShort: 'Gallery',
        cameraShort: 'Camera',
        loadingShort: 'Loading...',
        mealPhotoAlt: (n) => `Meal photo ${n}`,
      },
      fa: {
        emptySaveWarning: 'ابتدا توضیحات وعده را بنویسید تا ذخیره شود، یا برای باز کردن لیست نگه دارید',
        photoMealSingle: 'وعده تصویری',
        photoMealCount: (n) => `وعده تصویری (${n})`,
        removedFromSaved: 'از غذاهای ذخیره‌شده حذف شد',
        savedSuccess: 'وعده با موفقیت در لیست ذخیره‌شده‌ها ثبت شد',
        bookmarkTitle: 'یک ضربه: ذخیره در لیست • نگه داشتن: باز کردن لیست غذاهای ذخیره‌شده',
        bookmarkAria: 'ذخیره غذا با ضربه یا باز کردن لیست با نگه داشتن',
        bookmarkHint: 'یک ضربه برای ذخیره • نگه دارید برای باز کردن لیست',
        galleryShort: 'گالری',
        cameraShort: 'دوربین',
        loadingShort: 'در حال بارگذاری...',
        mealPhotoAlt: (n) => `تصویر وعده ${n}`,
      },
      ku: {
        emptySaveWarning: 'سەرەتا وەسفی ژەمەکە بنووسە بۆ پاشەکەوتکردن، یان پەنجەی لەسەر ڕابگرە بۆ کردنەوەی لیستەکە',
        photoMealSingle: 'ژەمی وێنەدار',
        photoMealCount: (n) => `ژەمی وێنەدار (${n})`,
        removedFromSaved: 'لە پاشەکەوتکراوەکان سڕایەوە',
        savedSuccess: 'ژەمەکە بە سەرکەوتوویی پاشەکەوت کرا',
        bookmarkTitle: 'یەک گرتە: پاشەکەوتکردن • ڕاگرتن: کردنەوەی لیستی پاشەکەوتکراوەکان',
        bookmarkAria: 'پاشەکەوتکردنی ژەم بە یەک گرتە یان کردنەوەی لیست بە ڕاگرتن',
        bookmarkHint: 'گرتەیەک بۆ پاشەکەوت • ڕاگرتن بۆ کردنەوەی لیست',
        galleryShort: 'گەلەری',
        cameraShort: 'کامێرا',
        loadingShort: 'باردەکرێت...',
        mealPhotoAlt: (n) => `وێنەی ژەم ${n}`,
      },
      tk: {
        emptySaveWarning: 'یاددا ساقلاماق ئۆچین ایلکی ناهارنیڭ دۆشۆندیریشینی یازیڭ یا-دا ساناوی آچماق ئۆچین اوزین باسیڭ',
        photoMealSingle: 'سوراتلی ناهار',
        photoMealCount: (n) => `سوراتلی ناهار (${n})`,
        removedFromSaved: 'یاددا ساقلانان ناهارلاردان آیریلدی',
        savedSuccess: 'ناهار یاددا ساقلانانلارا قوشولدی',
        bookmarkTitle: 'بیر گئزەک باسیڭ: یاددا ساقلا • اوزین باسیڭ: یاددا ساقلانان ساناوی آچ',
        bookmarkAria: 'ساقلاماق ئۆچین باسیڭ یا-دا ساناو ئۆچین اوزین باسیڭ',
        bookmarkHint: 'ساقلاماق ئۆچین باسیڭ • ساناو ئۆچین اوزین باسیڭ',
        galleryShort: 'گالەرەیا',
        cameraShort: 'کامەرا',
        loadingShort: 'یۆکلەنیار...',
        mealPhotoAlt: (n) => `ناهار سورتی ${n}`,
      },
    };
    return map[effectiveLanguage] || map.ar;
  }, [effectiveLanguage]);

  useEffect(() => {
    const handleUpdate = () => {
      setSavedMealsVersion((v) => v + 1);
    };
    window.addEventListener('akeel_saved_meals_changed', handleUpdate);
    return () => {
      window.removeEventListener('akeel_saved_meals_changed', handleUpdate);
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
      if (longPressResetTimerRef.current) clearTimeout(longPressResetTimerRef.current);
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
      if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
      if (tipFadeTimerRef.current) clearTimeout(tipFadeTimerRef.current);
    };
  }, []);

  const showSaveFeedback = useCallback(
    (text: string, tone: 'success' | 'info' | 'warning' = 'success') => {
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
      }
      setSaveFeedback({ text, tone });
      feedbackTimerRef.current = setTimeout(() => {
        setSaveFeedback(null);
        feedbackTimerRef.current = null;
      }, 2800);
    },
    []
  );

  const handlePressStart = () => {
    isLongPressTriggeredRef.current = false;
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
    }
    longPressTimerRef.current = setTimeout(() => {
      longPressTimerRef.current = null;
      isLongPressTriggeredRef.current = true;
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try {
          navigator.vibrate([35]);
        } catch {
          // ignore
        }
      }
      setIsSavedMealsOpen(true);
    }, 350);
  };

  const handlePressEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (isLongPressTriggeredRef.current) {
      if (longPressResetTimerRef.current) clearTimeout(longPressResetTimerRef.current);
      longPressResetTimerRef.current = setTimeout(() => {
        isLongPressTriggeredRef.current = false;
        longPressResetTimerRef.current = null;
      }, 150);
    }
  };

  const handleSingleTapSave = () => {
    flushNotes();
    const trimmedText = localNotesRef.current.trim();
    const hasPhotos = photos.length > 0;

    if (!trimmedText && !hasPhotos) {
      showSaveFeedback(stepCopy.emptySaveWarning, 'warning');
      textareaRef.current?.focus();
      return;
    }

    const inputKey = buildMealInputKey(trimmedText, photos);
    const defaultPhotoTitle =
      hasPhotos && photos.length > 1
        ? stepCopy.photoMealCount(photos.length)
        : stepCopy.photoMealSingle;
    const mealTitle = trimmedText ? deriveSavedMealTitle(trimmedText) : defaultPhotoTitle;

    const existing = findMatchingSavedMeal({
      name: mealTitle,
      notes: trimmedText,
      inputKey,
    });

    if (existing) {
      deleteSavedMeal(existing.id);
      showSaveFeedback(stepCopy.removedFromSaved, 'info');
      return;
    }

    const cached = getCachedMealCalculation(trimmedText, photos, effectiveLanguage);
    const resolvedTitle =
      cached && !trimmedText && cached.dishes?.[0]?.name
        ? cached.dishes[0].name
        : mealTitle;

    const created = addSavedMeal({
      name: resolvedTitle,
      calories: cached?.estimatedCalories || 0,
      nutrients: cached?.nutrients || { protein: 0, carbs: 0, fat: 0 },
      dishes: cached?.dishes || [],
      summary: cached?.summary || (trimmedText && trimmedText !== mealTitle ? trimmedText : ''),
      notes: trimmedText,
      image: photos[0],
      inputKey,
      needsBackgroundCalc: !cached,
    });

    if (!cached) {
      void triggerSilentBackgroundCalculation(
        trimmedText,
        photos,
        effectiveLanguage,
        created.id
      );
    }

    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate([35, 25, 35]);
      } catch {
        // ignore
      }
    }

    showSaveFeedback(stepCopy.savedSuccess, 'success');
  };

  const handleBookmarkClick = () => {
    if (isLongPressTriggeredRef.current) {
      isLongPressTriggeredRef.current = false;
      return;
    }
    handleSingleTapSave();
  };

  // Local state for meal description to achieve 100% lag-free, instant typing
  const [localNotes, setLocalNotes] = useState(notes);
  const localNotesRef = useRef(notes);
  const lastSentNotesRef = useRef(notes);
  const isUserTypingRef = useRef(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const formatSavedMealText = (meal: SavedMeal): string => {
    const rawNotes = meal.notes?.trim();
    if (rawNotes) return rawNotes;
    if (meal.dishes && meal.dishes.length > 1) {
      return meal.dishes
        .map((d) => (d.portion ? `${d.name} (${d.portion})` : d.name))
        .join(isRTL ? '، ' : ', ');
    }
    return meal.name.trim();
  };

  const handleMealPicked = (meal: SavedMeal) => {
    const pickedText = formatSavedMealText(meal);
    if (!pickedText) return;

    const existing = localNotesRef.current.trim();
    const newNotes = existing ? `${existing}\n${pickedText}` : pickedText;

    setLocalNotes(newNotes);
    localNotesRef.current = newNotes;
    lastSentNotesRef.current = newNotes;
    onNotesChange(newNotes);

    if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
    focusTimerRef.current = setTimeout(() => {
      focusTimerRef.current = null;
      const el = textareaRef.current;
      if (el) {
        el.focus();
        const len = newNotes.length;
        el.setSelectionRange(len, len);
      }
    }, 60);
  };

  const isCurrentNoteSaved = useMemo(() => {
    const trimmed = localNotes.trim();
    if (!trimmed && photos.length === 0) return false;
    return isMealSaved({
      notes: trimmed,
      name: trimmed ? deriveSavedMealTitle(trimmed) : '',
      inputKey: buildMealInputKey(trimmed, photos),
    });
  }, [localNotes, photos, savedMealsVersion]);

  // Flush any pending text changes to parent
  const flushNotes = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    lastSentNotesRef.current = localNotesRef.current;
    onNotesChange(localNotesRef.current);
  }, [onNotesChange]);

  // Synchronize localNotes ONLY when notes change externally from parent
  useEffect(() => {
    if (notes === lastSentNotesRef.current) {
      return;
    }
    if (isUserTypingRef.current) {
      return;
    }
    if (notes !== localNotesRef.current) {
      setLocalNotes(notes);
      localNotesRef.current = notes;
      lastSentNotesRef.current = notes;
    }
  }, [notes]);

  const handleNotesChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setLocalNotes(val);
    localNotesRef.current = val;
    isUserTypingRef.current = true;

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      lastSentNotesRef.current = val;
      onNotesChange(val);
      debounceTimerRef.current = null;
    }, 250);
  };

  const handleFocus = () => {
    isUserTypingRef.current = true;
  };

  const handleBlur = () => {
    isUserTypingRef.current = false;
    flushNotes();
  };

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        onNotesChange(localNotesRef.current);
      }
    };
  }, [onNotesChange]);

  const [validation, setValidation] = useState<ValidationResult>(() => validateFoodInput(notes));

  useEffect(() => {
    if (!localNotes.trim()) {
      setValidation({ isSuspicious: false, isEdibleFood: true, detectedTerm: null });
      return;
    }
    const timer = setTimeout(() => {
      setValidation(validateFoodInput(localNotes));
    }, 250);
    return () => clearTimeout(timer);
  }, [localNotes]);

  const t = TRANSLATIONS[effectiveLanguage] || TRANSLATIONS.ar;

  useEffect(() => {
    if (!isLoading) return;

    const interval = setInterval(() => {
      setFadeAnim(false);
      if (tipFadeTimerRef.current) clearTimeout(tipFadeTimerRef.current);
      tipFadeTimerRef.current = setTimeout(() => {
        setTipIndex((prev) => (prev + 1) % LOADING_TIPS.length);
        setFadeAnim(true);
        tipFadeTimerRef.current = null;
      }, 250);
    }, 4500);

    return () => {
      clearInterval(interval);
      if (tipFadeTimerRef.current) {
        clearTimeout(tipFadeTimerRef.current);
        tipFadeTimerRef.current = null;
      }
    };
  }, [isLoading]);

  const getTipText = (idx: number) => {
    const tip = LOADING_TIPS[idx] || LOADING_TIPS[0];
    if (effectiveLanguage === 'ku') return tip.ku;
    if (effectiveLanguage === 'fa') return tip.fa;
    if (effectiveLanguage === 'tk') return tip.tk;
    if (effectiveLanguage === 'en') return tip.en;
    return tip.ar;
  };

  const currentTip = getTipText(tipIndex);

  const handleFilesSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsProcessingUpload(true);
    try {
      const newPhotos = await processImageFiles(files, photos.length, 5);
      if (newPhotos.length > 0) {
        onPhotosChange([...photos, ...newPhotos].slice(0, 5));
      }
    } catch (err) {
      console.error('Error processing uploaded photos', err);
    } finally {
      setIsProcessingUpload(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isLoading) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (isLoading) return;
    const files = e.dataTransfer.files;
    if (!files || files.length === 0) return;
    setIsProcessingUpload(true);
    try {
      const newPhotos = await processImageFiles(files, photos.length, 5);
      if (newPhotos.length > 0) {
        onPhotosChange([...photos, ...newPhotos].slice(0, 5));
      }
    } catch (err) {
      console.error('Error handling dropped files', err);
    } finally {
      setIsProcessingUpload(false);
    }
  };

  const removePhoto = (index: number) => {
    const updated = photos.filter((_, i) => i !== index);
    onPhotosChange(updated);
  };

  const handleComplete = () => {
    flushNotes();
    onSubmit(localNotesRef.current.trim());
  };

  const handleBack = () => {
    flushNotes();
    onBack();
  };

  const hasDraftContent = localNotes.trim().length > 0 || photos.length > 0;
  const canSubmit = hasDraftContent && !isLoading;

  return (
    <div
      id="meal-measurement-container"
      dir={isRTL ? 'rtl' : 'ltr'}
      className="relative min-h-screen w-full overflow-x-hidden flex flex-col bg-gradient-to-b from-[#f3f7ec] via-[#ebf2df] to-[#e1ebd2] dark:from-[#0a1606] dark:via-[#0b1707] dark:to-[#071104] text-[#17250e] dark:text-[#f2f6eb] transition-colors"
    >
      {/* Lightweight GPU-isolated atmospheric blur glow layers */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden isolate"
      >
        <div
          className="absolute -top-6 -left-8 w-52 h-52 rounded-full blur-xl transform-gpu opacity-75 dark:opacity-90"
          style={{
            background:
              'radial-gradient(circle, rgba(146, 214, 58, 0.34) 0%, rgba(122, 188, 42, 0.14) 50%, transparent 74%)',
          }}
        />
        <div
          className="absolute top-[40%] -right-10 w-48 h-48 rounded-full blur-xl transform-gpu opacity-65 dark:opacity-80"
          style={{
            background:
              'radial-gradient(circle, rgba(114, 176, 40, 0.24) 0%, rgba(86, 140, 26, 0.08) 52%, transparent 74%)',
          }}
        />
        <div
          className="absolute -bottom-8 left-[18%] w-52 h-36 rounded-full blur-xl transform-gpu opacity-60 dark:opacity-75"
          style={{
            background:
              'radial-gradient(circle, rgba(140, 206, 52, 0.22) 0%, rgba(96, 156, 32, 0.06) 54%, transparent 76%)',
          }}
        />
      </div>

      {/* Hidden native file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleFilesSelected}
      />

      {/* Main Content Container */}
      <div className="relative z-10 w-full max-w-lg mx-auto flex-1 flex flex-col px-4 safe-area-page-pt safe-area-page-pb sm:px-6">
        {/* Top Navigation Header */}
        <header className="flex items-center justify-between gap-2 mb-5">
          {/* Start side: Rounded-square Utensils badge */}
          <div
            className="w-11 h-11 rounded-[15px] shrink-0 flex items-center justify-center bg-[#e8f1d8] dark:bg-[#192613]/95 border border-[#c7d7b3] dark:border-[#3c5128] shadow-[inset_0_1px_0_rgba(184,238,94,0.22),0_4px_12px_rgba(0,0,0,0.08)]"
            aria-hidden="true"
          >
            <UtensilsCrossed className="w-[21px] h-[21px] text-[#17250e] dark:text-[#f4f7ef]" strokeWidth={2} />
          </div>

          {/* Centered Title & Subtitle */}
          <div className="flex-1 text-center px-1 min-w-0">
            <h1 className="font-bold text-[18px] sm:text-[20px] leading-tight tracking-tight text-[#17250e] dark:text-[#f4f7ef] truncate">
              {t.measureMealCalories}
            </h1>
            <p className="text-[11.5px] sm:text-xs text-[#5d6e4e] dark:text-[#96a388] mt-1 leading-snug line-clamp-2">
              {t.measureMealCaloriesSub}
            </p>
          </div>

          {/* End side: Circular Glass Back Arrow Button */}
          <button
            id="btn-back-details"
            type="button"
            onClick={handleBack}
            disabled={isLoading}
            aria-label={t.back}
            title={t.back}
            className="w-11 h-11 rounded-full shrink-0 flex items-center justify-center bg-white/85 dark:bg-[#162310]/95 hover:bg-white dark:hover:bg-[#1e2f16] border border-[#c7d7b3] dark:border-[#4b6430] text-[#17250e] dark:text-[#f2f6eb] shadow-[inset_0_1px_0_rgba(184,238,94,0.24),0_4px_14px_rgba(0,0,0,0.16)] active:scale-95 transition cursor-pointer disabled:opacity-50"
          >
            {isRTL ? (
              <ArrowLeft className="w-[19px] h-[19px]" strokeWidth={2.2} />
            ) : (
              <ArrowRight className="w-[19px] h-[19px]" strokeWidth={2.2} />
            )}
          </button>
        </header>

        {/* CARD 1: Meal Photos Card */}
        <section
          id="dropzone-meal-photos"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`relative isolate overflow-hidden rounded-[26px] p-4 sm:p-5 mb-4 border transition-all ${
            isDragging
              ? 'border-[#86c828] dark:border-[#b7e94c] bg-[#eef7df] dark:bg-[#1e3114] scale-[1.01] shadow-[0_0_0_2px_rgba(183,233,76,0.35)]'
              : 'bg-white/88 dark:bg-gradient-to-br dark:from-[#263a19]/92 dark:via-[#16230f]/95 dark:to-[#111b0b]/96 border-[#ccd9ba] dark:border-[#3d5328] shadow-[0_10px_28px_rgba(32,52,18,0.06)] dark:shadow-[inset_0_1px_0_rgba(188,236,96,0.24),0_14px_34px_rgba(4,9,2,0.56)]'
          }`}
        >
          {/* Compact GPU-promoted top-left chartreuse diffused blur highlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-8 -left-8 w-40 h-40 rounded-full blur-xl transform-gpu opacity-70 dark:opacity-90"
            style={{
              background:
                'radial-gradient(circle, rgba(168, 228, 72, 0.34) 0%, rgba(140, 206, 52, 0.12) 52%, transparent 74%)',
            }}
          />

          {/* Card Header */}
          <div className="relative z-10 flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2 min-w-0">
              <Camera className="w-[18px] h-[18px] text-[#556b3e] dark:text-[#ced6c1] shrink-0" strokeWidth={1.9} />
              <span className="text-[13px] sm:text-sm font-bold text-[#17250e] dark:text-[#eef3e6] truncate">
                {t.mealPhotosLabel}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {hasDraftContent && onDiscardDraft && (
                <button
                  id="btn-discard-draft-details"
                  type="button"
                  onClick={() => setShowDiscardConfirm(true)}
                  disabled={isLoading}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold text-red-700 dark:text-red-300 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 transition cursor-pointer"
                  title={t.discardDraft}
                >
                  <Trash2 className="w-3 h-3" />
                  <span>{t.discardDraft}</span>
                </button>
              )}
            </div>
          </div>

          {photos.length > 0 ? (
            <div className="relative z-10 space-y-3">
              {/* Quick add header actions when photos exist */}
              {photos.length < 5 && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    id="btn-add-device-photo-details"
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isLoading || isProcessingUpload}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#e6f2cf] dark:bg-[#253819] text-[#283c16] dark:text-[#cfe98a] border border-[#bfd49d] dark:border-[#415b29] font-semibold hover:brightness-95 dark:hover:brightness-110 transition cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>{t.uploadFromDevice}</span>
                  </button>
                  <button
                    id="btn-add-more-photos-details"
                    type="button"
                    onClick={onRequestAddPhotos}
                    disabled={isLoading || isProcessingUpload}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#f3f7ec] dark:bg-[#192513] text-[#2b3b1e] dark:text-[#dce4d0] border border-[#ccd9ba] dark:border-[#394d27] font-semibold hover:brightness-95 dark:hover:brightness-110 transition cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{t.captureWithCamera}</span>
                  </button>
                  {onRequestScanBarcode && (
                    <button
                      id="btn-scan-barcode-compact"
                      type="button"
                      onClick={onRequestScanBarcode}
                      disabled={isLoading || isProcessingUpload}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#eaf6d0] dark:bg-[#1d2e14] text-[#254409] dark:text-[#c7eb5d] border border-[#9fd648]/60 dark:border-[#53782e] font-bold hover:brightness-95 dark:hover:brightness-110 transition cursor-pointer"
                    >
                      <ScanBarcode className="w-3.5 h-3.5" />
                      <span>{t.scanBarcode}</span>
                    </button>
                  )}
                </div>
              )}

              {/* Uploaded Photos Grid */}
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                {photos.map((img, idx) => (
                  <div
                    key={idx}
                    className="relative aspect-square rounded-2xl overflow-hidden bg-[#ebf2df] dark:bg-[#141f0e] border border-[#c7d7b3] dark:border-[#3a4f26] group shadow-sm"
                  >
                    <img src={img} alt={stepCopy.mealPhotoAlt(idx + 1)} className="w-full h-full object-cover" />
                    <button
                      id={`btn-remove-photo-${idx}`}
                      type="button"
                      onClick={() => removePhoto(idx)}
                      disabled={isLoading}
                      className="absolute inset-0 bg-black/60 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer"
                      title={t.deleteMeal}
                    >
                      <Trash2 className="w-4 h-4 text-red-300" />
                    </button>
                    <span className="absolute bottom-1.5 end-1.5 bg-black/70 text-[#d4f26d] text-[10px] px-1.5 py-0.5 rounded-full font-mono">
                      #{idx + 1}
                    </span>
                  </div>
                ))}

                {photos.length < 5 && (
                  <div className="aspect-square rounded-2xl border border-dashed border-[#b6c99b] dark:border-[#496231] bg-[#f4f8ee]/80 dark:bg-[#162210]/70 p-1.5 flex flex-col items-center justify-center gap-1.5">
                    <button
                      id="btn-add-photo-upload"
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isLoading || isProcessingUpload}
                      className="w-full flex-1 rounded-xl bg-gradient-to-b from-[#d5f06d] to-[#b8e550] text-[#0c1506] flex flex-col items-center justify-center text-[10px] font-bold transition hover:brightness-105 cursor-pointer"
                      title={t.uploadFromDevice}
                    >
                      <ImageIcon className="w-3.5 h-3.5 mb-0.5" />
                      <span>{t.uploadFromGallery || stepCopy.galleryShort}</span>
                    </button>
                    <button
                      id="btn-add-photo-camera"
                      type="button"
                      onClick={onRequestAddPhotos}
                      disabled={isLoading || isProcessingUpload}
                      className="w-full flex-1 rounded-xl bg-white dark:bg-[#1e2c16] border border-[#c7d7b3] dark:border-[#3c5029] text-[#17250e] dark:text-[#eef3e6] flex flex-col items-center justify-center text-[10px] font-bold transition hover:brightness-95 dark:hover:brightness-110 cursor-pointer"
                      title={t.captureWithCamera}
                    >
                      <Camera className="w-3.5 h-3.5 mb-0.5" />
                      <span>{t.openCamera || stepCopy.cameraShort}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Empty Photos State matching mockup centerpiece + dual pill buttons */
            <div className="relative z-10 flex flex-col items-center text-center pt-1 pb-1">
              <StackedPhotoPlusIllustration isDragging={isDragging} />

              <h2 className="mt-2.5 text-[16px] sm:text-[17px] font-bold text-[#17250e] dark:text-[#f3f6ee]">
                {t.snapOrUploadPhotos}
              </h2>
              <p className="mt-1 text-[12px] text-[#607250] dark:text-[#98a48c]">
                {t.dragAndDropPhotos}
              </p>

              {/* Dual Side-by-Side Full-Pill Action Buttons */}
              <div className="grid grid-cols-2 gap-2.5 w-full mt-5">
                {/* 1. Primary Chartreuse-Lime Pill: Upload from device / gallery */}
                <button
                  id="btn-upload-from-device"
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isLoading || isProcessingUpload}
                  className="py-3.5 px-2.5 sm:px-3.5 rounded-full bg-gradient-to-b from-[#d8f373] via-[#c7eb5d] to-[#b5e44f] text-[#0c1506] font-extrabold text-[11.5px] sm:text-[13px] border border-[#ebfe9d]/85 shadow-[0_6px_18px_rgba(186,232,72,0.26)] hover:brightness-105 active:scale-[0.98] transition flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60"
                >
                  {isProcessingUpload ? (
                    <>
                      <RefreshCw className="w-4 h-4 shrink-0 animate-spin" />
                      <span className="truncate">{t.calculatingCalories || stepCopy.loadingShort}</span>
                    </>
                  ) : (
                    <>
                      <ImageIcon className="w-4 h-4 shrink-0" strokeWidth={2.2} />
                      <span className="truncate">{t.uploadFromDevice}</span>
                    </>
                  )}
                </button>

                {/* 2. Secondary Dark Olive Glass Pill: Capture with camera */}
                <button
                  id="btn-capture-with-camera"
                  type="button"
                  onClick={onRequestAddPhotos}
                  disabled={isLoading || isProcessingUpload}
                  className="py-3.5 px-2.5 sm:px-3.5 rounded-full bg-[#f4f8ee] dark:bg-gradient-to-b dark:from-[#232d1b]/95 dark:to-[#172011]/95 text-[#17250e] dark:text-[#eef2e6] font-bold text-[11.5px] sm:text-[13px] border border-[#c7d6b3] dark:border-[#3e502d] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] hover:bg-white dark:hover:from-[#2a3621] dark:hover:to-[#1c2615] active:scale-[0.98] transition flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60"
                >
                  <Camera className="w-4 h-4 shrink-0 text-[#4c6137] dark:text-[#eef2e6]" strokeWidth={2.1} />
                  <span className="truncate">{t.captureWithCamera}</span>
                </button>
              </div>

              {/* Dedicated Full-Width Barcode Scanner Button */}
              {onRequestScanBarcode && (
                <button
                  id="btn-scan-barcode"
                  type="button"
                  onClick={onRequestScanBarcode}
                  disabled={isLoading || isProcessingUpload}
                  className="w-full mt-2.5 py-3.5 px-4 rounded-full bg-[#eaf5d3] dark:bg-gradient-to-b dark:from-[#213316]/95 dark:to-[#16230e]/95 text-[#1b310a] dark:text-[#e6f2cf] font-extrabold text-[13px] sm:text-[14px] border border-[#9fd44a]/65 dark:border-[#53782f] shadow-[0_4px_14px_rgba(32,52,18,0.06)] dark:shadow-[inset_0_1px_0_rgba(199,235,93,0.18)] hover:brightness-95 dark:hover:brightness-110 active:scale-[0.985] transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <ScanBarcode className="w-[18px] h-[18px] shrink-0 text-[#518a0f] dark:text-[#c7eb5d]" strokeWidth={2.2} />
                  <span>{t.scanBarcode}</span>
                </button>
              )}
            </div>
          )}
        </section>

        {/* CARD 2: Meal Description / Notes Card */}
        <section className="relative overflow-hidden rounded-[26px] p-4 sm:p-5 mb-3.5 bg-white/88 dark:bg-gradient-to-br dark:from-[#223417]/90 dark:via-[#141f0d]/95 dark:to-[#111a0b]/96 border border-[#ccd9ba] dark:border-[#394d26] shadow-[0_10px_28px_rgba(32,52,18,0.06)] dark:shadow-[inset_0_1px_0_rgba(182,235,96,0.2),0_12px_30px_rgba(4,9,2,0.52)]">
          {/* Card Header */}
          <label
            htmlFor="meal-notes-input"
            className="flex items-center gap-2 text-[13px] sm:text-sm font-bold text-[#17250e] dark:text-[#eef3e6] mb-3.5 cursor-pointer"
          >
            <Pencil className="w-[17px] h-[17px] text-[#556b3e] dark:text-[#ced6c1] shrink-0" strokeWidth={1.9} />
            <span>{t.notesTextareaLabel}</span>
          </label>

          {/* Inner Recessed Textarea Container */}
          <div className="relative rounded-[20px] bg-[#f4f8ee] dark:bg-[#192214]/95 border border-[#c9d7b5] dark:border-[#344228] focus-within:border-[#78b824] dark:focus-within:border-[#a2dd46] transition-colors">
            <textarea
              ref={textareaRef}
              id="meal-notes-input"
              value={localNotes}
              onChange={handleNotesChange}
              onFocus={handleFocus}
              onBlur={handleBlur}
              disabled={isLoading}
              rows={4}
              placeholder={t.notesPlaceholder}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="sentences"
              spellCheck={false}
              className={`w-full bg-transparent p-4 pb-11 text-[13px] sm:text-sm text-[#17250e] dark:text-[#f2f6eb] placeholder:text-[#7c8c6c] dark:placeholder:text-[#8c9681] focus:outline-none resize-none leading-relaxed ${
                isRTL ? 'pl-11' : 'pr-11'
              }`}
            />

            {/* Decorative Microphone Icon (opposite the Bookmark icon, non-functional) */}
            <div
              aria-hidden="true"
              className={`absolute bottom-3.5 ${
                isRTL ? 'right-3.5' : 'left-3.5'
              } z-10 p-1.5 rounded-full pointer-events-none select-none flex items-center justify-center`}
            >
              <Mic className="w-[19px] h-[19px] stroke-[1.9] text-[#788869] dark:text-[#a8b29d]" />
            </div>

            {/* Bookmark Icon: Single tap saves written text; 350ms long-press opens Saved Meals list */}
            <button
              id="btn-open-saved-meals"
              type="button"
              onClick={handleBookmarkClick}
              onPointerDown={(e) => {
                if (e.pointerType === 'mouse' && e.button !== 0) return;
                handlePressStart();
              }}
              onPointerUp={handlePressEnd}
              onPointerLeave={handlePressEnd}
              onPointerCancel={handlePressEnd}
              onContextMenu={(e) => e.preventDefault()}
              disabled={isLoading}
              title={stepCopy.bookmarkTitle}
              aria-label={stepCopy.bookmarkAria}
              className={`absolute bottom-3.5 ${
                isRTL ? 'left-3.5' : 'right-3.5'
              } z-20 p-1.5 rounded-full transition-all cursor-pointer select-none touch-manipulation active:scale-90 flex items-center justify-center focus:outline-none`}
            >
              {isCurrentNoteSaved ? (
                <BookmarkCheck className="w-[19px] h-[19px] transition-all duration-200 stroke-[2] fill-amber-500 text-amber-500 stroke-amber-500 dark:fill-amber-400 dark:text-amber-400 dark:stroke-amber-400" />
              ) : (
                <Bookmark className="w-[19px] h-[19px] transition-all duration-200 stroke-[1.9] fill-none text-[#788869] dark:text-[#a8b29d] hover:text-[#17250e] dark:hover:text-[#e6f0d8]" />
              )}
            </button>
          </div>

          {/* Bookmark action toast feedback or subtle usage hint + auto-save draft indicator */}
          {saveFeedback && (
            <div
              id="saved-meal-tap-feedback"
              className={`mt-2.5 px-3 py-2 rounded-[14px] text-[11.5px] font-bold flex items-center gap-2 border animate-in fade-in duration-150 ${
                saveFeedback.tone === 'success'
                  ? 'bg-[#e1f4ba] dark:bg-[#223816] border-[#96d142] dark:border-[#4b7821] text-[#284d06] dark:text-[#c7f268]'
                  : saveFeedback.tone === 'warning'
                  ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700/60 text-amber-900 dark:text-amber-200'
                  : 'bg-[#eff5e6] dark:bg-[#192613] border-[#bfd2a5] dark:border-[#3c5128] text-[#3e5727] dark:text-[#cfe2b6]'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{saveFeedback.text}</span>
            </div>
          )}

          <div className="mt-2.5 flex items-center justify-between gap-2">
            <span className="text-[11px] text-[#667856] dark:text-[#8f9d81]">
              {stepCopy.bookmarkHint}
            </span>

            {hasDraftContent && (
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#4f8b13] dark:text-[#9de044] font-medium shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-[#7ed321] animate-pulse" />
                <span>{t.draftSavedAuto}</span>
              </span>
            )}
          </div>
        </section>

        {/* CARD 3: Tip Banner Card */}
        <div className="rounded-[22px] px-4 py-3.5 mb-5 bg-white/85 dark:bg-gradient-to-br dark:from-[#1a2713]/95 dark:to-[#121c0c]/95 border border-[#ccd9ba] dark:border-[#364825] shadow-[inset_0_1px_0_rgba(182,235,96,0.14)] flex items-start gap-2.5">
          <Lightbulb
            className="w-[18px] h-[18px] text-[#66a814] dark:text-[#98dc44] shrink-0 mt-0.5"
            strokeWidth={2}
          />
          <p className="text-[12px] sm:text-[13px] leading-relaxed text-[#4f6140] dark:text-[#b4bea9]">
            {t.notesHelpText}
          </p>
        </div>

        {/* Context-Aware Non-food Warning Banner */}
        {validation.isSuspicious && !validation.isEdibleFood && (
          <div
            id="non-food-context-warning"
            className="mb-4 p-3.5 rounded-[20px] bg-amber-50/95 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-700/70 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2.5 animate-in fade-in duration-200"
          >
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <span className="font-bold block text-amber-950 dark:text-amber-100 mb-0.5">
                {t.nonFoodWarningTitle} ({validation.detectedTerm})
              </span>
              <span>{validation.reason || t.nonFoodWarningDefault}</span>
            </div>
          </div>
        )}

        {/* Inline Error if any */}
        {errorMessage && (
          <div
            id="text-details-error"
            className="mb-4 p-3.5 rounded-[20px] bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/70 text-red-800 dark:text-red-200 text-xs flex items-center justify-between gap-2 animate-in fade-in duration-200"
          >
            <span>{errorMessage}</span>
            {onClearError && (
              <button
                type="button"
                onClick={onClearError}
                className="text-red-600 dark:text-red-300 hover:underline px-2 py-1 text-[11px] font-bold shrink-0 cursor-pointer"
              >
                {t.close}
              </button>
            )}
          </div>
        )}

        {/* Primary Bottom Chartreuse-Lime Pill CTA + Conditional Stop Calculation Button */}
        <div className="mt-auto pt-1">
          <div className="flex items-center gap-2.5">
            <button
              id="btn-calculate-submit"
              type="button"
              onClick={handleComplete}
              disabled={!canSubmit}
              className="flex-1 min-w-0 py-4 px-4 sm:px-6 rounded-full bg-gradient-to-b from-[#d8f374] via-[#c7eb5d] to-[#b4e44e] text-[#0c1506] font-extrabold text-[14px] sm:text-[16px] border border-[#ecfe9e]/85 shadow-[0_8px_26px_rgba(186,232,72,0.3)] hover:brightness-105 active:scale-[0.985] transition flex items-center justify-center gap-2 disabled:opacity-65 disabled:cursor-not-allowed cursor-pointer"
            >
              {isLoading ? (
                <>
                  <div className="w-[18px] h-[18px] border-2 border-[#0c1506]/30 border-t-[#0c1506] rounded-full animate-spin shrink-0" />
                  <span className="truncate">{t.calculatingCalories}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-[18px] h-[18px] text-[#0c1506] shrink-0" strokeWidth={2.1} />
                  <span>{t.calculateCalories}</span>
                </>
              )}
            </button>

            {isLoading && onCancelCalculation && (
              <button
                id="btn-stop-calculation"
                type="button"
                onClick={onCancelCalculation}
                aria-label={t.stopCalculation}
                title={t.stopCalculation}
                className="shrink-0 py-4 px-4 sm:px-5 rounded-full bg-zinc-200/95 dark:bg-gradient-to-b dark:from-zinc-700/95 dark:to-zinc-800/95 text-zinc-800 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-600/80 font-extrabold text-[13px] sm:text-[14px] shadow-[0_6px_18px_rgba(0,0,0,0.12)] hover:brightness-95 dark:hover:brightness-110 active:scale-[0.97] transition flex items-center justify-center gap-1.5 cursor-pointer animate-in fade-in duration-150"
              >
                <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                <span className="whitespace-nowrap">{t.stopCalculation}</span>
              </button>
            )}
          </div>

          {/* Inline cycling loading tips */}
          {isLoading && (
            <div
              id="loading-tip-inline-text"
              className="mt-3.5 px-2 text-center min-h-[44px] flex items-center justify-center"
            >
              <p
                className={`text-xs sm:text-sm font-medium leading-relaxed text-[#17250e] dark:text-[#f2f6eb] transition-opacity duration-300 ${
                  fadeAnim ? 'opacity-100' : 'opacity-0'
                }`}
              >
                {currentTip}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Discard Draft Confirmation Modal */}
      {showDiscardConfirm && (
        <div
          id="discard-draft-modal-overlay"
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div className="w-full max-w-sm bg-white dark:bg-gradient-to-b dark:from-[#1b2913] dark:to-[#111b0c] rounded-[26px] p-5 border border-[#ccd9ba] dark:border-[#3c5128] shadow-2xl space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800/50 mx-auto flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-bold text-sm sm:text-base text-[#17250e] dark:text-[#f4f7ef] mb-1">
                {t.discardDraft}
              </h4>
              <p className="text-xs text-[#5d6e4e] dark:text-[#a2af95] leading-relaxed">
                {t.discardDraftConfirm}
              </p>
            </div>
            <div className="flex gap-2.5 pt-1">
              <button
                id="btn-cancel-discard"
                type="button"
                onClick={() => setShowDiscardConfirm(false)}
                className="flex-1 py-2.5 px-3 rounded-full bg-[#f3f7ec] dark:bg-[#1e2c16] border border-[#c7d7b3] dark:border-[#3b5028] text-xs font-bold text-[#17250e] dark:text-[#eef3e6] hover:brightness-95 dark:hover:brightness-110 transition cursor-pointer"
              >
                {t.keepEditing}
              </button>
              <button
                id="btn-confirm-discard"
                type="button"
                onClick={() => {
                  setShowDiscardConfirm(false);
                  onDiscardDraft?.();
                }}
                className="flex-1 py-2.5 px-3 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition shadow-sm cursor-pointer"
              >
                {t.discardDraftConfirmBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Saved Meals Picker Modal (Accessible via Bookmark long-press) */}
      <SavedMealsModal
        isOpen={isSavedMealsOpen}
        onClose={() => {
          isLongPressTriggeredRef.current = false;
          setIsSavedMealsOpen(false);
        }}
        mode="picker"
        onSelectMeal={handleMealPicked}
        effectiveLanguage={effectiveLanguage}
        isRTL={isRTL}
      />
    </div>
  );
}
