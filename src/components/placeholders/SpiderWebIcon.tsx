import React, { useId } from 'react';
import type { PlaceholderIconProps } from './FlameIcon';

/**
 * Handcrafted SVG SpiderWeb icon with silk radial geometry and dewdrop highlights.
 */
export const SpiderWebIcon: React.FC<PlaceholderIconProps> = ({ className = 'w-5 h-5' }) => {
  const uid = useId().replace(/:/g, '');
  const webGrad = `web-silk-${uid}`;

  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={webGrad} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#e2e8f0" />
          <stop offset="100%" stopColor="#64748b" />
        </radialGradient>
      </defs>

      {/* Radial silk threads */}
      <path
        d="M32 7V57M7 32H57M14.3 14.3L49.7 49.7M49.7 14.3L14.3 49.7"
        stroke={`url(#${webGrad})`}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeOpacity="0.75"
      />

      {/* Inner web ring */}
      <path
        d="M32 23.5C34.8 25.5 36.8 26.2 38 26C37.8 28.4 38.5 30.2 40.5 32C38.5 33.8 37.8 35.6 38 38C36.8 37.8 34.8 38.5 32 40.5C29.2 38.5 27.2 37.8 26 38C26.2 35.6 25.5 33.8 23.5 32C25.5 30.2 26.2 28.4 26 26C27.2 26.2 29.2 25.5 32 23.5Z"
        stroke="#cbd5e1"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />

      {/* Middle web ring */}
      <path
        d="M32 15.5C36.6 18.8 40.2 19.6 43.6 20.4C44.4 23.8 45.2 27.4 48.5 32C45.2 36.6 44.4 40.2 43.6 43.6C40.2 44.4 36.6 45.2 32 48.5C27.4 45.2 23.8 44.4 20.4 43.6C19.6 40.2 18.8 36.6 15.5 32C18.8 27.4 19.6 23.8 20.4 20.4C23.8 19.6 27.4 18.8 32 15.5Z"
        stroke="#cbd5e1"
        strokeWidth="1.8"
        strokeLinejoin="round"
        strokeOpacity="0.88"
      />

      {/* Outer scalloped silk ring */}
      <path
        d="M32 8.5C38.5 13.5 43.5 14.5 48.6 15.4C49.5 20.5 50.5 25.5 55.5 32C50.5 38.5 49.5 43.5 48.6 48.6C43.5 49.5 38.5 50.5 32 55.5C25.5 50.5 20.5 49.5 15.4 48.6C14.5 43.5 13.5 38.5 8.5 32C13.5 25.5 14.5 20.5 15.4 15.4C20.5 14.5 25.5 13.5 32 8.5Z"
        stroke="#94a3b8"
        strokeWidth="1.7"
        strokeLinejoin="round"
        strokeOpacity="0.72"
      />

      {/* Dewdrop glints */}
      <circle cx="43.6" cy="20.4" r="1.9" fill="#f1f5f9" />
      <circle cx="20.4" cy="43.6" r="1.6" fill="#e2e8f0" />
    </svg>
  );
};
