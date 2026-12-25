import {
  useState,
  useRef,
  useEffect,
  useCallback,
  useMemo,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  ScanBarcode,
  X,
  RefreshCw,
  Flashlight,
  FlashlightOff,
  Image as ImageIcon,
  Keyboard,
  AlertCircle,
  Check,
  Camera,
  Minus,
  Plus,
  Package,
  Flame,
  RotateCcw,
} from 'lucide-react';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { type EffectiveLanguage } from '../services/settings';
import { saveCameraPermissionGranted } from '../services/cameraPermission';
import {
  isAcceptableBarcodeFormat,
  computeMacrosForGrams,
  buildCalculationResultFromBarcode,
  lookupBarcodeProduct,
  type BarcodeProductInfo,
} from '../services/barcodeApi';
import type { CalorieCalculationResult } from '../types';

interface NativeBarcodeDetectorResult {
  rawValue: string;
  format?: string;
}

interface NativeBarcodeDetectorInstance {
  detect(source: ImageBitmapSource): Promise<NativeBarcodeDetectorResult[]>;
}

interface NativeBarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): NativeBarcodeDetectorInstance;
  getSupportedFormats?: () => Promise<string[]>;
}

interface BarcodeScannerModalProps {
  onConfirmProduct: (payload: {
    result: CalorieCalculationResult;
    notesLabel: string;
  }) => void;
  onFallbackToNutritionPhoto: (suggestedNote?: string) => void;
  onCancel: () => void;
  effectiveLanguage?: EffectiveLanguage;
  isRTL?: boolean;
}

type ScannerStage = 'scanning' | 'fetching' | 'found' | 'not_found' | 'error';

