import React, { useId } from 'react';
import type { PlaceholderIconProps } from './FlameIcon';

/**
 * Handcrafted SVG Crystalline Ice Cube icon representing streak freeze protection.
 */
export const IceCubeIcon: React.FC<PlaceholderIconProps> = ({ className = 'w-5 h-5' }) => {
  const uid = useId().replace(/:/g, '');
  const topGrad = `ice-top-${uid}`;
  const leftGrad = `ice-left-${uid}`;
  const rightGrad = `ice-right-${uid}`;

  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={topGrad} x1="14" y1="10" x2="50" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#e0f2fe" />
          <stop offset="100%" stopColor="#7dd3fc" />
        </linearGradient>
        <linearGradient id={leftGrad} x1="12" y1="20" x2="32" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
        <linearGradient id={rightGrad} x1="32" y1="20" x2="52" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7dd3fc" />
          <stop offset="100%" stopColor="#0369a1" />
        </linearGradient>
      </defs>

      {/* Top crystal facet */}
      <path
        d="M32 8L52 19.5L32 31L12 19.5L32 8Z"
        fill={`url(#${topGrad})`}
      />
      {/* Left crystal facet */}
      <path
        d="M12 19.5L32 31V55L12 43.5V19.5Z"
        fill={`url(#${leftGrad})`}
      />
      {/* Right crystal facet */}
      <path
        d="M52 19.5L32 31V55L52 43.5V19.5Z"
        fill={`url(#${rightGrad})`}
      />

      {/* Crisp frosted edges */}
      <path
        d="M32 8L52 19.5V43.5L32 55L12 43.5V19.5L32 8Z"
        stroke="#bae6fd"
        strokeOpacity="0.7"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M12 19.5L32 31L52 19.5M32 31V55"
        stroke="#e0f2fe"
        strokeOpacity="0.85"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />

      {/* Internal refraction glint */}
      <path
        d="M22 18L32 12.4L39 16.4"
        stroke="#ffffff"
        strokeOpacity="0.85"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M17 29V39.5"
        stroke="#ffffff"
        strokeOpacity="0.55"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
};
