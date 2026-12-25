import React from 'react';
import { TWIGS_ICON_DATA_URI } from '../../assets/shualatiDataUris';
import type { PlaceholderIconProps } from './FlameIcon';

/**
 * Renders the pre-embedded, zero-latency Twigs illustration directly from the inlined bundle Data URI.
 */
export const TwigsIcon: React.FC<PlaceholderIconProps> = ({ className = 'w-5 h-5' }) => (
  <img
    src={TWIGS_ICON_DATA_URI}
    alt=""
    aria-hidden="true"
    loading="eager"
    decoding="sync"
    width={360}
    height={298}
    className={`${className} object-contain select-none pointer-events-none shrink-0`}
  />
);
