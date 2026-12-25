import React, { useId } from 'react';

interface MacroIconProps {
  className?: string;
  size?: number;
}

// 1. Flexed Muscular Arm Icon for Protein (Matches the exact target lime-green bicep silhouette)
export const ProteinBicepIcon: React.FC<MacroIconProps> = ({ className = '', size = 20 }) => {
  const uid = useId().replace(/:/g, '');
  const maskId = `protein-bicep-mask-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <mask id={maskId}>
          <rect width="24" height="24" fill="white" />
          {/* Inner fist knuckle dimple */}
          <circle cx="11.3" cy="6.1" r="0.85" fill="black" />
          {/* Inner forearm-to-bicep fold crease */}
          <path
            d="M9.6 14.3 C10.8 12.6 12.8 12.0 15.0 12.7"
            stroke="black"
            strokeWidth="1.4"
            strokeLinecap="round"
            fill="none"
          />
        </mask>
      </defs>
      <path
        d="M9.7 13.9
           C9.0 11.7 9.6 8.9 11.1 8.1
           C12.3 8.6 13.6 8.0 13.9 6.7
           C14.3 5.1 13.0 3.6 11.1 3.6
           C9.0 3.6 7.5 5.2 6.5 7.4
           C5.2 10.1 4.1 13.2 4.1 15.7
           C4.1 18.6 6.1 20.4 9.5 20.4
           L15.4 20.4
           C18.5 20.4 20.4 18.5 20.4 15.6
           C20.4 13.0 18.4 11.3 15.5 11.3
           C13.3 11.3 11.2 12.3 9.7 13.9 Z"
        fill="currentColor"
        mask={`url(#${maskId})`}
      />
    </svg>
  );
};

// 2. Vertical Golden Wheat Stalk Icon for Carbohydrates (Matches the exact target wheat stalk)
export const CarbsWheatIcon: React.FC<MacroIconProps> = ({ className = '', size = 20 }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {/* Central vertical stalk stem */}
      <line
        x1="12"
        y1="7.2"
        x2="12"
        y2="21.6"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />

      {/* Top center upright apex grain */}
      <path
        d="M12 2.2 C13.5 3.6 13.5 5.6 12 6.8 C10.5 5.6 10.5 3.6 12 2.2 Z"
        fill="currentColor"
      />

      {/* Pair 1 (Upper) */}
      <path
        d="M10.9 10.0 C9.6 10.0 7.6 9.0 6.5 6.8 C8.7 6.8 10.3 8.0 10.9 10.0 Z"
        fill="currentColor"
      />
      <path
        d="M13.1 10.0 C14.4 10.0 16.4 9.0 17.5 6.8 C15.3 6.8 13.7 8.0 13.1 10.0 Z"
        fill="currentColor"
      />

      {/* Pair 2 (Middle) */}
      <path
        d="M10.9 13.8 C9.5 13.8 7.3 12.8 6.1 10.4 C8.5 10.4 10.2 11.7 10.9 13.8 Z"
        fill="currentColor"
      />
      <path
        d="M13.1 13.8 C14.5 13.8 16.7 12.8 17.9 10.4 C15.5 10.4 13.8 11.7 13.1 13.8 Z"
        fill="currentColor"
      />

      {/* Pair 3 (Lower) */}
      <path
        d="M10.9 17.6 C9.5 17.6 7.4 16.6 6.3 14.3 C8.6 14.3 10.2 15.6 10.9 17.6 Z"
        fill="currentColor"
      />
      <path
        d="M13.1 17.6 C14.5 17.6 16.6 16.6 17.7 14.3 C15.4 14.3 13.8 15.6 13.1 17.6 Z"
        fill="currentColor"
      />
    </svg>
  );
};

// 3. Oil / Fat Droplet Icon with Curved Inner Crescent (Matches the exact target orange droplet)
export const FatDropletIcon: React.FC<MacroIconProps> = ({ className = '', size = 20 }) => {
  const uid = useId().replace(/:/g, '');
  const maskId = `fat-droplet-mask-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <mask id={maskId}>
          <rect width="24" height="24" fill="white" />
          {/* Inner curved highlight crescent cut cleanly from lower-left contour */}
          <path
            d="M8.3 13.9 C7.9 16.5 9.3 18.6 11.6 19.1"
            stroke="black"
            strokeWidth="1.35"
            strokeLinecap="round"
            fill="none"
          />
        </mask>
      </defs>
      <path
        d="M12 2.8
           C12 2.8 5.4 10.5 5.4 15.1
           C5.4 18.8 8.3 21.6 12 21.6
           C15.7 21.6 18.6 18.8 18.6 15.1
           C18.6 10.5 12 2.8 12 2.8 Z"
        fill="currentColor"
        mask={`url(#${maskId})`}
      />
    </svg>
  );
};
