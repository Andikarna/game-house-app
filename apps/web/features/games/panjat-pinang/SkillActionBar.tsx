import React from 'react';
import { ClimberPlayerState, SkillType, SKILL_DEFINITIONS } from '@gamehouse/shared';
import { Shield, Zap, RefreshCw, AlertTriangle, Wind, Crown } from 'lucide-react';

interface SkillBarProps {
  climber?: ClimberPlayerState;
  onActivateSkill: (skill: SkillType) => void;
}

export const SkillActionBar: React.FC<SkillBarProps> = ({ climber, onActivateSkill }) => {
  if (!climber) return null;

  const skillsOrder: { type: SkillType; hotkey: string }[] = [
    { type: 'iron_grip', hotkey: 'Q' },
    { type: 'super_climb', hotkey: 'E' },
    { type: 'recovery', hotkey: 'SPACE' },
    { type: 'banana_trap', hotkey: '1' },
    { type: 'wind_boost', hotkey: '2' },
    { type: 'legendary_climber', hotkey: 'R' },
  ];

  const iconMap: Record<SkillType, React.ReactNode> = {
    iron_grip: <Shield className="w-5 h-5 text-cyan-400" />,
    super_climb: <Zap className="w-5 h-5 text-amber-400" />,
    recovery: <RefreshCw className="w-5 h-5 text-emerald-400" />,
    banana_trap: <AlertTriangle className="w-5 h-5 text-yellow-400" />,
    wind_boost: <Wind className="w-5 h-5 text-sky-400" />,
    legendary_climber: <Crown className="w-5 h-5 text-pink-400" />,
  };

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

        return (
          <button
            key={type}
            type="button"
            disabled={isDisabled}
            onClick={() => onActivateSkill(type)}
            title={`${def.name}: ${def.description}`}
            className={`relative flex flex-col items-center justify-center w-13 h-15 sm:w-15 sm:h-16 px-1.5 py-1 rounded-2xl border-2 transition-all duration-150 active:translate-y-0.5 cursor-pointer ${
              isActive
                ? 'bg-[#EAF3FF] border-[#287BFA] shadow-[0_3px_0_0_#287BFA] animate-pulse'
                : isUltimate && canUseUltimate
                ? 'bg-[#F5EDFF] border-[#A855F7] shadow-[0_3px_0_0_#A855F7]'
                : isDisabled
                ? 'bg-[#F3F7FE] border-[#E1ECFC] opacity-55 cursor-not-allowed'
                : 'bg-white hover:bg-[#EAF3FF] border-[#D5E3FA] hover:border-[#287BFA] shadow-[0_3px_0_0_#D5E3FA]'
            }`}
          >
            {/* Skill Icon */}
            <div className="mb-0.5">{iconMap[type]}</div>

            {/* Short Skill Name */}
            <span className="text-[8px] sm:text-[9px] font-black text-[#26324A] leading-none truncate max-w-[52px] mb-0.5">
              {def.name.split(' ')[0]}
            </span>

            {/* Hotkey Tag */}
            <span className="text-[8px] font-black text-[#1D64D8] bg-[#EAF3FF] px-1.5 rounded-full border border-[#B6CEF5] leading-tight">
              {hotkey}
            </span>

            {/* Cooldown Overlay */}
            {isOnCd && (
              <div className="absolute inset-0 bg-[#26324A]/75 rounded-2xl flex items-center justify-center backdrop-blur-[1px]">
                <span className="text-xs font-black text-[#FEF08A]">
                  {Math.ceil(cdRemaining)}s
                </span>
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
};
