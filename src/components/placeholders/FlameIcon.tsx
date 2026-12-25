import React from 'react';
import { FLAME_ICON_DATA_URI } from '../../assets/shualatiDataUris';

export interface PlaceholderIconProps {
  className?: string;
  variant?: 'colored' | 'monochrome';
}

/**
 * Renders the pre-embedded campfire Flame illustration for Shualati, or a clean cutout monochrome SVG for the bottom bar.
 */
export const FlameIcon: React.FC<PlaceholderIconProps> = ({
  className = 'w-5 h-5',
  variant = 'colored',
}) => {
  if (variant === 'monochrome') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        {/* Clean outer sweeping campfire flame silhouette (inner detail omitted for crisp small-size clarity) */}
        <path
          d="M8.7 15.1C6.7 13.7 5.8 11.4 6.5 9.2C6.9 10.3 7.6 10.8 8.2 10.9C7.4 9.2 7.5 7.2 8.2 5.7C8.9 7.1 9.8 7.8 10.6 7.9C10.5 5.3 11.6 3.0 13.3 1.7C12.7 4.2 13.7 6.7 15.3 8.4C15.9 7.8 16.4 6.9 16.7 5.9C18.3 8.1 18.5 11.8 15.5 14.2"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Front crossed log (bottom-left to mid-right) */}
        <path
          d="M5.45 18.87L16.7 13.6C17.4 13.3 18.2 13.6 18.5 14.3C18.8 15.0 18.5 15.8 17.8 16.1L6.56 21.33"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle
          cx="6.0"
          cy="20.1"
          r="1.35"
          stroke="currentColor"
          strokeWidth={1.65}
        />

        {/* Back crossed log (left stub + right stub behind the front log) */}
        <path
          d="M10.7 16.3L6.5 14.1C5.8 13.8 5.0 14.1 4.7 14.8C4.4 15.5 4.7 16.3 5.4 16.6L7.8 17.7"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M14.6 17.55L18.35 19.08M11.8 18.95L17.25 21.52"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle
          cx="17.8"
          cy="20.3"
          r="1.35"
          stroke="currentColor"
          strokeWidth={1.65}
        />
      </svg>
    );
  }

  return (
    <img
      src={FLAME_ICON_DATA_URI}
      alt=""
      aria-hidden="true"
      loading="eager"
      decoding="sync"
      width={360}
      height={360}
      className={`${className} object-contain select-none pointer-events-none shrink-0`}
    />
  );
};
