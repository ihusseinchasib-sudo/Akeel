import { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        id="btn-pwa-install"
        onClick={install}
        className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold rounded-full bg-gradient-to-b from-[#d8f374] via-[#c7eb5d] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/85 active:scale-95 transition-all shadow-[0_4px_12px_rgba(186,232,72,0.22)] cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        <span>تثبيت التطبيق</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          id="btn-ios-pwa-guide"
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-full bg-[#e6f2cf] dark:bg-[#1b2b12] text-[#284214] dark:text-[#d8f374] border border-[#bfd49d] dark:border-[#3e5428] hover:bg-[#dceac3] dark:hover:bg-[#233717] active:scale-95 transition-all cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>تثبيت على الآيفون</span>
        </button>

        {showIOSGuide && (
          <div
            id="ios-pwa-modal"
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#060d04]/75 p-4 backdrop-blur-xs"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-[28px] bg-[#f8fbf3] dark:bg-gradient-to-b dark:from-[#1a2a12] dark:to-[#101a0a] p-6 shadow-2xl border border-[#c9d7b5] dark:border-[#3e5429] text-[#17250e] dark:text-[#f2f6eb]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#dde8ce] dark:border-[#2d411f]">
                <h3 className="font-bold text-base">تثبيت التطبيق على الآيفون</h3>
                <button
                  id="btn-close-ios-guide"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1.5 text-[#61784e] dark:text-[#9eb587] hover:text-[#17250e] dark:hover:text-[#f2f6eb] rounded-full cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="mt-4 space-y-3 text-sm text-[#4e643e] dark:text-[#c7d9b3] leading-relaxed">
                <p>
                  1. اضغط على أيقونة <strong className="text-[#17250e] dark:text-[#f2f6eb]">المشاركة (Share)</strong> في شريط متصفح Safari بالأسفل.
                </p>
                <p>
                  2. مرر للأسفل واختر <strong className="text-[#17250e] dark:text-[#f2f6eb]">إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
                </p>
                <p>
                  3. اضغط <strong className="text-[#17250e] dark:text-[#f2f6eb]">إضافة (Add)</strong> في الزاوية العلوية لاستخدام التطبيق دون متصفح.
                </p>
              </div>
              <button
                id="btn-dismiss-ios-guide"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 w-full py-2.5 rounded-full bg-gradient-to-b from-[#d8f374] via-[#c7eb5d] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/85 text-sm font-extrabold shadow-[0_6px_16px_rgba(186,232,72,0.24)] active:scale-98 transition cursor-pointer"
              >
                حسناً، فهمت
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
