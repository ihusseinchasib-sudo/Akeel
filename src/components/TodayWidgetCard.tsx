import { forwardRef } from 'react';

export interface TodayWidgetCardProps {
  dateLabel: string;
  totalCalories: number;
  protein: number;
  carbs: number;
  fat: number;
  className?: string;
  onClick?: () => void;
  showShadow?: boolean;
}

export const TodayWidgetCard = forwardRef<HTMLDivElement, TodayWidgetCardProps>(
  (
    {
      dateLabel,
      totalCalories,
      protein,
      carbs,
      fat,
      className = '',
      onClick,
      showShadow = true,
    },
    ref
  ) => {
    return (
      <div
        ref={ref}
        id="akeel-live-widget-card"
        dir="rtl"
        onClick={onClick}
        className={`w-full max-w-[480px] bg-gradient-to-br from-[#1f3114] via-[#13200c] to-[#0c1607] border border-[#3c5428] rounded-[28px] p-5 sm:p-6 text-[#f2f6eb] select-none transition-all shadow-[inset_0_1px_0_rgba(190,242,100,0.22)] ${
          showShadow ? 'shadow-[0_20px_50px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(190,242,100,0.22)]' : ''
        } ${onClick ? 'cursor-pointer hover:border-[#62853e] active:scale-[0.99]' : ''} ${className}`}
        style={{
          WebkitFontSmoothing: 'antialiased',
          MozOsxFontSmoothing: 'grayscale',
        }}
      >
        {/* Top Row: Calories + Title */}
        <div className="flex items-start justify-between gap-4">
          {/* Calorie Count on Left */}
          <div className="flex flex-col items-start text-left order-2 sm:order-2">
            <span
              id="widget-display-calories"
              className="text-4xl sm:text-5xl font-black text-[#c7eb5d] font-mono tracking-tight leading-none"
            >
              {(totalCalories || 0).toLocaleString('en-US')}
            </span>
            <span className="text-xs sm:text-sm font-semibold text-[#9eb587] mt-1">
              سعرة
            </span>
          </div>

          {/* Date & Title on Right */}
          <div className="flex flex-col items-start text-right order-1 sm:order-1">
            <span
              id="widget-display-date"
              className="text-xs sm:text-sm font-medium text-[#9eb587] tracking-normal"
            >
              {dateLabel || 'اليوم'}
            </span>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#c5ef56] opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#c5ef56]"></span>
              </span>
              <span className="text-xl sm:text-2xl font-bold text-[#f2f6eb] tracking-tight">
                إجمالي سعرات اليوم
              </span>
            </div>
          </div>
        </div>

        {/* Horizontal Divider */}
        <div className="border-b border-[#334822] my-3.5 sm:my-4" />

        {/* Bottom Row: 3 Macro Boxes */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3 text-center">
          {/* Protein (Right) */}
          <div className="bg-[#182710] border border-[#354b23] rounded-2xl py-2.5 px-2 sm:py-3 sm:px-3 flex flex-col items-center justify-center">
            <span className="text-[11px] sm:text-xs font-semibold text-[#a8e84e] mb-1">
              بروتين
            </span>
            <span
              id="widget-display-protein"
              className="text-base sm:text-lg font-bold text-[#f2f6eb] font-mono"
            >
              {Math.round(protein || 0)}g
            </span>
          </div>

          {/* Carbs (Center) */}
          <div className="bg-[#182710] border border-[#354b23] rounded-2xl py-2.5 px-2 sm:py-3 sm:px-3 flex flex-col items-center justify-center">
            <span className="text-[11px] sm:text-xs font-semibold text-[#f3c64f] mb-1">
              كربوهيدرات
            </span>
            <span
              id="widget-display-carbs"
              className="text-base sm:text-lg font-bold text-[#f2f6eb] font-mono"
            >
              {Math.round(carbs || 0)}g
            </span>
          </div>

          {/* Fat (Left) */}
          <div className="bg-[#182710] border border-[#354b23] rounded-2xl py-2.5 px-2 sm:py-3 sm:px-3 flex flex-col items-center justify-center">
            <span className="text-[11px] sm:text-xs font-semibold text-[#ec8f4e] mb-1">
              دهون
            </span>
            <span
              id="widget-display-fat"
              className="text-base sm:text-lg font-bold text-[#f2f6eb] font-mono"
            >
              {Math.round(fat || 0)}g
            </span>
          </div>
        </div>
      </div>
    );
  }
);

TodayWidgetCard.displayName = 'TodayWidgetCard';
