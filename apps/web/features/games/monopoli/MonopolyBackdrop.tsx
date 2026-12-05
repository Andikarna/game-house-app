'use client';

import React from 'react';

export const MonopolyBackdrop: React.FC = () => {
  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none select-none z-0" aria-hidden="true">
      {/* Custom Nusantara Scenic Background (HD) */}
      <img
        src="/assets/monopoli/monopoli-bg-hd.jpg"
        alt=""
        className="w-full h-full object-cover object-center"
      />

      {/* Subtle top & bottom gradient scrim so HUD & utility text stay crisp and legible */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(11, 21, 46, 0.52) 0%, rgba(11, 21, 46, 0.14) 38%, rgba(11, 21, 46, 0.16) 72%, rgba(11, 21, 46, 0.62) 100%)',
        }}
      />
    </div>
  );
};
