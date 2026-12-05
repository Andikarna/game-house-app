'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { UnoPlayerPublic } from '@gamehouse/shared';
import { ClimberAvatarIcon } from '../../../components/ui/AvatarSelector';
import { Eye, X } from 'lucide-react';

interface UnoEnemyRevealTargetModalProps {
  isOpen: boolean;
  enemies: UnoPlayerPublic[];
  onSelectEnemy: (playerId: string) => void;
  onCancel: () => void;
}

export const UnoEnemyRevealTargetModal: React.FC<UnoEnemyRevealTargetModalProps> = ({
  isOpen,
  enemies,
  onSelectEnemy,
  onCancel,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
      <motion.div
        initial={{ scale: 0.82, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 24 }}
        className="w-full max-w-md bg-surface/95 border border-cyan-400/50 rounded-3xl p-6 shadow-2xl relative"
      >
        <button
          type="button"
          onClick={onCancel}
          className="absolute top-3.5 right-3.5 p-1.5 rounded-full bg-slate-800/80 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="text-center mb-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 text-[11px] font-black uppercase tracking-wider mb-2">
            <Eye className="w-3.5 h-3.5" />
            Tag Tim • Kartu Wild
          </div>
          <h3 className="text-xl font-black text-white">Pilih 1 Musuh untuk Diintip</h3>
          <p className="text-xs text-slate-400 mt-1">
            Kartu musuh pilihanmu akan dibuka ke <strong className="text-cyan-300">publik selama 10 detik</strong>{' '}
            sebelum kamu memilih warna baru.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
          {enemies.map((enemy) => {
            const isTeamA = enemy.teamId === 'A';
            return (
              <button
                key={enemy.playerId}
                type="button"
                onClick={() => onSelectEnemy(enemy.playerId)}
                className="flex items-center justify-between gap-2.5 p-3 rounded-2xl bg-surface-elevated/90 border border-slate-700 hover:border-cyan-400 hover:bg-cyan-500/15 transition-all cursor-pointer text-left group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <ClimberAvatarIcon avatar={enemy.avatar} size={40} shape="circle" />
                  <div className="min-w-0">
                    <div className="text-xs font-black text-white truncate">{enemy.nickname}</div>
                    <div className="flex items-center gap-1 mt-0.5">
                      <span
                        className={`text-[9px] font-black px-1.5 py-0.2 rounded-full border ${
                          isTeamA
                            ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                            : 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                        }`}
                      >
                        {isTeamA ? 'TIM A' : 'TIM B'}
                      </span>
                      <span className="text-[10px] text-slate-400">#{enemy.seatIndex + 1}</span>
                    </div>
                  </div>
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 font-black text-xs group-hover:scale-105 transition-transform">
                  🃏 {enemy.cardCount}
                </span>
              </button>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
};
