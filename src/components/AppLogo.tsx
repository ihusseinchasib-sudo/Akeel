import { AKEEL_LOGO_DATA_URI } from '../assets/dishDataUris';

interface AppLogoProps {
  size?: number;
  className?: string;
}

export function AppLogo({ size = 40, className = '' }: AppLogoProps) {
  return (
    <div
      id="app-logo-container"
      className={`relative inline-flex items-center justify-center shrink-0 aspect-square select-none ${className}`}
      style={{ width: size, height: size, minWidth: size, minHeight: size, maxWidth: size, maxHeight: size }}
    >
      <img
        src={AKEEL_LOGO_DATA_URI}
        alt="Akeel Logo"
        width={size}
        height={size}
        loading="eager"
        decoding="sync"
        className="w-full h-full object-contain aspect-square shrink-0 select-none pointer-events-none block brightness-[0.14] contrast-200 dark:brightness-100 dark:contrast-100"
        draggable={false}
      />
    </div>
  );
}
