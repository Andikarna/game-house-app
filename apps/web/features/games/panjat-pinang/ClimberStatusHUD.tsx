import React from 'react';
import { ClimberPlayerState, getCharacterTrait } from '@gamehouse/shared';
import { Shield, Zap, Sparkles, AlertOctagon } from 'lucide-react';

interface ClimberHUDProps {
  climber?: ClimberPlayerState;
  compact?: boolean;
}

export const ClimberStatusHUD: React.FC<ClimberHUDProps> = ({ climber, compact = false }) => {
  if (!climber) return null;

  const stamina = Math.round(climber.stamina);
  const balance = Math.round(climber.balance);
  const energy = Math.round(climber.energy);
  const height = Math.round(climber.height * 10) / 10;

  // Balance meter calculation (-100 to +100 mapped to 0% to 100%)
  const balancePercent = Math.max(0, Math.min(100, ((balance + 100) / 200) * 100));
  const isDangerZone = Math.abs(balance) >= 70;
  const trait = getCharacterTrait(climber.traitId);

  // Ultra-compact mobile strip (height: ~30px, never occludes the climbing pole)
  if (compact) {
    return (
      <div className="w-full flex items-center justify-between gap-1.5 sm:gap-2 bg-white/95 backdrop-blur-md px-2.5 py-1.5 rounded-2xl border-2 border-[#D5E3FA] shadow-[0_3px_0_0_#C7D8F4] select-none text-[#26324A] pointer-events-auto">
        {/* Height Badge */}
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-[9px] uppercase font-extrabold text-[#566582]">H:</span>
          <span className="text-xs font-black text-[#D46000]">{height}%</span>
        </div>

        {/* Stamina Mini Bar */}
        <div className="flex-1 min-w-[65px] max-w-[130px] flex items-center gap-1">
          <Zap className="w-3 h-3 text-[#FF8A26] fill-[#FF8A26] shrink-0" />
          <div className="w-full h-2.5 bg-[#EAF3FF] rounded-full overflow-hidden border border-[#C7D8F4] p-0.5">
            <div
              className={`h-full rounded-full transition-all duration-100 ${
                stamina > 50
                  ? 'bg-gradient-to-r from-[#20B981] to-[#34D399]'
                  : stamina > 25
                  ? 'bg-gradient-to-r from-[#FF8A26] to-[#FBBF24]'
                  : 'bg-gradient-to-r from-[#EF4444] to-[#FF6B9A] animate-pulse'
              }`}
              style={{ width: `${stamina}%` }}
            />
          </div>
          <span className="text-[9px] font-black text-[#26324A] w-5 text-right">{stamina}</span>
        </div>

        {/* Balance Mini Bar */}
        <div className="flex-1 min-w-[65px] max-w-[120px] flex items-center gap-1">
          <Shield className="w-3 h-3 text-[#287BFA] shrink-0" />
          <div className="relative w-full h-2.5 bg-[#EAF3FF] rounded-full overflow-hidden border border-[#C7D8F4]">
            <div className="absolute inset-y-0 left-1/2 w-0.5 bg-[#9BB0D1]" />
            <div
              className={`absolute top-0 bottom-0 w-2 -ml-1 rounded-full ${
                isDangerZone ? 'bg-[#EF4444] animate-pulse' : 'bg-[#287BFA]'
              }`}
              style={{ left: `${balancePercent}%` }}
            />
          </div>
        </div>

        {/* Stun / Slipping Alert */}
        {climber.isStunned ? (
          <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-[#EF4444] text-white text-[9px] font-black animate-bounce shrink-0">
            <AlertOctagon className="w-2.5 h-2.5" />
            <span>MASH!</span>
          </div>
        ) : isDangerZone ? (
          <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-[#FFF3E6] border border-[#FF8A26] text-[#D46000] text-[9px] font-black animate-pulse shrink-0">
            <span>SLIP!</span>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5 sm:gap-2.5 w-full max-w-full sm:max-w-md bg-white/95 backdrop-blur-md p-2.5 sm:p-4 rounded-3xl border-2 border-[#D5E3FA] shadow-[0_6px_0_0_#C7D8F4] text-[#26324A] select-none">
      {/* Top Header: Height, Character Trait & Stun Alert */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="text-[10px] sm:text-xs uppercase font-extrabold tracking-wider text-[#566582]">
            Tinggi
          </span>
          <span className="text-base sm:text-xl font-black text-[#FF8A26]">
            {height}%
          </span>
          {(climber.trapShieldCount || 0) > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-[#E7F9F2] border border-[#20B981] text-[#0E8F63] text-[9px] font-black animate-pulse">
              🛡️ ANTI-PISANG
            </span>
          )}
        </div>

        {climber.isStunned ? (
          <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFEAF1] border border-[#FF6B9A] text-[#D63B6F] text-[10px] sm:text-xs font-black animate-pulse">
            <AlertOctagon className="w-3 h-3" />
            <span>MASH RECOVER!</span>
          </div>
        ) : (
          <div
            title={trait.description}
            className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EAF3FF] border border-[#B6CEF5] text-[10px] font-extrabold text-[#1D64D8] cursor-help"
          >
            <span>{trait.badge}</span>
            <span className="truncate max-w-[115px]">{trait.name}</span>
          </div>
        )}
      </div>

      {/* 1. Stamina Bar */}
      <div className="space-y-0.5 sm:space-y-1">
        <div className="flex items-center justify-between text-[10px] sm:text-xs font-extrabold">
          <span className="flex items-center gap-1 text-[#26324A]">
            <Zap className="w-3 h-3 text-[#FF8A26] fill-[#FF8A26]" />
            Stamina
          </span>
          <span className={stamina < 30 ? 'text-[#D63B6F] font-black animate-pulse' : 'text-[#566582]'}>
            {stamina}/100
          </span>
        </div>
        <div className="w-full h-2.5 sm:h-3 bg-[#EAF3FF] rounded-full overflow-hidden p-0.5 border border-[#C7D8F4]">
          <div
            className={`h-full rounded-full transition-all duration-100 ${
              stamina > 50
                ? 'bg-gradient-to-r from-[#20B981] to-[#34D399]'
                : stamina > 25
                ? 'bg-gradient-to-r from-[#FF8A26] to-[#FBBF24]'
                : 'bg-gradient-to-r from-[#EF4444] to-[#FF6B9A] animate-pulse'
            }`}
            style={{ width: `${stamina}%` }}
          />
        </div>
      </div>

      {/* 2. Balance Meter */}
      <div className="space-y-0.5 sm:space-y-1">
        <div className="flex items-center justify-between text-[10px] sm:text-xs font-extrabold">
          <span className="flex items-center gap-1 text-[#26324A]">
            <Shield className="w-3 h-3 text-[#287BFA]" />
            Keseimbangan
          </span>
          <span className={isDangerZone ? 'text-[#D63B6F] font-black animate-pulse' : 'text-[#566582]'}>
            {isDangerZone ? 'OLENG!' : balance === 0 ? 'STABIL' : balance > 0 ? `+${balance} R` : `${balance} L`}
          </span>
        </div>

        {/* Balance Track */}
        <div className="relative w-full h-2.5 sm:h-3.5 bg-[#EAF3FF] rounded-full overflow-hidden border border-[#C7D8F4]">
          {/* Safe Center Zone */}
          <div className="absolute inset-y-0 left-[25%] right-[25%] bg-[#E7F9F2] border-x border-[#A7EBCE]" />
          
          {/* Danger Zones */}
          <div className="absolute inset-y-0 left-0 w-[15%] bg-[#FFEAF1]" />
          <div className="absolute inset-y-0 right-0 w-[15%] bg-[#FFEAF1]" />

          {/* Center Line Marker */}
          <div className="absolute inset-y-0 left-1/2 w-0.5 bg-[#9BB0D1]" />

          {/* Needle Indicator */}
          <div
            className={`absolute top-0 bottom-0 w-2.5 -ml-1.25 rounded-full transition-all duration-75 shadow-sm ${
              isDangerZone ? 'bg-[#EF4444] scale-125' : 'bg-[#287BFA]'
            }`}
            style={{ left: `${balancePercent}%` }}
          />
        </div>
      </div>

      {/* 3. Ultimate Energy Gauge */}
      <div className="space-y-0.5 sm:space-y-1">
        <div className="flex items-center justify-between text-[10px] sm:text-xs font-extrabold">
          <span className="flex items-center gap-1 text-[#8B35E0]">
            <Sparkles className="w-3 h-3 text-[#A855F7]" />
            Ultimate
          </span>
          <span className={energy >= 100 ? 'text-[#8B35E0] font-black animate-pulse' : 'text-[#566582]'}>
            {energy >= 100 ? 'SIAP!' : `${energy}%`}
          </span>
        </div>
        <div className="w-full h-2 sm:h-2.5 bg-[#F5EDFF] rounded-full overflow-hidden p-0.5 border border-[#DFC4FE]">
          <div
            className={`h-full rounded-full transition-all duration-150 ${
              energy >= 100
                ? 'bg-gradient-to-r from-[#A855F7] via-[#FF6B9A] to-[#FF8A26]'
                : 'bg-gradient-to-r from-[#287BFA] to-[#A855F7]'
            }`}
            style={{ width: `${energy}%` }}
          />
        </div>
      </div>
    </div>
  );
};
