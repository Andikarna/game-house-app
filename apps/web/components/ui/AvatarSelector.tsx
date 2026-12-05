'use client';

import React, { useState, useEffect } from 'react';
import { AvatarId, AVATAR_OPTIONS, PRIMARY_AVATARS, normalizeAvatarId, AvatarOption } from '@gamehouse/shared';
import { Check, Lock } from 'lucide-react';

interface AvatarSelectorProps {
  selected: AvatarId;
  onSelect: (avatar: AvatarId) => void;
  showDetails?: boolean;
  disabledAvatars?: AvatarId[];
  takenByMap?: Partial<Record<AvatarId, string>>;
  tone?: 'dark' | 'playful';
}

export const ClimberAvatarIcon: React.FC<{ 
  avatar?: AvatarId | string; 
  size?: number; 
  className?: string;
  showBadge?: boolean;
  shape?: 'rounded' | 'circle';
}> = ({ 
  avatar, 
  size = 48, 
  className = '',
  showBadge = false,
  shape = 'rounded',
}) => {
  const normId = normalizeAvatarId(avatar);
  const meta: AvatarOption = AVATAR_OPTIONS.find(a => a.id === normId) || AVATAR_OPTIONS[0];
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [normId]);

  const avatarSrc = `/assets/characters/${normId}/avatar.png`;
  const radiusClass = shape === 'circle' ? 'rounded-full' : 'rounded-2xl';

  return (
    <div 
      className={`relative inline-flex items-center justify-center shrink-0 select-none group ${className}`}
      style={{ width: size, height: size }}
    >
      <div
        className={`w-full h-full ${radiusClass} overflow-hidden relative flex items-center justify-center shadow-md`}
        style={{
          backgroundColor: `${meta.color}22`,
          border: `2px solid ${meta.color}CC`,
          boxShadow: `0 4px 14px ${meta.color}33`,
        }}
      >
        {!imgError ? (
          <img
            src={avatarSrc}
            alt={meta.name}
            className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-110"
            onError={() => setImgError(true)}
          />
        ) : (
          <svg
            viewBox="0 0 100 100"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-full"
          >
            <rect width="100" height="100" fill={`${meta.color}44`} />
            <text 
              x="50" 
              y="55" 
              fontSize="42" 
              textAnchor="middle" 
              dominantBaseline="middle"
            >
              {meta.badge}
            </text>
          </svg>
        )}
        {/* Subtle inner specular rim */}
        <div className={`absolute inset-0 ${radiusClass} ring-1 ring-inset ring-white/20 pointer-events-none`} />
      </div>

      {showBadge && (
        <span 
          className="absolute -bottom-1 -right-1 text-[11px] leading-none bg-slate-900/95 rounded-full w-5 h-5 flex items-center justify-center border border-slate-600 shadow-lg z-10"
        >
          {meta.badge}
        </span>
      )}
    </div>
  );
};

