'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useEmoteStore } from '../../stores/useEmoteStore';
import { EMOTE_LIST } from '@gamehouse/shared';
import { ClimberAvatarIcon } from '../ui/AvatarSelector';

export const FloatingEmoteLayer: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { activeEmotes } = useEmoteStore();

  return (
    <div
      className={`pointer-events-none fixed bottom-14 left-2.5 sm:bottom-16 sm:left-5 z-30 flex flex-col items-start gap-1.5 max-w-[215px] sm:max-w-[260px] ${className}`}
    >
      <AnimatePresence>
        {activeEmotes.map((item) => {
          const emoteMeta = EMOTE_LIST.find((e) => e.id === item.emoteId) || EMOTE_LIST[0];

          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, x: -18, scale: 0.78 }}
              animate={{
                opacity: 1,
                x: 0,
                scale: 1,
                transition: { type: 'spring', damping: 18, stiffness: 310 },
              }}
              exit={{
                opacity: 0,
                y: -14,
                scale: 0.85,
                transition: { duration: 0.22, ease: 'easeIn' },
              }}
              className="flex items-center gap-2 bg-[#101A35]/92 md:backdrop-blur-md px-2.5 py-1.5 rounded-2xl border border-[#FBBF24]/50 shadow-[0_10px_28px_rgba(10,16,36,0.75)] pointer-events-none"
            >
              <ClimberAvatarIcon avatar={item.avatar} size={24} shape="circle" />

              <div className="flex flex-col min-w-0 pr-0.5">
                <span className="text-[10px] font-black text-[#F8FAFC] truncate max-w-[90px]">
                  {item.nickname}
                </span>
                <span className="text-[10.5px] font-extrabold text-[#FBBF24] leading-tight truncate max-w-[100px]">
                  {emoteMeta.label}
                </span>
              </div>

              <motion.div
                animate={{ rotate: [0, -6, 6, 0], scale: [0.95, 1.08, 1] }}
                transition={{ duration: 0.55, ease: 'easeOut' }}
                className="w-9 h-9 sm:w-10 sm:h-10 shrink-0"
              >
                <img
                  src={emoteMeta.image}
                  alt={emoteMeta.label}
                  className="w-full h-full object-contain drop-shadow"
                />
              </motion.div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
