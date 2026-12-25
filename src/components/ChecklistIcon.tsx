import React from 'react';

interface ChecklistIconProps {
  className?: string;
  size?: number;
}

/**
 * Crisp, minimal Goals & Checklist icon engineered specifically for small
 * header sizes (18px–24px) with generous spacing and zero overlapping micro-strokes.
 */
export const ChecklistIcon: React.FC<ChecklistIconProps> = ({
  className = '',
  size = 20,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Clean rounded sheet outline */}
      <rect x="4" y="3.5" width="16" height="17" rx="4" strokeWidth="1.9" />

      {/* Row 1: Bold signature lime checkmark + goal bar */}
      <path
        d="M7.2 9.7 L8.9 11.3 L11.5 8.1"
        stroke="#84cc16"
        className="dark:stroke-[#a3e635]"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line x1="13.5" y1="9.7" x2="16.8" y2="9.7" stroke="currentColor" strokeWidth="1.9" />

      {/* Row 2: Crisp open target ring + goal bar */}
      <circle cx="9.2" cy="15.2" r="1.5" stroke="currentColor" strokeWidth="1.75" />
      <line x1="13.5" y1="15.2" x2="16.8" y2="15.2" stroke="currentColor" strokeWidth="1.9" />
    </svg>
  );
};
