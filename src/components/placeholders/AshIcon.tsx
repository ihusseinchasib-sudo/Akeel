import React from 'react';
import { ASH_ICON_DATA_URI } from '../../assets/shualatiDataUris';
import type { PlaceholderIconProps } from './FlameIcon';

/**
 * Renders the pre-embedded, zero-latency Ash & Embers illustration directly from the inlined bundle Data URI.
 */
export const AshIcon: React.FC<PlaceholderIconProps> = ({ className = 'w-5 h-5' }) => (
  <img
    src={ASH_ICON_DATA_URI}
    alt=""
    aria-hidden="true"
    loading="eager"
    decoding="sync"
    width={360}
    height={360}
    className={`${className} object-contain select-none pointer-events-none shrink-0`}
  />
);
