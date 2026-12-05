import React from 'react';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  tone?: 'dark' | 'playful';
}

export const GameHouseLogo: React.FC<LogoProps> = ({
  className = '',
  size = 'md',
  showText = true,
  tone = 'dark',
}) => {
  const sizeMap = {
    sm: { icon: 30, text: 'text-base sm:text-lg', sub: 'text-[8px] sm:text-[9px]' },
    md: { icon: 42, text: 'text-xl sm:text-2xl', sub: 'text-[9px] sm:text-[10px]' },
    lg: { icon: 54, text: 'text-2xl sm:text-3xl', sub: 'text-xs' },
    xl: { icon: 72, text: 'text-4xl sm:text-5xl', sub: 'text-sm' },
  };

  const { icon: iconSize, text: textSize, sub: subSize } = sizeMap[size];
  const isPlayful = tone === 'playful';

  return (
    <div className={`flex items-center gap-2 sm:gap-3 select-none min-w-0 shrink-0 ${className}`}>
      {/* Playful 3D House + Game Controller Emblem */}
      <div
        className={`relative flex items-center justify-center rounded-2xl p-[2.5px] transition-transform duration-300 hover:scale-105 ${
          isPlayful
            ? 'bg-gradient-to-br from-[#287BFA] via-[#A855F7] to-[#FF8A26] shadow-[0_4px_0_0_#1D5CC2,0_8px_18px_-4px_rgba(40,123,250,0.35)]'
            : 'bg-gradient-to-br from-indigo-500 via-purple-600 to-pink-500 shadow-lg shadow-indigo-500/30'
        }`}
        style={{ width: iconSize, height: iconSize }}
      >
        <div
          className={`w-full h-full rounded-[13px] flex items-center justify-center p-1.5 overflow-hidden relative ${
            isPlayful ? 'bg-white' : 'bg-surface'
          }`}
        >
          <svg
            viewBox="0 0 100 100"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-full"
          >
            {/* House Roof Geometric Peak */}
            <path
              d="M50 10 L89 41 L80 48 L50 23 L20 48 L11 41 Z"
              fill="url(#roof-gradient)"
            />
            {/* House Body / Controller Chassis */}
            <path
              d="M22 46 C22 42 26 38 30 38 L70 38 C74 38 78 42 78 46 L82 72 C83 80 75 86 68 82 L58 76 L42 76 L32 82 C25 86 17 80 18 72 Z"
              fill="url(#chassis-gradient)"
            />
            {/* D-Pad on Left */}
            <rect x="30" y="52" width="6" height="14" rx="2" fill="#FFFFFF" fillOpacity="0.95" />
            <rect x="26" y="56" width="14" height="6" rx="2" fill="#FFFFFF" fillOpacity="0.95" />

            {/* Action Buttons on Right */}
            <circle cx="64" cy="54" r="3.4" fill="#FF8A26" />
            <circle cx="72" cy="62" r="3.4" fill="#20B981" />
            <circle cx="64" cy="70" r="3.4" fill="#FF6B9A" />
            <circle cx="56" cy="62" r="3.4" fill="#FACC15" />

            <defs>
              <linearGradient id="roof-gradient" x1="11" y1="10" x2="89" y2="48" gradientUnits="userSpaceOnUse">
                <stop stopColor="#FF8A26" />
                <stop offset="1" stopColor="#FF6B9A" />
              </linearGradient>
              <linearGradient id="chassis-gradient" x1="20" y1="38" x2="80" y2="84" gradientUnits="userSpaceOnUse">
                <stop stopColor="#287BFA" />
                <stop offset="1" stopColor="#A855F7" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      </div>

      {showText && (
        <div className="flex flex-col leading-tight">
          <div className="flex items-center font-display">
            <span className={`font-bold tracking-tight ${isPlayful ? 'text-[#26324A]' : 'text-white'} ${textSize}`}>
              GAME
            </span>
            <span
              className={`font-bold tracking-tight ${
                isPlayful
                  ? 'text-[#287BFA]'
                  : 'text-transparent bg-clip-text bg-gradient-to-r from-orange-400 via-pink-500 to-purple-400'
              } ${textSize}`}
            >
              HOUSE
            </span>
          </div>
          <span
            className={`font-extrabold tracking-wider uppercase whitespace-nowrap hidden xs:block ${
              isPlayful ? 'text-[#FF8A26]' : 'text-indigo-300/70'
            } ${subSize}`}
          >
            Nusantara Party
          </span>
        </div>
      )}
    </div>
  );
};
