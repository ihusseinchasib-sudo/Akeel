import type { SVGProps } from 'react';

export function BreakfastIcon({ className = 'w-5 h-5', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      {/* Sun dome over horizon */}
      <path d="M16 18a4 4 0 0 0-8 0" />
      {/* Vertical top ray geometrically aligned with radial rays */}
      <path d="M12 8v2" />
      {/* Radial sun rays matching Lucide's exact geometry */}
      <path d="m4.93 10.93 1.41 1.41" />
      <path d="m19.07 10.93-1.41 1.41" />
      <path d="M2 18h2" />
      <path d="M20 18h2" />
      {/* Horizon line */}
      <path d="M2 22h20" />
    </svg>
  );
}
