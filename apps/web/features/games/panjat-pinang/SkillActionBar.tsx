import React from 'react';
import { ClimberPlayerState, SkillType, SKILL_DEFINITIONS } from '@gamehouse/shared';

interface SkillBarProps {
  climber?: ClimberPlayerState;
  onActivateSkill: (skill: SkillType) => void;
}

const SKILL_ICON_ASSETS: Record<SkillType, string> = {
  iron_grip: '/assets/effects/skill_iron_grip.png',
  super_climb: '/assets/effects/skill_super_climb.png',
  recovery: '/assets/effects/skill_recovery.png',
  banana_trap: '/assets/effects/skill_banana_trap.png',
  wind_boost: '/assets/effects/skill_wind_boost.png',
  legendary_climber: '/assets/effects/skill_legendary.png',
};

export const SkillActionBar: React.FC<SkillBarProps> = ({ climber, onActivateSkill }) => {
  if (!climber) return null;

  const isLemActive = climber.activeEffects.some(e => e.type === 'iron_grip');

  const skillsOrder: { type: SkillType; hotkey: string }[] = [
    { type: 'iron_grip', hotkey: 'Q' },
    { type: 'super_climb', hotkey: 'E' },
    { type: 'recovery', hotkey: 'SPACE' },
    { type: 'banana_trap', hotkey: '1' },
    { type: 'wind_boost', hotkey: '2' },
    { type: 'legendary_climber', hotkey: 'R' },
  ];

  return (
    <div className="flex items-center gap-2 sm:gap-2.5 bg-white/95 backdrop-blur-md px-3 sm:px-4 py-2.5 rounded-3xl border-2 border-[#D5E3FA] shadow-[0_6px_0_0_#C7D8F4] select-none max-w-full overflow-x-auto">
      {skillsOrder.map(({ type, hotkey }) => {
        const def = SKILL_DEFINITIONS[type];
        const cdRemaining = climber.skillCooldowns[type] || 0;
        const isOnCd = cdRemaining > 0;
        const isActive = climber.activeEffects.some(e => e.type === type);
        const isUltimate = def.isUltimate;
        const canUseUltimate = isUltimate ? climber.energy >= 100 : true;
        const isDisabled = isOnCd || !canUseUltimate || (climber.isStunned && type !== 'recovery');
        const isRechargingByLem = isOnCd && (type === 'iron_grip' || isLemActive);

        return (
          <button
            key={type}
            type="button"
            disabled={isDisabled}
            onClick={() => onActivateSkill(type)}
            title={`${def.name}: ${def.description}${
              isOnCd && type !== 'iron_grip' && !isLemActive ? ' (Gunakan Lem Aibon untuk recharge!)' : ''
            }`}
            className={`relative flex flex-col items-center justify-center w-14 h-16 sm:w-16 sm:h-[68px] px-1 py-1 rounded-2xl border-2 transition-all duration-150 active:translate-y-0.5 cursor-pointer ${
              isActive
                ? 'bg-[#EAF3FF] border-[#287BFA] shadow-[0_3px_0_0_#287BFA] animate-pulse'
                : isUltimate && canUseUltimate
                ? 'bg-[#F5EDFF] border-[#A855F7] shadow-[0_3px_0_0_#A855F7]'
                : isDisabled
                ? 'bg-[#F3F7FE] border-[#E1ECFC] opacity-65 cursor-not-allowed'
                : 'bg-white hover:bg-[#EAF3FF] border-[#D5E3FA] hover:border-[#287BFA] shadow-[0_3px_0_0_#D5E3FA]'
            }`}
          >
            {/* Extracted VFX Sprite Icon */}
            <img
              src={SKILL_ICON_ASSETS[type]}
              alt={def.name}
              className="w-7 h-7 sm:w-8 sm:h-8 object-contain drop-shadow-sm mb-0.5 pointer-events-none"
            />

            {/* Short Skill Name */}
            <span className="text-[8px] sm:text-[9px] font-black text-[#26324A] leading-none truncate max-w-[54px] mb-0.5">
              {def.name.split(' ')[0]}
            </span>

            {/* Hotkey Tag */}
            <span className="text-[8px] font-black text-[#1D64D8] bg-[#EAF3FF] px-1.5 rounded-full border border-[#B6CEF5] leading-tight">
              {hotkey}
            </span>

            {/* Cooldown Overlay: Recharging vs Paused (Needs Lem) */}
            {isOnCd && (
              <div
                className={`absolute inset-0 rounded-2xl flex flex-col items-center justify-center backdrop-blur-[1px] ${
                  isRechargingByLem ? 'bg-[#1D64D8]/80' : 'bg-[#26324A]/80'
                }`}
              >
                <span className="text-[11px] font-black text-[#FEF08A] leading-none">
                  {isRechargingByLem ? `⚡${Math.ceil(cdRemaining)}s` : `🔒${Math.ceil(cdRemaining)}s`}
                </span>
                {!isRechargingByLem && (
                  <span className="text-[7px] font-extrabold text-white/90 mt-0.5">
                    Pakai Lem
                  </span>
                )}
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
};
