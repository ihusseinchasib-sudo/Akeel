import React, { Component, type ReactNode } from 'react';
import { RotateCcw, AlertTriangle, ShieldCheck } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('[ErrorBoundary caught error]:', error, errorInfo);
    this.setState({ errorInfo });
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleReset = () => {
    try {
      sessionStorage.clear();
    } catch {
      // ignore
    }
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen bg-gradient-to-b from-[#f3f7ec] via-[#ebf2df] to-[#e1ebd2] dark:from-[#0a1606] dark:via-[#0b1707] dark:to-[#071104] text-[#17250e] dark:text-[#f2f6eb] flex items-center justify-center p-4 font-sans"
          dir="rtl"
        >
          <div className="w-full max-w-md bg-white/92 dark:bg-gradient-to-b dark:from-[#1f3114] dark:to-[#101a0a] border border-[#ccd9ba] dark:border-[#3c5429] rounded-[30px] p-6 sm:p-8 shadow-xl dark:shadow-[0_24px_60px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(190,242,100,0.22)] text-center">
            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-amber-50 dark:bg-[#233217] border border-amber-200 dark:border-[#4b6731] flex items-center justify-center text-amber-600 dark:text-amber-300">
              <AlertTriangle className="w-7 h-7" />
            </div>

            <h2 className="text-lg sm:text-xl font-bold text-[#17250e] dark:text-[#f2f6eb] mb-2">
              حدث خطأ غير متوقع
            </h2>

            <p className="text-xs sm:text-sm text-[#5d734b] dark:text-[#a2b88b] leading-relaxed mb-6">
              تم احتواء المشكلة تلقائياً لمنع فقدان بياناتك. بياناتك وسجل وجباتك محفوظة بأمان.
            </p>

            <div className="space-y-2.5">
              <button
                onClick={this.handleReset}
                className="w-full py-3.5 px-4 rounded-full bg-gradient-to-b from-[#d8f374] via-[#c7eb5d] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/85 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-[0_6px_18px_rgba(186,232,72,0.24)] active:scale-[0.98] transition cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>استئناف التطبيق</span>
              </button>

              <button
                onClick={this.handleReload}
                className="w-full py-3 px-4 rounded-full border border-[#c5d4af] dark:border-[#3e5428] bg-[#edf3e3] dark:bg-[#1a2912] hover:bg-[#e1ebd2] dark:hover:bg-[#223516] text-[#2c431a] dark:text-[#e5f0d6] text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>إعادة تحميل الصفحة</span>
              </button>
            </div>

            {import.meta.env.DEV && this.state.error && (
              <div className="mt-6 text-left p-3 rounded-2xl bg-[#f1f6e8] dark:bg-[#111c0c] border border-[#d2dec0] dark:border-[#324324] text-[10px] font-mono text-[#526841] dark:text-[#9eb587] overflow-x-auto max-h-32">
                {this.state.error.toString()}
              </div>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