export const AvatarSelector: React.FC<AvatarSelectorProps> = ({ 
  selected, 
  onSelect,
  showDetails = true,
  disabledAvatars = [],
  takenByMap = {},
  tone = 'dark',
}) => {
  const isPlayful = tone === 'playful';
  const normSelected = normalizeAvatarId(selected);
  const selectedMeta = AVATAR_OPTIONS.find(a => a.id === normSelected) || AVATAR_OPTIONS[0];
  const disabledSet = new Set(disabledAvatars.map((id) => normalizeAvatarId(id)));

  const primaryOptions = PRIMARY_AVATARS.map(id => 
    AVATAR_OPTIONS.find(opt => opt.id === id) || AVATAR_OPTIONS[0]
  );

  return (
    <div className="flex flex-col gap-3 min-w-0 w-full">
      {/* Crisp 4x3 / 6x2 Character Grid (12 Eye-Candy Characters) */}
      <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5 sm:gap-2 max-h-56 sm:max-h-none overflow-y-auto overflow-x-hidden pr-0.5 pt-1">
        {primaryOptions.map((item) => {
          const isSelected = normSelected === item.id;
          const isTaken = !isSelected && disabledSet.has(item.id);
          const takenBy = takenByMap[item.id];
          return (
            <button
              key={item.id}
              type="button"
              disabled={isTaken}
              title={isTaken ? `Sudah dipakai oleh ${takenBy || 'pemain lain'}` : item.name}
              onClick={() => !isTaken && onSelect(item.id)}
              className={`group relative min-w-0 overflow-hidden flex flex-col items-center p-1.5 sm:p-2 rounded-2xl border-2 transition-all duration-150 ${
                isPlayful
                  ? isSelected
                    ? 'bg-[#EAF3FF] border-[#287BFA] shadow-[0_3px_0_0_#287BFA] cursor-pointer'
                    : isTaken
                    ? 'bg-[#F3F7FE] border-[#E1ECFC] opacity-45 grayscale cursor-not-allowed'
                    : 'bg-white border-[#D5E3FA] hover:border-[#287BFA] hover:bg-[#F7FAFF] shadow-[0_2px_0_0_#D5E3FA] cursor-pointer'
                  : isSelected
                  ? 'bg-indigo-600/30 border-indigo-400 shadow-glow-primary ring-2 ring-indigo-400/40 cursor-pointer'
                  : isTaken
                  ? 'bg-slate-900/50 border-slate-800/80 opacity-45 grayscale cursor-not-allowed'
                  : 'bg-surface-elevated/80 border-slate-700/70 hover:border-slate-500 hover:bg-surface-elevated cursor-pointer'
              }`}
            >
              <ClimberAvatarIcon avatar={item.id} size={40} className="sm:!w-[46px] sm:!h-[46px]" />

              <span className={`mt-1 text-[11px] sm:text-xs font-black truncate w-full text-center ${
                isPlayful
                  ? isSelected ? 'text-[#1D64D8]' : 'text-[#26324A]'
                  : isSelected ? 'text-white' : 'text-slate-200 group-hover:text-white'
              }`}>
                {item.name}
              </span>

              <span className={`text-[9px] sm:text-[10px] font-semibold truncate w-full text-center leading-tight ${
                isPlayful ? 'text-[#566582]' : 'text-slate-400'
              }`}>
                {isTaken ? (takenBy ? `${takenBy}` : 'Dipakai') : item.badge}
              </span>

              {isSelected && (
                <div className={`absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full text-white flex items-center justify-center shadow-lg border-2 z-10 ${
                  isPlayful ? 'bg-[#287BFA] border-white' : 'bg-indigo-500 border-slate-900'
                }`}>
                  <Check className="w-3 h-3 stroke-[3]" />
                </div>
              )}

              {isTaken && (
                <div className={`absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-lg border-2 z-10 ${
                  isPlayful ? 'border-white' : 'border-slate-900'
                }`}>
                  <Lock className="w-2.5 h-2.5" />
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Character Preview Banner */}
      {showDetails && (
        <div 
          className={`flex items-center gap-3.5 px-3.5 py-2.5 rounded-2xl border-2 transition-all duration-300 ${
            isPlayful ? 'bg-[#F4F8FF]' : 'bg-slate-900/75 backdrop-blur-sm shadow-inner'
          }`}
          style={{ borderColor: `${selectedMeta.color}66` }}
        >
          <ClimberAvatarIcon avatar={selectedMeta.id} size={52} showBadge />

          <div className="flex-1 min-w-0">
            <div className="flex items-center flex-wrap gap-1.5">
              <span className={`text-sm font-black ${isPlayful ? 'text-[#26324A]' : 'text-white'}`}>
                {selectedMeta.name}
              </span>
              <span 
                className="text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider"
                style={{ 
                  backgroundColor: isPlayful ? `${selectedMeta.color}18` : `${selectedMeta.color}25`,
                  color: selectedMeta.color,
                  border: `1px solid ${selectedMeta.color}55`
                }}
              >
                {selectedMeta.subtitle}
              </span>
            </div>
            <p className={`text-[11px] mt-0.5 line-clamp-1 ${isPlayful ? 'text-[#566582]' : 'text-slate-300'}`}>
              {selectedMeta.tagline}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
