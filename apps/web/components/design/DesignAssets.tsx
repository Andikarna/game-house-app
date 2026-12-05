'use client';

import React from 'react';
import { GH_DESIGN_ASSETS } from '../../lib/design-tokens';

export type GameObjectKind = keyof typeof GH_DESIGN_ASSETS.objects;

interface GameObjectPropProps {
  kind: GameObjectKind;
  alt: string;
  size?: number;
  className?: string;
}

/**
 * Isolated 3D casual game prop artwork (transparent WebP).
 * Separated from interactive controls so UI stays crisp and composable.
 */
export const GameObjectProp: React.FC<GameObjectPropProps> = ({
  kind,
  alt,
  size = 56,
  className = '',
}) => {
  return (
    <img
      src={GH_DESIGN_ASSETS.objects[kind]}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      className={`object-contain select-none pointer-events-none shrink-0 drop-shadow-[0_8px_14px_rgba(38,50,74,0.16)] ${className}`}
      style={{ width: size, height: size }}
    />
  );
};

interface NusantaraSkyBackdropProps {
  className?: string;
}

/**
 * Cheerful Nusantara Fantasy floating-island lobby backdrop blended smoothly into #EAF3FF.
 */
export const NusantaraSkyBackdrop: React.FC<NusantaraSkyBackdropProps> = ({
  className = '',
}) => {
  return (
    <div
      className={`pointer-events-none select-none overflow-hidden ${className}`}
      aria-hidden="true"
    >
      {/* Subtle sky-blue fantasy clouds at top */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#DCEBFF] via-[#EAF3FF] to-[#EAF3FF]" />

      {/* Nusantara floating island landscape anchored right/bottom on desktop */}
      <img
        src={GH_DESIGN_ASSETS.backgrounds.lobbyLandscape}
        alt=""
        className="absolute inset-0 w-full h-full object-cover object-right-bottom opacity-35 sm:opacity-55 lg:opacity-80"
      />

      {/* Soft readable left/top scrim so #26324A text stays razor sharp */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#EAF3FF] via-[#EAF3FF]/88 to-[#EAF3FF]/15 lg:to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#EAF3FF] to-transparent" />
    </div>
  );
};
