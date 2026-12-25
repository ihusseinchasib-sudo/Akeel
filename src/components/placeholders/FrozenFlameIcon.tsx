import React from 'react';
import { FROZEN_FLAME_ICON_DATA_URI } from '../../assets/shualatiDataUris';
import type { PlaceholderIconProps } from './FlameIcon';

/**
 * Renders the pre-embedded Frozen Campfire Ice Cube emblem directly from the inlined bundle Data URI.
 */
export const FrozenFlameIcon: React.FC<PlaceholderIconProps> = ({ className = 'w-9 h-9' }) => (
  <img
    src={FROZEN_FLAME_ICON_DATA_URI}
    alt=""
    aria-hidden="true"
    loading="eager"
    decoding="sync"
    width={360}
    height={360}
    className={`${className} object-contain select-none pointer-events-none shrink-0`}
  />
);
