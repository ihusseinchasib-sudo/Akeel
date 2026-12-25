import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Smartphone,
  ExternalLink,
  Copy,
  Check,
  Download,
  Loader2,
  Sparkles,
  Monitor,
  Info,
  Share2,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { TodayWidgetCard } from './TodayWidgetCard';
import { registerAppWidget, type WidgetDataPayload } from '../services/widgetManager';

interface WidgetModalProps {
  isOpen: boolean;
  onClose: () => void;
  widgetData: WidgetDataPayload;
  isRTL?: boolean;
}

export const WidgetModal: React.FC<WidgetModalProps> = ({
  isOpen,
  onClose,
  widgetData,
  isRTL = true,
}) => {
  const [copied, setCopied] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [widgetApiStatus, setWidgetApiStatus] = useState<string | null>(null);
  const [isCheckingApi, setIsCheckingApi] = useState(false);
  const [activeTab, setActiveTab] = useState<'preview' | 'android' | 'desktop'>('preview');

  const widgetCardRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const linkCleanupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const downloadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (linkCleanupTimerRef.current) clearTimeout(linkCleanupTimerRef.current);
      if (downloadTimerRef.current) clearTimeout(downloadTimerRef.current);
    };
  }, []);

  if (!isOpen) return null;

  const widgetUrl = typeof window !== 'undefined' ? `${window.location.origin}/widget.html` : '/widget.html';

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(widgetUrl);
      } else {
        const input = document.createElement('input');
        input.value = widgetUrl;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.warn('Copy failed:', err);
    }
  };

  const handleOpenStandalone = () => {
    window.open('/widget.html', '_blank', 'width=480,height=280,menubar=no,status=no');
  };

  const handleRegisterApi = async () => {
    setIsCheckingApi(true);
    try {
      const res = await registerAppWidget();
      setWidgetApiStatus(res.message);
    } catch (e: unknown) {
      setWidgetApiStatus(e instanceof Error && e.message ? e.message : 'حدث خطأ أثناء فحص الـ Widget API');
    } finally {
      setIsCheckingApi(false);
    }
  };

  const handleDownloadImage = async () => {
    if (!widgetCardRef.current || isDownloading) return;
    setIsDownloading(true);
    try {
      const node = widgetCardRef.current;
      const dataUrl = await toPng(node, {
        quality: 1.0,
        pixelRatio: 2.5,
        backgroundColor: '#121e0b',
        skipFonts: true,
        cacheBust: true,
      });

      const link = document.createElement('a');
      const dateStr = widgetData.dateStr || new Date().toISOString().slice(0, 10);
      link.href = dataUrl;
      link.download = `akeel-daily-widget-${dateStr}.png`;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();

      if (linkCleanupTimerRef.current) clearTimeout(linkCleanupTimerRef.current);
      linkCleanupTimerRef.current = setTimeout(() => {
        if (document.body.contains(link)) {
          document.body.removeChild(link);
        }
      }, 300);

      setDownloadSuccess(true);
      if (downloadTimerRef.current) clearTimeout(downloadTimerRef.current);
      downloadTimerRef.current = setTimeout(() => setDownloadSuccess(false), 2000);
    } catch (err) {
      console.error('Failed to download widget image:', err);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleShareWidget = async () => {
    if (!widgetCardRef.current) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        const node = widgetCardRef.current;
        const dataUrl = await toPng(node, {
          quality: 1.0,
          pixelRatio: 2.0,
          backgroundColor: '#121e0b',
          skipFonts: true,
          cacheBust: true,
        });
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        const dateStr = widgetData.dateStr || 'today';
        const file = new File([blob], `akeel-widget-${dateStr}.png`, {
          type: 'image/png',
        });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: 'إجمالي سعرات اليوم - Akeel',
            text: `إجمالي سعراتي اليوم: ${widgetData.totalCalories.toLocaleString('en-US')} سعرة`,
            files: [file],
          });
          return;
        }
      }
      handleDownloadImage();
    } catch (e) {
      // User cancelled share
    }
  };

  return (
    <div
      id="widget-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#050a03]/80 backdrop-blur-sm animate-in fade-in duration-200 overflow-y-auto"
      dir={isRTL ? 'rtl' : 'ltr'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="widget-modal-container"
        className="w-full max-w-lg bg-gradient-to-b from-[#172610] via-[#101c0b] to-[#0a1306] border border-[#3c5429] rounded-[30px] overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(190,242,100,0.22)] flex flex-col text-[#f2f6eb] max-h-[92vh]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#2e4220] bg-[#15220e]/90">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-[#223516] border border-[#44612c] text-[#c7eb5d] shadow-2xs">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base sm:text-lg text-[#f2f6eb]">
                ويدجت الشاشة الرئيسية
              </h3>
              <p className="text-xs text-[#9eb587]">
                بياناتك الحقيقية المسجلة لليوم في ويدجت أنيق
              </p>
            </div>
          </div>
          <button
            id="btn-close-widget-modal"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center bg-[#1b2b12] border border-[#3a5226] text-[#9eb587] hover:text-[#f2f6eb] hover:border-[#62853e] transition cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Modal Tabs */}
        <div className="flex items-center border-b border-[#2e4220] px-4 bg-[#0d1708]/75 text-xs font-semibold overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('preview')}
            className={`py-3 px-3.5 border-b-2 transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'preview'
                ? 'border-[#c7eb5d] text-[#d8f374]'
                : 'border-transparent text-[#8fa776] hover:text-[#dce8cd]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>معاينة الويدجت</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('android')}
            className={`py-3 px-3.5 border-b-2 transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'android'
                ? 'border-[#c7eb5d] text-[#d8f374]'
                : 'border-transparent text-[#8fa776] hover:text-[#dce8cd]'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>تثبيت على الأندرويد</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('desktop')}
            className={`py-3 px-3.5 border-b-2 transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'desktop'
                ? 'border-[#c7eb5d] text-[#d8f374]'
                : 'border-transparent text-[#8fa776] hover:text-[#dce8cd]'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>سطح المكتب والـ PWA</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-5">
          {activeTab === 'preview' && (
            <>
              {/* Live Widget Card Preview */}
              <div className="flex flex-col items-center justify-center p-2.5 sm:p-3.5 bg-[#091205]/85 rounded-[28px] border border-[#314620]">
                <TodayWidgetCard
                  ref={widgetCardRef}
                  dateLabel={widgetData.formattedDateLabel}
                  totalCalories={widgetData.totalCalories}
                  protein={widgetData.protein}
                  carbs={widgetData.carbs}
                  fat={widgetData.fat}
                  showShadow={true}
                />
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
                <button
                  id="btn-open-standalone-widget"
                  type="button"
                  onClick={handleOpenStandalone}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-full bg-[#1a2912] hover:bg-[#223516] text-[#e5f0d6] border border-[#3c5428] text-xs font-semibold transition cursor-pointer"
                >
                  <ExternalLink className="w-4 h-4 text-[#c7eb5d]" />
                  <span>نافذة مستقلة</span>
                </button>

                <button
                  id="btn-copy-widget-link"
                  type="button"
                  onClick={handleCopyLink}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-full bg-[#1a2912] hover:bg-[#223516] text-[#e5f0d6] border border-[#3c5428] text-xs font-semibold transition cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 text-[#c7eb5d]" />
                      <span className="text-[#c7eb5d]">تم النسخ!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-[#b3c89c]" />
                      <span>نسخ الرابط</span>
                    </>
                  )}
                </button>

                <button
                  id="btn-download-widget-image"
                  type="button"
                  onClick={handleDownloadImage}
                  disabled={isDownloading}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-full bg-[#1a2912] hover:bg-[#223516] text-[#e5f0d6] border border-[#3c5428] text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                >
                  {isDownloading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#9eb587]" />
                  ) : downloadSuccess ? (
                    <>
                      <Check className="w-4 h-4 text-[#c7eb5d]" />
                      <span className="text-[#c7eb5d]">تم الحفظ!</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4 text-[#b3c89c]" />
                      <span>حفظ كصورة</span>
                    </>
                  )}
                </button>

                <button
                  id="btn-share-widget"
                  type="button"
                  onClick={handleShareWidget}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-full bg-gradient-to-b from-[#d8f374] via-[#c7eb5d] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/85 text-xs font-extrabold shadow-[0_6px_16px_rgba(186,232,72,0.24)] active:scale-[0.98] transition cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span>مشاركة</span>
                </button>
              </div>

              {/* Real-time sync badge */}
              <div className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-[#182710] border border-[#44612c] text-xs text-[#d8e8c3]">
                <Info className="w-4 h-4 shrink-0 text-[#c7eb5d]" />
                <span>
                  يتم تحديث الويدجت تلقائياً فور تسجيل أو تعديل أي وجبة طوال اليوم مع حساب السعرات والماكروز بدقة.
                </span>
              </div>
            </>
          )}

          {activeTab === 'android' && (
            <div className="space-y-3.5 text-xs text-[#c7d9b3]">
              <div className="p-4 rounded-[22px] bg-[#14220c] border border-[#364d24] space-y-3">
                <h4 className="font-bold text-sm text-[#f2f6eb] flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-[#c7eb5d]" />
                  طريقة إضافة الويدجت على شاشة هاتف Android:
                </h4>
                <ol className="list-decimal list-inside space-y-2 text-[#c7d9b3] leading-relaxed pr-1">
                  <li>
                    تأكد أولاً من تثبيت تطبيق <strong className="text-[#f2f6eb]">Akeel</strong> عبر خيار (تثبيت التطبيق) في متصفح Chrome.
                  </li>
                  <li>
                    اضغط مطولاً على أي مساحة فارغة في شاشة هاتفك الرئيسية، ثم اختر <strong className="text-[#f2f6eb]">الأدوات (Widgets)</strong>.
                  </li>
                  <li>
                    ابحث عن تطبيق <strong className="text-[#f2f6eb]">Akeel</strong> أو قسم <strong className="text-[#f2f6eb]">Chromium PWA</strong> واختر ويدجت سعرات اليوم.
                  </li>
                  <li>
                    أو يمكنك فتح رابط الويدجت المستقل (<code className="text-[#d8f374] bg-[#213315] px-1.5 py-0.5 rounded-lg">/widget.html</code>) واختيار <strong className="text-[#f2f6eb]">"إضافة إلى الشاشة الرئيسية"</strong> من قائمة المتصفح ليعمل كأداة عائمة وسريعة.
                  </li>
                </ol>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleOpenStandalone}
                  className="py-2.5 px-4 rounded-full bg-gradient-to-b from-[#d8f374] via-[#c7eb5d] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/85 font-extrabold shadow-[0_6px_16px_rgba(186,232,72,0.24)] transition cursor-pointer flex items-center gap-1.5"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>فتح صفحة الويدجت المستقلة</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'desktop' && (
            <div className="space-y-3.5 text-xs text-[#c7d9b3]">
              <div className="p-4 rounded-[22px] bg-[#14220c] border border-[#364d24] space-y-3">
                <h4 className="font-bold text-sm text-[#f2f6eb] flex items-center gap-2">
                  <Monitor className="w-4 h-4 text-[#c7eb5d]" />
                  دعم الـ Desktop Widgets و Chromium API:
                </h4>
                <p className="leading-relaxed">
                  تم تعريف الويدجت رسمياً في ملف <code className="text-[#d8f374] bg-[#213315] px-1.5 py-0.5 rounded-lg">manifest.json</code> وقالب Adaptive Card لدعم ويدجت أنظمة التشغيل (Windows 11 Widgets Board و macOS / Linux Chromium).
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleRegisterApi}
                    disabled={isCheckingApi}
                    className="py-2.5 px-4 rounded-full bg-[#1a2912] hover:bg-[#223516] text-[#f2f6eb] font-semibold border border-[#3c5428] transition cursor-pointer flex items-center gap-2"
                  >
                    {isCheckingApi ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#9eb587]" />
                    ) : (
                      <Sparkles className="w-4 h-4 text-[#c7eb5d]" />
                    )}
                    <span>التحقق من دعم الـ Widget API في المتصفح</span>
                  </button>
                  {widgetApiStatus && (
                    <p className="mt-2.5 text-[#c7eb5d] font-medium bg-[#0e1a08] p-3 rounded-2xl border border-[#3a5226]">
                      {widgetApiStatus}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
