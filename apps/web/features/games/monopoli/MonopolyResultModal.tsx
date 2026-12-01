'use client';

import React from 'react';
import {
  GameResultData,
  MonopolyGameState,
  MONOPOLY_PLAYER_COLOR_META,
  normalizeAvatarId,
} from '@gamehouse/shared';
import { Modal } from '../../../components/ui/Modal';
import { Button } from '../../../components/ui/Button';
import { ClimberAvatarIcon } from '../../../components/ui/AvatarSelector';
import { Trophy, RotateCcw, Home } from 'lucide-react';

interface MonopolyResultModalProps {
  isOpen: boolean;
  results: GameResultData | null;
  gameState: MonopolyGameState;
  isHost: boolean;
  onPlayAgain: () => void;
  onLeave: () => void;
}

export const MonopolyResultModal: React.FC<MonopolyResultModalProps> = ({
  isOpen,
  results,
  gameState,
  isHost,
  onPlayAgain,
  onLeave,
}) => {
  if (!isOpen || !results) return null;

  const winner = results.rankings[0];

  return (
    <Modal isOpen={isOpen} onClose={() => {}} title="🏆 Hasil Akhir Monopoli">
      <div className="flex flex-col items-center text-center gap-4">
        {winner && (
          <div className="w-full p-4 rounded-2xl bg-gradient-to-br from-amber-500/20 via-yellow-500/10 to-emerald-500/20 border border-amber-400/50 flex flex-col items-center gap-2">
            <div className="flex items-center gap-2 text-amber-300 text-xs font-black uppercase tracking-widest">
              <Trophy className="w-4 h-4" /> Taipan Monopoli Juara
            </div>
            <ClimberAvatarIcon avatar={normalizeAvatarId(winner.avatar)} size={64} />
            <h3 className="text-xl font-black text-white">{winner.nickname}</h3>
            <span className="text-sm font-black text-emerald-400">
              Total Kekayaan: ${winner.finalHeight} • Properti: {winner.skillsUsedCount}
            </span>
          </div>
        )}

        <div className="w-full flex flex-col gap-2 max-h-60 overflow-y-auto">
          {results.rankings.map((entry) => {
            const pState = gameState.players[entry.playerId];
            const colorHex = pState
              ? MONOPOLY_PLAYER_COLOR_META[pState.color]?.hex || '#64748b'
              : '#64748b';
            return (
              <div
                key={entry.playerId}
                className="flex items-center justify-between p-2.5 rounded-xl bg-surface-elevated border border-slate-700/70"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-6 h-6 rounded-lg bg-slate-800 text-xs font-black text-amber-300 flex items-center justify-center shrink-0">
                    #{entry.rank}
                  </span>
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: colorHex }} />
                  <ClimberAvatarIcon avatar={normalizeAvatarId(entry.avatar)} size={32} />
                  <div className="text-left min-w-0">
                    <span className="text-xs font-black text-white block truncate">{entry.nickname}</span>
                    <span className="text-[10px] text-slate-400 block">
                      {pState?.isBankrupt ? '💀 Bangkrut' : '👑 Bertahan'} • {entry.skillsUsedCount} Properti
                    </span>
                  </div>
                </div>
                <span className="text-xs font-black text-emerald-400 shrink-0">${entry.finalHeight}</span>
              </div>
            );
          })}
        </div>

        <div className="w-full flex items-center gap-2 pt-2">
          {isHost && (
            <Button
              variant="orange"
              size="md"
              glow
              onClick={onPlayAgain}
              icon={<RotateCcw className="w-4 h-4" />}
              className="flex-1 font-black"
            >
              Main Lagi
            </Button>
          )}
          <Button
            variant="secondary"
            size="md"
            onClick={onLeave}
            icon={<Home className="w-4 h-4" />}
            className="flex-1 font-bold"
          >
            Keluar Room
          </Button>
        </div>
      </div>
    </Modal>
  );
};
