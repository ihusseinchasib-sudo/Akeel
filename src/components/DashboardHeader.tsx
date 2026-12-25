import React from 'react';
import { Settings as SettingsIcon } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { ChecklistIcon } from './ChecklistIcon';
import { AppLogo } from './AppLogo';

interface DashboardHeaderProps {
  onOpenHistory?: () => void;
  onOpenWeeklyChart?: () => void;
  onOpenGoals?: () => void;
  onOpenSettings: () => void;
  historyTitle?: string;
  settingsTitle: string;
  weeklyChartTitle?: string;
  goalsTitle?: string;
  isRTL?: boolean;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  onOpenGoals,
  onOpenSettings,
  settingsTitle,
  goalsTitle = 'قائمة الأهداف',
}) => {
  return (
    <header className="sticky top-0 z-30 safe-area-top bg-[#f3f7ec]/88 dark:bg-[#0a1608]/88 backdrop-blur-md border-b border-[#cfe0b9]/80 dark:border-[#243419]/80 transition-colors">
      <div className="max-w-xl mx-auto px-4 py-3 sm:py-3.5 relative flex items-center justify-between" dir="ltr">
        {/* Settings button as squircle on the LEFT */}
        <div className="flex items-center gap-2 z-10">
          <button
            id="btn-open-settings"
            onClick={onOpenSettings}
            className="w-11 h-11 rounded-2xl bg-white/90 dark:bg-[#172410] border border-[#c7d7b3] dark:border-[#394f26] text-[#283c17] dark:text-[#d8e6c6] hover:text-[#17250e] dark:hover:text-[#f2f6eb] flex items-center justify-center active:scale-95 transition shadow-2xs cursor-pointer"
            title={settingsTitle}
            aria-label={settingsTitle}
          >
            <SettingsIcon className="w-5 h-5" />
          </button>
          <PWAInstallButton />
        </div>

        {/* Center Brand: New Akeel Logo + Typography */}
        <div className="absolute left-1/2 -translate-x-1/2 flex items-center gap-2.5 select-none pointer-events-none">
          <AppLogo size={42} />
          <span className="font-extrabold text-2xl sm:text-[26px] tracking-tight text-[#17250e] dark:text-[#f2f6eb] font-sans">
            Akeel
          </span>
        </div>

        {/* Top-Right Corner: Small Goals List Icon */}
        <div className="flex items-center justify-end z-10">
          {onOpenGoals ? (
            <button
              id="btn-open-goals"
              type="button"
              onClick={onOpenGoals}
              className="w-11 h-11 rounded-2xl bg-white/90 dark:bg-[#172410] border border-[#c7d7b3] dark:border-[#394f26] text-[#283c17] dark:text-[#d8e6c6] hover:text-[#17250e] dark:hover:text-[#f2f6eb] flex items-center justify-center active:scale-95 transition shadow-2xs cursor-pointer"
              title={goalsTitle}
              aria-label={goalsTitle}
            >
              <ChecklistIcon size={21} />
            </button>
          ) : (
            <div className="w-11" aria-hidden="true" />
          )}
        </div>
      </div>
    </header>
  );
};