export function BarcodeScannerModal({
  onConfirmProduct,
  onFallbackToNutritionPhoto,
  onCancel,
  effectiveLanguage = 'ar',
  isRTL = true,
}: BarcodeScannerModalProps) {
  const [stage, setStage] = useState<ScannerStage>('scanning');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  const [scannedCode, setScannedCode] = useState<string>('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [photoScanFeedback, setPhotoScanFeedback] = useState<string | null>(null);
  const [product, setProduct] = useState<BarcodeProductInfo | null>(null);
  const [gramsInput, setGramsInput] = useState<number>(100);
  const [imgLoadFailed, setImgLoadFailed] = useState(false);

  const [showManualEntry, setShowManualEntry] = useState(false);
  const [manualCodeInput, setManualCodeInput] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scanCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isStartingCameraRef = useRef(false);
  const scanTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scanSessionRef = useRef(0);
  const torchOnRef = useRef(false);
  const lastReadCandidateRef = useRef<{ code: string; time: number; count: number }>({
    code: '',
    time: 0,
    count: 0,
  });
  const lookupAbortRef = useRef<AbortController | null>(null);
  const zxingLiveReaderRef = useRef<BrowserMultiFormatReader | null>(null);
  const zxingPhotoReaderRef = useRef<BrowserMultiFormatReader | null>(null);
  const nativeDetectorRef = useRef<NativeBarcodeDetectorInstance | null>(null);
  const nativeSupportedCheckedRef = useRef(false);

  const copy = useMemo(() => {
    const map: Record<
      EffectiveLanguage,
      {
        title: string;
        pointAtBarcode: string;
        scanningActive: string;
        fetchingProduct: string;
        manualEntryBtn: string;
        manualPlaceholder: string;
        manualSearch: string;
        invalidManualCode: string;
        scanFromPhoto: string;
        noBarcodeInPhoto: string;
        cameraUnavailable: string;
        retryCamera: string;
        openStandalone: string;
        switchCamera: string;
        toggleFlash: string;
        cancel: string;
        barcodeNumber: string;
        brandUnknown: string;
        portionGramsLabel: string;
        gramUnit: string;
        mlUnit: string;
        preset100g: string;
        presetServing: string;
        presetPackage: string;
        caloriesLabel: string;
        proteinLabel: string;
        carbsLabel: string;
        fatLabel: string;
        confirmAdd: string;
        scanAnother: string;
        notFoundTitle: string;
        notFoundDesc: string;
        missingNutritionTitle: string;
        missingNutritionDesc: string;
        captureNutritionLabel: string;
        lookupFailedTitle: string;
        retryLookup: string;
        nutriScore: string;
        per100Base: string;
      }
    > = {
      ar: {
        title: 'قراءة الباركود',
        pointAtBarcode: 'وجّه الكاميرا نحو باركود المنتج بدقة',
        scanningActive: 'جارٍ البحث عن الباركود تلقائياً...',
        fetchingProduct: 'تمت قراءة الباركود! جارٍ جلب البيانات الغذائية...',
        manualEntryBtn: 'إدخال الرقم يدوياً',
        manualPlaceholder: 'أدخل أرقام الباركود (مثال: 6281007041234)',
        manualSearch: 'بحث',
        invalidManualCode: 'يرجى إدخال رقم باركود صحيح (6 أرقام على الأقل).',
        scanFromPhoto: 'مسح من صورة',
        noBarcodeInPhoto: 'لم يتم العثور على باركود واضح في هذه الصورة. حاول التقريب أكثر أو الإدخال يدوياً.',
        cameraUnavailable: 'تعذر فتح الكاميرا مباشرة. يمكنك مسح باركود من صورة أو إدخال الرقم يدوياً.',
        retryCamera: 'إعادة المحاولة وتفعيل الكاميرا',
        openStandalone: 'فتح التطبيق في نافذة مستقلة',
        switchCamera: 'تبديل الكاميرا',
        toggleFlash: 'الفلاش',
        cancel: 'إلغاء',
        barcodeNumber: 'الباركود',
        brandUnknown: 'منتج غذائي',
        portionGramsLabel: 'الكمية المستهلكة',
        gramUnit: 'جم',
        mlUnit: 'مل',
        preset100g: '100',
        presetServing: 'حصة واحدة',
        presetPackage: 'العبوة كاملة',
        caloriesLabel: 'السعرات',
        proteinLabel: 'بروتين',
        carbsLabel: 'كربوهيدرات',
        fatLabel: 'دهون',
        confirmAdd: 'اعتماد السعرات والانتقال للنتيجة',
        scanAnother: 'مسح باركود آخر',
        notFoundTitle: 'المنتج غير مسجل في قاعدة البيانات',
        notFoundDesc: 'لم نعثر على هذا الباركود في القاعدة العالمية. يمكنك تصوير جدول الحقائق الغذائية على العبوة وسيحسبه الذكاء الاصطناعي فوراً.',
        missingNutritionTitle: 'تم العثور على المنتج بدون جدول غذائي',
        missingNutritionDesc: 'اسم المنتج مسجل لكن قيم السعرات والماكروز ناقصة. يمكنك تصوير جدول الحقائق الغذائية على العبوة لحسابها بدقة.',
        captureNutritionLabel: 'تصوير جدول الحقائق الغذائية',
        lookupFailedTitle: 'تعذر جلب بيانات المنتج',
        retryLookup: 'إعادة البحث',
        nutriScore: 'تقييم',
        per100Base: 'لكل 100',
      },
      en: {
        title: 'Scan Barcode',
        pointAtBarcode: 'Point camera clearly at the product barcode',
        scanningActive: 'Auto-scanning for barcode...',
        fetchingProduct: 'Barcode read! Fetching nutrition facts...',
        manualEntryBtn: 'Enter Manually',
        manualPlaceholder: 'Enter barcode digits (e.g. 5449000000996)',
        manualSearch: 'Lookup',
        invalidManualCode: 'Please enter a valid barcode (at least 6 characters).',
        scanFromPhoto: 'Scan from Photo',
        noBarcodeInPhoto: 'No clear barcode detected in this photo. Try a sharper image or enter manually.',
        cameraUnavailable: 'Unable to open camera directly. You can scan a barcode from a photo or enter it manually.',
        retryCamera: 'Retry Camera Access',
        openStandalone: 'Open in Standalone Tab',
        switchCamera: 'Switch Camera',
        toggleFlash: 'Flashlight',
        cancel: 'Cancel',
        barcodeNumber: 'Barcode',
        brandUnknown: 'Packaged Food',
        portionGramsLabel: 'Consumed Amount',
        gramUnit: 'g',
        mlUnit: 'ml',
        preset100g: '100',
        presetServing: '1 Serving',
        presetPackage: 'Full Pack',
        caloriesLabel: 'Calories',
        proteinLabel: 'Protein',
        carbsLabel: 'Carbs',
        fatLabel: 'Fat',
        confirmAdd: 'Apply Calories & Continue',
        scanAnother: 'Scan Another',
        notFoundTitle: 'Product Not Found in Database',
        notFoundDesc: 'This barcode is not in the global database yet. You can snap the Nutrition Facts label and AI will calculate it instantly.',
        missingNutritionTitle: 'Product Found Without Nutrition Facts',
        missingNutritionDesc: 'The product name is listed, but calorie & macro numbers are missing. Snap the nutrition label to calculate accurately.',
        captureNutritionLabel: 'Photo Nutrition Label',
        lookupFailedTitle: 'Failed to Lookup Product',
        retryLookup: 'Retry Lookup',
        nutriScore: 'Score',
        per100Base: 'per 100',
      },
      fa: {
        title: 'اسکن بارکد',
        pointAtBarcode: 'دوربین را با وضوح به سمت بارکد محصول بگیرید',
        scanningActive: 'در حال جستجوی خودکار بارکد...',
        fetchingProduct: 'بارکد خوانده شد! در حال دریافت اطلاعات تغذیه‌ای...',
        manualEntryBtn: 'ورود دستی شماره',
        manualPlaceholder: 'شماره بارکد را وارد کنید',
        manualSearch: 'جستجو',
        invalidManualCode: 'لطفاً یک بارکد معتبر (حداقل ۶ رقم) وارد کنید.',
        scanFromPhoto: 'اسکن از تصویر',
        noBarcodeInPhoto: 'بارکد واضحی در این تصویر یافت نشد. تصویر واضح‌تری انتخاب کنید یا دستی وارد نمایید.',
        cameraUnavailable: 'امکان باز کردن مستقیم دوربین نبود. می‌توانید از تصویر اسکن کنید یا شماره را دستی وارد کنید.',
        retryCamera: 'تلاش مجدد دوربین',
        openStandalone: 'باز کردن در برگه مستقل',
        switchCamera: 'تغییر دوربین',
        toggleFlash: 'چراغ‌قوه',
        cancel: 'انصراف',
        barcodeNumber: 'بارکد',
        brandUnknown: 'محصول غذایی',
        portionGramsLabel: 'مقدار مصرف‌شده',
        gramUnit: 'گرم',
        mlUnit: 'میلی‌لیتر',
        preset100g: '۱۰۰',
        presetServing: 'یک وعده',
        presetPackage: 'کل بسته',
        caloriesLabel: 'کالری',
        proteinLabel: 'پروتئین',
        carbsLabel: 'کربوهیدرات',
        fatLabel: 'چربی',
        confirmAdd: 'تأیید کالری و ادامه',
        scanAnother: 'اسکن بارکد دیگر',
        notFoundTitle: 'محصول در پایگاه داده یافت نشد',
        notFoundDesc: 'این بارکد هنوز ثبت نشده است. می‌توانید از جدول ارزش غذایی روی بسته عکس بگیرید تا هوش مصنوعی فوراً محاسبه کند.',
        missingNutritionTitle: 'محصول یافت شد اما جدول تغذیه ناقص است',
        missingNutritionDesc: 'نام محصول ثبت شده ولی مقادیر کالری و ماکرو موجود نیست. از برچسب ارزش غذایی عکس بگیرید.',
        captureNutritionLabel: 'عکاسی از برچسب تغذیه',
        lookupFailedTitle: 'خطا در دریافت اطلاعات محصول',
        retryLookup: 'تلاش مجدد',
        nutriScore: 'امتیاز',
        per100Base: 'در ۱۰۰',
      },
      ku: {
        title: 'خوێندنەوەی بارکۆد',
        pointAtBarcode: 'کامێراکە بە ڕوونی ئاراستەی بارکۆدی بەرهەمەکە بکە',
        scanningActive: 'بە شێوەی خودکار بۆ بارکۆد دەگەڕێت...',
        fetchingProduct: 'بارکۆد خوێنرایەوە! زانیارییە خۆراکییەکان دەهێنرێن...',
        manualEntryBtn: 'نووسینی ژمارە بە دەست',
        manualPlaceholder: 'ژمارەی بارکۆد بنووسە',
        manualSearch: 'گەڕان',
        invalidManualCode: 'تکایە ژمارەیەکی دروستی بارکۆد بنووسە (لانیکەم ٦ پیت/ژمارە).',
        scanFromPhoto: 'خوێندنەوە لە وێنەوە',
        noBarcodeInPhoto: 'هیچ بارکۆدێکی ڕوون لەم وێنەیەدا نەدۆزرایەوە. وێنەیەکی ڕوونتر هەڵبژێرە یان بە دەست بینووسە.',
        cameraUnavailable: 'کردنەوەی کامێرا سەرکەوتوو نەبوو. دەتوانیت لە وێنەوە بیخوێنیتەوە یان بە دەست بینووسیت.',
        retryCamera: 'هەوڵدانەوە بۆ کامێرا',
        openStandalone: 'کردنەوە لە پەڕەی سەربەخۆ',
        switchCamera: 'گۆڕینی کامێرا',
        toggleFlash: 'فلاش',
        cancel: 'هەڵوەشاندنەوە',
        barcodeNumber: 'بارکۆد',
        brandUnknown: 'بەرهەمی خۆراکی',
        portionGramsLabel: 'بڕی خوراو',
        gramUnit: 'گرام',
        mlUnit: 'مل',
        preset100g: '١٠٠',
        presetServing: '١ ژەم',
        presetPackage: 'هەموو پاکەتەکە',
        caloriesLabel: 'کالۆری',
        proteinLabel: 'پڕۆتین',
        carbsLabel: 'کاربۆهیدرات',
        fatLabel: 'چەوری',
        confirmAdd: 'پەسەندکردنی کالۆری و بەردەوامبوون',
        scanAnother: 'خوێندنەوەی بارکۆدێکی تر',
        notFoundTitle: 'بەرهەمەکە لە داتابەیسدا نەدۆزرایەوە',
        notFoundDesc: 'ئەم بارکۆدە هێشتا تۆمار نەکراوە. دەتوانیت وێنەی خشتەی زانیاری خۆراکی سەر پاکەتەکە بگریت بۆ هەژمارکردنی خێرا.',
        missingNutritionTitle: 'بەرهەمەکە دۆزرایەوە بەڵام زانیاری خۆراکی کەمە',
        missingNutritionDesc: 'ناوی بەرهەم هەیە بەڵام بڕی کالۆری و ماکرۆ تۆمار نەکراوە. وێنەی خشتەی زانیاری خۆراکی بگرە.',
        captureNutritionLabel: 'وێنەگرتنی خشتەی خۆراکی',
        lookupFailedTitle: 'هێنانی زانیاری بەرهەم سەرکەوتوو نەبوو',
        retryLookup: 'هەوڵدانەوە',
        nutriScore: 'نمرە',
        per100Base: 'بۆ ١٠٠',
      },
      tk: {
        title: 'بارکود اوقات',
        pointAtBarcode: 'کامەرانی ئۆنۆمیڭ بارکودینا آیدین گۆنۆکدیریڭ',
        scanningActive: 'بارکود آوتوماتیک گۆزلەنیار...',
        fetchingProduct: 'بارکود اوقیلدی! اییمیت ماغلوماتلاری آلینیار...',
        manualEntryBtn: 'ال بیلەن گیریزیڭ',
        manualPlaceholder: 'بارکود سانلارینی یازیڭ (مەسەلەم: 5449000000996)',
        manualSearch: 'گۆزلە',
        invalidManualCode: 'دوغری بارکود بەلگیسینی گیریزیڭ (آز دییەندە 6 بەلگی).',
        scanFromPhoto: 'سوراتدان اوقات',
        noBarcodeInPhoto: 'بو سوراتدا آیدین بارکود تاپیلمادی. هاس دوری سورات سایلاڭ یا-دا ال بیلەن گیریزیڭ.',
        cameraUnavailable: 'کامەرانی گۆنی آچیپ بولمادی. سوراتدان اوقیپ یا-دا ال بیلەن گیریزیپ بیلەرسیڭیز.',
        retryCamera: 'کامەرانی تازەدەن سینانیش',
        openStandalone: 'آیراتین قویمادا آچ',
        switchCamera: 'کامەرانی چالیش',
        toggleFlash: 'چیرا',
        cancel: 'یاتیر',
        barcodeNumber: 'بارکود',
        brandUnknown: 'قاپلانان اییمیت',
        portionGramsLabel: 'ایییلەن میقدار',
        gramUnit: 'گرام',
        mlUnit: 'مل',
        preset100g: '100',
        presetServing: '1 پورسییا',
        presetPackage: 'توتوش قاپ',
        caloriesLabel: 'کالوری',
        proteinLabel: 'پروتئین',
        carbsLabel: 'کارب',
        fatLabel: 'یاغ',
        confirmAdd: 'کالورینی تاسدیقلا وە دوام ئەت',
        scanAnother: 'باشقا بارکود اوقات',
        notFoundTitle: 'ئۆنۆم ماغلومات بازاسیندا تاپیلمادی',
        notFoundDesc: 'بو بارکود ئەنتەک آهلومومی بازادا یوق. قاپداعی اییمیت قیمماتی تابلیساسینی سوراتا آلیپ بیلەرسیڭیز.',
        missingNutritionTitle: 'ئۆنۆم تاپیلدی، یۆنە اییمیت ماغلوماتی یوق',
        missingNutritionDesc: 'ئۆنۆمیڭ آدی بار، اما کالوری وە ماکرو سانلاری یوق. اییمیت بەلگیسینە سورات آلیڭ.',
        captureNutritionLabel: 'اییمیت بەلگیسینی سوراتا آل',
        lookupFailedTitle: 'ئۆنۆم ماغلوماتینی آلیپ بولمادی',
        retryLookup: 'تازەدەن گۆزلە',
        nutriScore: 'باها',
        per100Base: '100 باشینا',
      },
    };
    return map[effectiveLanguage] || map.ar;
  }, [effectiveLanguage]);

  // Lightweight retail-only reader for smooth live fallback scanning (iOS Safari / Firefox)
  const getZxingLiveReader = useCallback((): BrowserMultiFormatReader => {
    if (!zxingLiveReaderRef.current) {
      const hints = new Map<DecodeHintType, unknown>();
      hints.set(DecodeHintType.POSSIBLE_FORMATS, [
        BarcodeFormat.EAN_13,
        BarcodeFormat.EAN_8,
        BarcodeFormat.UPC_A,
        BarcodeFormat.UPC_E,
      ]);
      zxingLiveReaderRef.current = new BrowserMultiFormatReader(hints);
    }
    return zxingLiveReaderRef.current;
  }, []);

  // Thorough reader reserved strictly for static photo uploads
  const getZxingPhotoReader = useCallback((): BrowserMultiFormatReader => {
    if (!zxingPhotoReaderRef.current) {
      const hints = new Map<DecodeHintType, unknown>();
      hints.set(DecodeHintType.POSSIBLE_FORMATS, [
        BarcodeFormat.EAN_13,
        BarcodeFormat.EAN_8,
        BarcodeFormat.UPC_A,
        BarcodeFormat.UPC_E,
        BarcodeFormat.CODE_128,
      ]);
      hints.set(DecodeHintType.TRY_HARDER, true);
      zxingPhotoReaderRef.current = new BrowserMultiFormatReader(hints);
    }
    return zxingPhotoReaderRef.current;
  }, []);

  const stopScanLoop = useCallback(() => {
    scanSessionRef.current += 1;
    if (scanTimerRef.current) {
      clearTimeout(scanTimerRef.current);
      scanTimerRef.current = null;
    }
  }, []);

  const stopCamera = useCallback(() => {
    stopScanLoop();
    if (streamRef.current) {
      const tracks = streamRef.current.getTracks();
      for (const track of tracks) {
        if (torchOnRef.current && track.kind === 'video' && track.readyState === 'live') {
          try {
            void track.applyConstraints({
              advanced: [{ torch: false } as unknown as MediaTrackConstraintSet],
            });
          } catch {
            // ignore cleanup error
          }
        }
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    torchOnRef.current = false;
    setTorchSupported(false);
    setTorchOn(false);
  }, [stopScanLoop]);

  const executeLookup = useCallback(
    async (code: string) => {
      if (lookupAbortRef.current) {
        lookupAbortRef.current.abort();
      }
      const controller = new AbortController();
      lookupAbortRef.current = controller;

      stopCamera();
      setScannedCode(code);
      setLookupError(null);
      setPhotoScanFeedback(null);
      setProduct(null);
      setImgLoadFailed(false);
      setStage('fetching');

      try {
        const res = await lookupBarcodeProduct(code, effectiveLanguage, controller.signal);
        if (controller.signal.aborted) return;

        if (!res.success) {
          setLookupError(res.error || copy.lookupFailedTitle);
          setStage('error');
          return;
        }

        if (!res.found || !res.product) {
          setStage('not_found');
          return;
        }

        setProduct(res.product);
        setGramsInput(res.product.defaultGrams || 100);
        if (!res.product.hasNutritionData) {
          setStage('not_found');
        } else {
          setStage('found');
        }
      } catch (err: unknown) {
        if (controller.signal.aborted) return;
        const msg = err instanceof Error ? err.message : copy.lookupFailedTitle;
        setLookupError(msg);
        setStage('error');
      } finally {
        if (lookupAbortRef.current === controller) {
          lookupAbortRef.current = null;
        }
      }
    },
    [copy.lookupFailedTitle, effectiveLanguage, stopCamera]
  );

  const handleCandidateCode = useCallback(
    (rawText: string) => {
      // Strictly accept GS1-verified retail barcodes (EAN-13, EAN-8, UPC-A, UPC-E) during live camera scan
      const check = isAcceptableBarcodeFormat(rawText, true);
      if (!check.valid) return;

      const now = Date.now();
      const prev = lastReadCandidateRef.current;

      // Require 3 consecutive matching GS1-verified reads within 1400ms to prevent glare/pattern misreads
      if (prev.code === check.cleaned && now - prev.time < 1400) {
        const nextCount = prev.count + 1;
        lastReadCandidateRef.current = { code: check.cleaned, time: now, count: nextCount };

        if (nextCount >= 3) {
          if (typeof navigator !== 'undefined' && navigator.vibrate) {
            try {
              navigator.vibrate([45]);
            } catch {
              // ignore
            }
          }
          lastReadCandidateRef.current = { code: '', time: 0, count: 0 };
          void executeLookup(check.cleaned);
        }
      } else {
        lastReadCandidateRef.current = { code: check.cleaned, time: now, count: 1 };
      }
    },
    [executeLookup]
  );

  const ensureNativeDetector = useCallback(async (): Promise<NativeBarcodeDetectorInstance | null> => {
    if (nativeSupportedCheckedRef.current) {
      return nativeDetectorRef.current;
    }
    nativeSupportedCheckedRef.current = true;

    if (typeof window === 'undefined') return null;
    const win = window as unknown as { BarcodeDetector?: NativeBarcodeDetectorConstructor };
    if (!win.BarcodeDetector) return null;

    const desiredFormats = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
    try {
      let supportedFormats = desiredFormats;
      if (typeof win.BarcodeDetector.getSupportedFormats === 'function') {
        const available = await win.BarcodeDetector.getSupportedFormats();
        supportedFormats = desiredFormats.filter((fmt) => available.includes(fmt));
      }
      if (supportedFormats.length > 0) {
        nativeDetectorRef.current = new win.BarcodeDetector({ formats: supportedFormats });
      }
    } catch {
      nativeDetectorRef.current = null;
    }
    return nativeDetectorRef.current;
  }, []);

  const startScanLoop = useCallback(async () => {
    stopScanLoop();
    const sessionId = scanSessionRef.current;
    const nativeDetector = await ensureNativeDetector();
    if (scanSessionRef.current !== sessionId) return;

    const scanNextFrame = async () => {
      if (scanSessionRef.current !== sessionId) return;

      const video = videoRef.current;
      let nextDelayMs = nativeDetector ? 150 : 280;

      if (video && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
        if (!scanCanvasRef.current) {
          scanCanvasRef.current = document.createElement('canvas');
        }
        const canvas = scanCanvasRef.current;
        const ctx = canvas.getContext('2d', { willReadFrequently: !nativeDetector });

        if (ctx) {
          // Crop strictly to the central visible scan box ROI for maximum speed & zero background false reads
          const vw = video.videoWidth;
          const vh = video.videoHeight;
          const sx = Math.round(vw * 0.1);
          const sy = Math.round(vh * 0.25);
          const sw = Math.round(vw * 0.8);
          const sh = Math.round(vh * 0.5);
          const maxTargetW = nativeDetector ? 640 : 480;
          const targetW = Math.min(sw, maxTargetW);
          const targetH = Math.max(1, Math.round((sh / sw) * targetW));

          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }
          ctx.drawImage(video, sx, sy, sw, sh, 0, 0, targetW, targetH);

          if (nativeDetector) {
            try {
              const detections = await nativeDetector.detect(canvas);
              if (scanSessionRef.current !== sessionId) return;
              if (Array.isArray(detections) && detections.length > 0) {
                for (const item of detections) {
                  if (item?.rawValue) {
                    handleCandidateCode(item.rawValue);
                    break;
                  }
                }
              }
            } catch {
              // Ignore single-frame native detector errors
            }
          } else {
            // Fast non-blocking fallback for browsers without native BarcodeDetector (e.g. iOS Safari)
            try {
              const reader = getZxingLiveReader();
              const result = reader.decodeFromCanvas(canvas);
              const text = result?.getText?.();
              if (text) {
                handleCandidateCode(text);
              }
            } catch {
              // Expected NotFoundException when no barcode is in frame
            }
          }
        }
      } else {
        nextDelayMs = 200;
      }

      if (scanSessionRef.current === sessionId) {
        scanTimerRef.current = setTimeout(() => {
          void scanNextFrame();
        }, nextDelayMs);
      }
    };

    scanTimerRef.current = setTimeout(() => {
      void scanNextFrame();
    }, 150);
  }, [ensureNativeDetector, getZxingLiveReader, handleCandidateCode, stopScanLoop]);

  const startCamera = useCallback(async () => {
    if (isStartingCameraRef.current) return;
    isStartingCameraRef.current = true;
    setCameraError(null);
    setPhotoScanFeedback(null);
    stopCamera();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      saveCameraPermissionGranted();

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }

      // Inspect capabilities AFTER play() so Android Camera2 reports torch & focus capabilities reliably
      const track = stream.getVideoTracks()[0];
      if (track) {
        try {
          const caps = track.getCapabilities?.() as MediaTrackCapabilities & {
            torch?: boolean;
            focusMode?: string[];
          };
          if (caps && 'torch' in caps && Boolean(caps.torch)) {
            setTorchSupported(true);
          }
          const settings = track.getSettings?.() as MediaTrackSettings & { focusMode?: string };
          if (
            Array.isArray(caps?.focusMode) &&
            caps.focusMode.includes('continuous') &&
            settings?.focusMode !== 'continuous'
          ) {
            await track.applyConstraints({
              advanced: [{ focusMode: 'continuous' } as unknown as MediaTrackConstraintSet],
            });
          }
        } catch {
          // Ignore unsupported focus/torch capability APIs
        }
      }

      void startScanLoop();
    } catch (err: unknown) {
      console.warn('[BarcodeScanner] Camera error:', err);
      setCameraError(copy.cameraUnavailable);
    } finally {
      isStartingCameraRef.current = false;
    }
  }, [copy.cameraUnavailable, startScanLoop, stopCamera]);

  useEffect(() => {
    if (stage === 'scanning') {
      void startCamera();
    } else {
      stopCamera();
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        stopCamera();
      } else if (document.visibilityState === 'visible' && stage === 'scanning') {
        void startCamera();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      stopCamera();
    };
  }, [stage, startCamera, stopCamera]);

  useEffect(() => {
    return () => {
      if (lookupAbortRef.current) {
        lookupAbortRef.current.abort();
      }
    };
  }, []);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks().find((t) => t.readyState === 'live');
    if (!track || !torchSupported) return;
    const nextState = !torchOnRef.current;

    try {
      await track.applyConstraints({
        advanced: [{ torch: nextState } as unknown as MediaTrackConstraintSet],
      });
    } catch {
      try {
        await track.applyConstraints({
          torch: nextState,
        } as unknown as MediaTrackConstraints);
      } catch {
        return;
      }
    }

    // Verify actual hardware setting when available
    const actualSettings = track.getSettings?.() as (MediaTrackSettings & { torch?: boolean }) | undefined;
    const resolvedState =
      typeof actualSettings?.torch === 'boolean' ? actualSettings.torch : nextState;
    torchOnRef.current = resolvedState;
    setTorchOn(resolvedState);
  };

  const handlePhotoFileScan = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoScanFeedback(null);

    const objectUrl = URL.createObjectURL(file);
    try {
      let detectedValue = '';

      // 1. Try native BarcodeDetector via ImageBitmap if available
      const nativeDetector = await ensureNativeDetector();
      if (nativeDetector && typeof createImageBitmap === 'function') {
        try {
          const bitmap = await createImageBitmap(file);
          const hits = await nativeDetector.detect(bitmap);
          bitmap.close?.();
          if (hits.length > 0 && hits[0].rawValue) {
            detectedValue = hits[0].rawValue;
          }
        } catch {
          // fallback to ZXing
        }
      }

      // 2. Fallback to thorough ZXing photo decoder
      if (!detectedValue) {
        try {
          const reader = getZxingPhotoReader();
          const res = await reader.decodeFromImageUrl(objectUrl);
          detectedValue = res?.getText?.() || '';
        } catch {
          detectedValue = '';
        }
      }

      const check = isAcceptableBarcodeFormat(detectedValue, false);
      if (check.valid) {
        await executeLookup(check.cleaned);
      } else {
        setPhotoScanFeedback(copy.noBarcodeInPhoto);
      }
    } finally {
      URL.revokeObjectURL(objectUrl);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPhotoScanFeedback(null);
    const cleaned = manualCodeInput.trim().replace(/\s+/g, '');
    if (!/^[A-Za-z0-9\-]{6,24}$/.test(cleaned)) {
      setPhotoScanFeedback(copy.invalidManualCode);
      return;
    }
    setShowManualEntry(false);
    void executeLookup(cleaned);
  };

  const handleRescan = () => {
    lastReadCandidateRef.current = { code: '', time: 0, count: 0 };
    setProduct(null);
    setLookupError(null);
    setPhotoScanFeedback(null);
    setScannedCode('');
    setStage('scanning');
  };

  const isLiquidProduct = useMemo(() => {
    if (!product) return false;
    return (
      Boolean(product.quantityLabel && /ml|لتر|مليلتر|\bl\b/i.test(product.quantityLabel)) ||
      Boolean(product.servingSizeLabel && /ml|مليلتر/i.test(product.servingSizeLabel))
    );
  }, [product]);

  const unitLabel = isLiquidProduct ? copy.mlUnit : copy.gramUnit;

  const liveMacros = useMemo(() => {
    if (!product) return { calories: 0, protein: 0, carbs: 0, fat: 0 };
    return computeMacrosForGrams(product, gramsInput);
  }, [product, gramsInput]);

  const handleConfirm = () => {
    if (!product) return;
    const safeGrams = Math.max(1, Math.round(gramsInput));
    const result = buildCalculationResultFromBarcode(product, safeGrams, effectiveLanguage);
    const fullName = product.brand
      ? `${product.productName} (${product.brand})`
      : product.productName;
    const notesLabel = `${fullName} - ${safeGrams} ${unitLabel}`;
    onConfirmProduct({
      result,
      notesLabel,
    });
  };

  const nutriScoreColors: Record<string, string> = {
    A: 'bg-emerald-600 text-white border-emerald-400',
    B: 'bg-lime-600 text-white border-lime-400',
    C: 'bg-amber-500 text-black border-amber-300',
    D: 'bg-orange-600 text-white border-orange-400',
    E: 'bg-red-600 text-white border-red-400',
  };

  return (
    <div
      id="barcode-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050a03]/82 backdrop-blur-xs px-3 sm:px-4 safe-area-modal-p"
    >
      <div
        id="barcode-modal-container"
        dir={isRTL ? 'rtl' : 'ltr'}
        className="relative flex flex-col w-full max-w-lg h-[90vh] max-h-[740px] bg-gradient-to-b from-[#172610] via-[#101c0b] to-[#0a1306] text-[#eef3e6] rounded-[30px] overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(182,226,96,0.16)] border border-[#364a26]"
      >
        {/* Top Header */}
        <header className="flex items-center justify-between px-5 py-4 border-b border-[#293a1d] shrink-0 bg-[#14210d]/95 z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-[#203016] border border-[#3c5229] flex items-center justify-center text-[#b4d665] shrink-0">
              <ScanBarcode className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm sm:text-base text-[#eef3e6] truncate">
              {copy.title}
            </h3>
          </div>
          <button
            id="btn-close-barcode"
            type="button"
            onClick={() => {
              if (lookupAbortRef.current) {
                lookupAbortRef.current.abort();
              }
              stopCamera();
              onCancel();
            }}
            className="w-9 h-9 rounded-full flex items-center justify-center bg-[#1b2913] border border-[#354925] text-[#9eb189] hover:text-[#eef3e6] hover:border-[#55713c] transition cursor-pointer shrink-0"
            title={copy.cancel}
            aria-label={copy.cancel}
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </header>

        {/* Hidden file input for scanning barcode from image */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handlePhotoFileScan}
        />

        {/* Body */}
        <div className="relative flex-1 bg-[#081005] flex flex-col overflow-y-auto">
          {stage === 'scanning' && (
            <div className="relative flex-1 flex flex-col items-center justify-center min-h-[340px] overflow-hidden">
              {cameraError ? (
                <div className="flex flex-col items-center justify-center p-6 text-center space-y-4 max-w-sm">
                  <div className="w-14 h-14 rounded-2xl bg-[#1d2b15] border border-[#3a4e29] flex items-center justify-center text-amber-300/90">
                    <AlertCircle className="w-7 h-7" />
                  </div>
                  <p className="text-sm text-[#dce6cf] leading-relaxed">{cameraError}</p>

                  {photoScanFeedback && (
                    <div className="w-full p-3 rounded-2xl bg-amber-950/60 border border-amber-700/60 text-amber-200 text-xs">
                      {photoScanFeedback}
                    </div>
                  )}

                  <div className="flex flex-col gap-2.5 w-full pt-1">
                    <button
                      id="btn-retry-barcode-camera"
                      type="button"
                      onClick={() => void startCamera()}
                      className="flex items-center justify-center gap-2 px-4 py-3 rounded-full bg-gradient-to-b from-[#cbe668] via-[#badd55] to-[#a9d146] text-[#0c1506] border border-[#dff294]/70 text-xs font-extrabold shadow-[0_6px_16px_rgba(169,209,70,0.2)] hover:brightness-105 active:scale-[0.98] transition cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4" />
                      <span>{copy.retryCamera}</span>
                    </button>

                    <button
                      id="btn-barcode-photo-fallback"
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-[#1a2713] text-[#e1ead5] hover:bg-[#223218] text-xs font-semibold border border-[#364926] transition cursor-pointer"
                    >
                      <ImageIcon className="w-4 h-4 text-[#a9cc5e]" />
                      <span>{copy.scanFromPhoto}</span>
                    </button>

                    <button
                      id="btn-barcode-manual-fallback"
                      type="button"
                      onClick={() => setShowManualEntry(true)}
                      className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-[#141f0e] text-[#b9c9a6] hover:text-[#eef3e6] text-xs font-semibold border border-[#2f4121] transition cursor-pointer"
                    >
                      <Keyboard className="w-4 h-4 text-[#98bb52]" />
                      <span>{copy.manualEntryBtn}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />

                  {/* Redesigned Sleek Barcode Viewfinder with Smooth Animated Scan Beam */}
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 overflow-hidden">
                    {/* Crisp Viewfinder Window with smooth rounded cutout dim (z-0, zero corner gaps) */}
                    <div className="relative z-0 w-[min(84%,304px)] h-[172px] rounded-[22px] border border-[#c8d8b2]/25 shadow-[0_0_0_9999px_rgba(6,11,4,0.56)] overflow-hidden">
                      {/* Refined Olive-Sage Corner Brackets */}
                      <span className="absolute top-0 left-0 w-6 h-6 border-t-[2.5px] border-l-[2.5px] border-[#b7d668] rounded-tl-[20px]" />
                      <span className="absolute top-0 right-0 w-6 h-6 border-t-[2.5px] border-r-[2.5px] border-[#b7d668] rounded-tr-[20px]" />
                      <span className="absolute bottom-0 left-0 w-6 h-6 border-b-[2.5px] border-l-[2.5px] border-[#b7d668] rounded-bl-[20px]" />
                      <span className="absolute bottom-0 right-0 w-6 h-6 border-b-[2.5px] border-r-[2.5px] border-[#b7d668] rounded-br-[20px]" />

                      {/* Center faint alignment guide ticks */}
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 w-2 h-[1px] bg-[#c8d8b2]/35" />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 w-2 h-[1px] bg-[#c8d8b2]/35" />

                      {/* Animated Up-and-Down Scanning Beam */}
                      <div className="animate-barcode-sweep absolute left-3.5 right-3.5 top-0 flex flex-col items-center">
                        <div className="w-full h-6 -mt-3 bg-gradient-to-b from-transparent via-[#b8d868]/18 to-transparent flex items-center">
                          <div className="w-full h-[2px] rounded-full bg-gradient-to-r from-transparent via-[#c2e06e] to-transparent" />
                        </div>
                      </div>
                    </div>

                    {/* Top instructional pill above viewfinder (z-10 so never dimmed) */}
                    <div className="relative z-10 order-first mb-5 px-4 py-2 rounded-full bg-[#111b0c]/88 border border-[#384b28] text-xs sm:text-[13px] font-semibold text-[#e8efe0] text-center shadow-md">
                      {copy.pointAtBarcode}
                    </div>

                    {photoScanFeedback && (
                      <div className="relative z-10 mt-4 max-w-xs px-3.5 py-2 rounded-2xl bg-amber-950/95 border border-amber-700/70 text-amber-100 text-xs text-center shadow-lg">
                        {photoScanFeedback}
                      </div>
                    )}
                  </div>

                  {/* Top camera toolbar (Torch if supported + Scan from Photo) */}
                  <div className="absolute top-4 left-4 right-4 flex items-center justify-between pointer-events-auto z-10">
                    <div className="flex items-center gap-2">
                      {torchSupported && (
                        <button
                          id="btn-barcode-torch"
                          type="button"
                          onClick={() => void toggleTorch()}
                          className={`w-10 h-10 rounded-full border active:scale-95 transition flex items-center justify-center cursor-pointer shadow-md ${
                            torchOn
                              ? 'bg-[#badd55] border-[#d8ee8a] text-[#0c1506]'
                              : 'bg-[#121d0c]/90 border-[#384b28] text-[#e1ead5] hover:border-[#5b7840]'
                          }`}
                          title={copy.toggleFlash}
                        >
                          {torchOn ? (
                            <FlashlightOff className="w-4 h-4" />
                          ) : (
                            <Flashlight className="w-4 h-4 text-[#b4d665]" />
                          )}
                        </button>
                      )}
                    </div>

                    <button
                      id="btn-barcode-from-gallery"
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-full bg-[#121d0c]/90 border border-[#384b28] text-xs font-semibold text-[#e1ead5] hover:border-[#5b7840] hover:text-[#f2f6eb] active:scale-95 transition cursor-pointer shadow-md"
                      title={copy.scanFromPhoto}
                    >
                      <ImageIcon className="w-4 h-4 text-[#b4d665]" />
                      <span>{copy.scanFromPhoto}</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Fetching Product Details State */}
          {stage === 'fetching' && (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
              <div className="w-16 h-16 rounded-3xl bg-[#1f3114] border border-[#567a32] flex items-center justify-center text-[#c7eb5d] shadow-[0_0_24px_rgba(199,235,93,0.18)]">
                <RefreshCw className="w-8 h-8 animate-spin" />
              </div>
              <div className="space-y-1.5">
                <p className="text-sm sm:text-base font-bold text-[#f2f6eb]">
                  {copy.fetchingProduct}
                </p>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#182610] border border-[#3a5226] text-xs font-mono text-[#c7eb5d]">
                  <ScanBarcode className="w-3.5 h-3.5" />
                  <span dir="ltr">{scannedCode}</span>
                </div>
              </div>
            </div>
          )}

          {/* Found Product With Nutrition Facts & Portion Selector */}
          {stage === 'found' && product && (
            <div className="flex-1 p-4 sm:p-5 space-y-4 overflow-y-auto">
              {/* Product Identity Card */}
              <div className="p-4 rounded-[24px] bg-[#16230f] border border-[#3e5728] flex items-start gap-3.5">
                {product.imageUrl && !imgLoadFailed ? (
                  <img
                    src={product.imageUrl}
                    alt={product.productName}
                    onError={() => setImgLoadFailed(true)}
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-contain bg-white p-1 shrink-0 border border-[#4a6731]"
                  />
                ) : (
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#203216] border border-[#45612c] flex items-center justify-center text-[#b7e44f] shrink-0">
                    <Package className="w-8 h-8" />
                  </div>
                )}

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#a8c488] truncate">
                      {product.brand || copy.brandUnknown}
                    </span>
                    {product.nutriscoreGrade && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border shrink-0 ${
                          nutriScoreColors[product.nutriscoreGrade] ||
                          'bg-[#243718] text-[#dce8cb] border-[#4b6731]'
                        }`}
                      >
                        {copy.nutriScore} {product.nutriscoreGrade}
                      </span>
                    )}
                  </div>

                  <h4 className="font-bold text-sm sm:text-base text-[#f4f7ef] leading-snug">
                    {product.productName}
                  </h4>

                  <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-[#9ab085]">
                    <span dir="ltr" className="font-mono px-2 py-0.5 rounded-full bg-[#101a0a] border border-[#334821] text-[#c7eb5d]">
                      {product.barcode}
                    </span>
                    {product.quantityLabel && (
                      <span className="px-2 py-0.5 rounded-full bg-[#101a0a] border border-[#334821]">
                        {product.quantityLabel}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Portion & Grams Control Card */}
              <div className="p-4 rounded-[24px] bg-[#14200d] border border-[#374d24] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-bold text-[#e5efda]">
                    {copy.portionGramsLabel}
                  </span>
                  <span className="text-[11px] text-[#95ab80]">
                    {copy.per100Base} {unitLabel}: {product.per100g.calories} kcal
                  </span>
                </div>

                {/* Preset Portion Pills */}
                <div className="flex flex-wrap gap-2">
                  {product.perServing && product.perServing.grams > 0 && (
                    <button
                      type="button"
                      onClick={() => setGramsInput(Math.round(product.perServing!.grams))}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                        Math.abs(gramsInput - product.perServing.grams) < 1
                          ? 'bg-[#c7eb5d] text-[#0c1506] border-[#ecfe9e]'
                          : 'bg-[#1b2b12] text-[#d6e4c5] border-[#3d5428] hover:border-[#78a83b]'
                      }`}
                    >
                      {copy.presetServing} ({Math.round(product.perServing.grams)} {unitLabel})
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setGramsInput(100)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                      gramsInput === 100
                        ? 'bg-[#c7eb5d] text-[#0c1506] border-[#ecfe9e]'
                        : 'bg-[#1b2b12] text-[#d6e4c5] border-[#3d5428] hover:border-[#78a83b]'
                    }`}
                  >
                    {copy.preset100g} {unitLabel}
                  </button>

                  {product.packageGrams && product.packageGrams > 0 && (
                    <button
                      type="button"
                      onClick={() => setGramsInput(Math.round(product.packageGrams!))}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                        Math.abs(gramsInput - product.packageGrams) < 1
                          ? 'bg-[#c7eb5d] text-[#0c1506] border-[#ecfe9e]'
                          : 'bg-[#1b2b12] text-[#d6e4c5] border-[#3d5428] hover:border-[#78a83b]'
                      }`}
                    >
                      {copy.presetPackage} ({Math.round(product.packageGrams)} {unitLabel})
                    </button>
                  )}
                </div>

                {/* Stepper + Numeric Gram Input */}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setGramsInput((prev) => Math.max(1, prev - 10))}
                    className="w-10 h-10 rounded-2xl bg-[#1d2e14] border border-[#3e5628] text-[#e6f0d8] hover:border-[#9ad23f] flex items-center justify-center cursor-pointer active:scale-95 transition shrink-0"
                    aria-label="-10"
                  >
                    <Minus className="w-4 h-4" />
                  </button>

                  <div className="relative flex-1">
                    <input
                      id="input-barcode-grams"
                      type="number"
                      min={1}
                      max={5000}
                      value={gramsInput}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setGramsInput(Number.isFinite(val) && val > 0 ? val : 1);
                      }}
                      className="w-full h-10 rounded-2xl bg-[#0d1609] border border-[#3d5528] focus:border-[#c7eb5d] focus:outline-none text-center font-extrabold text-sm text-[#f4f7ef]"
                    />
                    <span className="absolute top-1/2 -translate-y-1/2 end-3 text-xs font-semibold text-[#8ea579] pointer-events-none">
                      {unitLabel}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setGramsInput((prev) => Math.min(5000, prev + 10))}
                    className="w-10 h-10 rounded-2xl bg-[#1d2e14] border border-[#3e5628] text-[#e6f0d8] hover:border-[#9ad23f] flex items-center justify-center cursor-pointer active:scale-95 transition shrink-0"
                    aria-label="+10"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Live Calculated Nutrition Summary Card */}
              <div className="p-4 rounded-[24px] bg-gradient-to-br from-[#1d2f14] to-[#121e0c] border border-[#48652d] space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#b8d493]">
                    <Flame className="w-4 h-4 text-[#c7eb5d]" />
                    <span>{copy.caloriesLabel}</span>
                  </div>
                  <div className="text-2xl font-black text-[#d8f374] tabular-nums">
                    {liveMacros.calories}{' '}
                    <span className="text-xs font-bold text-[#9fb886]">kcal</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="p-2.5 rounded-2xl bg-[#0e1809]/80 border border-[#334822] text-center">
                    <div className="text-[11px] text-[#98ae83] font-medium mb-0.5">
                      {copy.proteinLabel}
                    </div>
                    <div className="text-sm font-extrabold text-[#f2f6eb] tabular-nums" dir="ltr">
                      {liveMacros.protein}g
                    </div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-[#0e1809]/80 border border-[#334822] text-center">
                    <div className="text-[11px] text-[#98ae83] font-medium mb-0.5">
                      {copy.carbsLabel}
                    </div>
                    <div className="text-sm font-extrabold text-[#f2f6eb] tabular-nums" dir="ltr">
                      {liveMacros.carbs}g
                    </div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-[#0e1809]/80 border border-[#334822] text-center">
                    <div className="text-[11px] text-[#98ae83] font-medium mb-0.5">
                      {copy.fatLabel}
                    </div>
                    <div className="text-sm font-extrabold text-[#f2f6eb] tabular-nums" dir="ltr">
                      {liveMacros.fat}g
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Product Not Found or Missing Nutrition Label */}
          {stage === 'not_found' && (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
              <div className="w-16 h-16 rounded-3xl bg-[#223117] border border-[#4c6731] flex items-center justify-center text-amber-300">
                <AlertCircle className="w-8 h-8" />
              </div>

              <div className="space-y-1.5 max-w-sm">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#15220e] border border-[#384e25] text-xs font-mono text-[#c7eb5d]">
                  <ScanBarcode className="w-3.5 h-3.5" />
                  <span dir="ltr">{scannedCode}</span>
                </div>

                {product?.productName && (
                  <p className="text-sm font-extrabold text-[#f2f6eb] pt-1">
                    {product.productName}
                    {product.brand ? ` (${product.brand})` : ''}
                  </p>
                )}

                <h4 className="font-bold text-base text-[#f4f7ef]">
                  {product ? copy.missingNutritionTitle : copy.notFoundTitle}
                </h4>
                <p className="text-xs sm:text-sm text-[#aec09b] leading-relaxed">
                  {product ? copy.missingNutritionDesc : copy.notFoundDesc}
                </p>
              </div>

              <div className="flex flex-col gap-2.5 w-full max-w-xs pt-2">
                <button
                  id="btn-barcode-photo-nutrition-label"
                  type="button"
                  onClick={() => {
                    stopCamera();
                    const note = product?.productName
                      ? `${product.productName}${product.brand ? ` (${product.brand})` : ''} - ${copy.barcodeNumber}: ${scannedCode}`
                      : undefined;
                    onFallbackToNutritionPhoto(note);
                  }}
                  className="flex items-center justify-center gap-2 py-3.5 px-4 rounded-full bg-gradient-to-b from-[#d8f374] via-[#c7eb5d] to-[#b4e44e] text-[#0c1506] font-extrabold text-xs sm:text-sm border border-[#ecfe9e]/85 shadow-[0_6px_18px_rgba(186,232,72,0.25)] cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>{copy.captureNutritionLabel}</span>
                </button>

                <button
                  type="button"
                  onClick={handleRescan}
                  className="flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-[#1a2912] border border-[#3d5428] text-xs font-bold text-[#e5efd8] hover:bg-[#223516] cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{copy.scanAnother}</span>
                </button>
              </div>
            </div>
          )}

          {/* Lookup Error State */}
          {stage === 'error' && (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
              <div className="w-16 h-16 rounded-3xl bg-red-950/60 border border-red-800/60 flex items-center justify-center text-red-300">
                <AlertCircle className="w-8 h-8" />
              </div>
              <div className="space-y-1.5 max-w-sm">
                <h4 className="font-bold text-base text-[#f4f7ef]">{copy.lookupFailedTitle}</h4>
                <p className="text-xs text-red-200/90 leading-relaxed">{lookupError}</p>
              </div>
              <div className="flex flex-col gap-2.5 w-full max-w-xs pt-2">
                <button
                  type="button"
                  onClick={() => void executeLookup(scannedCode)}
                  className="flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-gradient-to-b from-[#d8f374] via-[#c7eb5d] to-[#b4e44e] text-[#0c1506] font-extrabold text-xs cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>{copy.retryLookup}</span>
                </button>
                <button
                  type="button"
                  onClick={handleRescan}
                  className="flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-[#1a2912] border border-[#3d5428] text-xs font-bold text-[#e5efd8] cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{copy.scanAnother}</span>
                </button>
              </div>
            </div>
          )}

          {/* Manual Barcode Input Drawer */}
          {showManualEntry && stage === 'scanning' && (
            <div className="absolute inset-x-0 bottom-0 z-20 p-4 bg-[#121f0c]/95 border-t border-[#435d2b] backdrop-blur-md animate-in slide-in-from-bottom-4 duration-150">
              <form onSubmit={handleManualSubmit} className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#e5efda]">{copy.manualEntryBtn}</span>
                  <button
                    type="button"
                    onClick={() => setShowManualEntry(false)}
                    className="text-xs text-[#9fb886] hover:text-white cursor-pointer"
                  >
                    {copy.cancel}
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id="input-manual-barcode"
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    value={manualCodeInput}
                    onChange={(e) => setManualCodeInput(e.target.value)}
                    placeholder={copy.manualPlaceholder}
                    autoFocus
                    className="flex-1 h-11 px-3.5 rounded-2xl bg-[#091205] border border-[#445f2c] focus:border-[#c7eb5d] focus:outline-none text-sm font-mono text-[#f4f7ef] placeholder:text-[#728562]"
                  />
                  <button
                    id="btn-submit-manual-barcode"
                    type="submit"
                    className="h-11 px-5 rounded-2xl bg-gradient-to-b from-[#d8f374] to-[#b4e44e] text-[#0c1506] font-extrabold text-xs cursor-pointer shrink-0"
                  >
                    {copy.manualSearch}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>

        {/* Footer (Hidden when cameraError already lists manual entry; top X closes at any time) */}
        {((stage === 'scanning' && !cameraError) || (stage === 'found' && product)) && (
          <footer className="p-4 sm:p-5 bg-[#111c0b] border-t border-[#293a1d] flex items-center justify-center gap-2.5 shrink-0 z-20">
            {stage === 'scanning' && !cameraError && (
              <button
                id="btn-toggle-manual-barcode"
                type="button"
                onClick={() => setShowManualEntry((v) => !v)}
                className="w-full py-3 px-4 rounded-full bg-[#1b2b13] border border-[#394f27] text-xs sm:text-sm font-bold text-[#dce7cd] hover:brightness-110 transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Keyboard className="w-4 h-4 text-[#b4d665]" />
                <span>{copy.manualEntryBtn}</span>
              </button>
            )}

            {stage === 'found' && product && (
              <>
                <button
                  id="btn-rescan-barcode"
                  type="button"
                  onClick={handleRescan}
                  className="px-4 py-3 rounded-full bg-[#1a2912] border border-[#384d26] text-xs font-bold text-[#c5d6b1] hover:text-[#f2f6eb] transition flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{copy.scanAnother}</span>
                </button>

                <button
                  id="btn-confirm-barcode-product"
                  type="button"
                  onClick={handleConfirm}
                  className="flex-1 py-3 px-4 rounded-full bg-gradient-to-b from-[#cbe668] via-[#badd55] to-[#a9d146] text-[#0c1506] font-extrabold text-xs sm:text-sm border border-[#dff294]/70 shadow-[0_6px_16px_rgba(169,209,70,0.22)] hover:brightness-105 active:scale-[0.98] transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Check className="w-4 h-4 stroke-[2.5] shrink-0" />
                  <span className="truncate">{copy.confirmAdd}</span>
                </button>
              </>
            )}
          </footer>
        )}
      </div>
    </div>
  );
}
