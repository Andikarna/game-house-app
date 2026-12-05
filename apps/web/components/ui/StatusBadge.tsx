'use client';

import React from 'react';

export type StatusBadgeTone = 'blue' | 'purple' | 'orange' | 'green' | 'pink' | 'neutral';

interface StatusBadgeProps {
  children: React.ReactNode;
  tone?: StatusBadgeTone;
  icon?: React.ReactNode;
  pulse?: boolean;
  className?: string;
}

const TONE_MAP: Record<StatusBadgeTone, string> = {
  blue: 'bg-[#EAF3FF] text-[#1D64D8] border-[#B6CEF5]',
  purple: 'bg-[#F5EDFF] text-[#8B35E0] border-[#DFC4FE]',
  orange: 'bg-[#FFF3E6] text-[#D46000] border-[#FFD3AC]',
  green: 'bg-[#E7F9F2] text-[#0E8F63] border-[#A7EBCE]',
  pink: 'bg-[#FFEAF1] text-[#D63B6F] border-[#FFC0D4]',
  neutral: 'bg-[#F3F7FE] text-[#566582] border-[#D5E3FA]',
};

const DOT_MAP: Record<StatusBadgeTone, string> = {
  blue: 'bg-[#287BFA]',
  purple: 'bg-[#A855F7]',
  orange: 'bg-[#FF8A26]',
  green: 'bg-[#20B981]',
  pink: 'bg-[#FF6B9A]',
  neutral: 'bg-[#7B8AA6]',
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  children,
  tone = 'blue',
  icon,
  pulse = false,
  className = '',
}) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-extrabold tracking-wide shadow-[0_2px_0_rgba(38,50,74,0.06)] select-none ${TONE_MAP[tone]} ${className}`}
    >
      {pulse && (
        <span className="relative flex h-2 w-2 shrink-0">
          <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-70 ${DOT_MAP[tone]}`} />
          <span className={`relative inline-flex rounded-full h-2 w-2 ${DOT_MAP[tone]}`} />
        </span>
      )}
      {icon && <span className="shrink-0 flex items-center">{icon}</span>}
      <span>{children}</span>
    </span>
  );
};
