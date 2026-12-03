'use client';

import React from 'react';
import {
  GameResultData,
  MonopolyGameState,
  MONOPOLY_PLAYER_COLOR_META,
  formatRupiah,
  normalizeAvatarId,
} from '@gamehouse/shared';
import { Modal } from '../../../components/ui/Modal';
import { Button } from '../../../components/ui/Button';
import { ClimberAvatarIcon } from '../../../components/ui/AvatarSelector';
import { getMonopolyPlayerPalette } from './monopolyTheme';
import { Trophy, RotateCcw, Home, Crown } from 'lucide-react';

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
    <Modal isOpen={isOpen} onClose={() => {}} title="🏆 Podium Juara Monopoli Nusantara">
      <div className="flex flex-col items-center text-center gap-4">
        {winner && (
          <div className="w-full p-5 rounded-2xl bg-gradient-to-br from-[#203250] via-[#17243D] to-[#087B58]/55 border-2 border-[#FBBF24]/70 flex flex-col items-center gap-2 shadow-[0_14px_34px_rgba(16,26,53,0.55)]">
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FBBF24]/20 border border-[#FBBF24]/45 text-[#FDE68A] text-[11px] font-black uppercase tracking-widest">
              <Crown className="w-3.5 h-3.5" /> Taipan Terkaya Nusantara
            </div>
            <ClimberAvatarIcon avatar={normalizeAvatarId(winner.avatar)} size={68} />
            <h3 className="text-xl font-black text-[#F8FAFC]">{winner.nickname}</h3>
            <div className="flex items-center gap-3 text-xs font-black">
              <span className="px-3 py-1 rounded-xl bg-[#16B981]/20 border border-[#16B981]/45 text-[#6EE7B7]">
                {formatRupiah(winner.finalHeight)}
              </span>
              <span className="px-3 py-1 rounded-xl bg-[#203250] border border-[#385276] text-[#F8FAFC]">
                🏠 {winner.skillsUsedCount} Properti
              </span>
            </div>
          </div>
        )}

        <div className="w-full flex flex-col gap-2 max-h-60 overflow-y-auto pr-0.5">
          {results.rankings.map((entry) => {
            const pState = gameState.players[entry.playerId];
            const colorHex = pState
              ? getMonopolyPlayerPalette(pState.color).hex
              : '#385276';
            return (
              <div
                key={entry.playerId}
                className={`flex items-center justify-between p-2.5 rounded-xl border ${
                  entry.rank === 1
                    ? 'bg-[#203250] border-[#FBBF24]/55'
                    : 'bg-[#17243D] border-[#385276]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-6 h-6 rounded-lg bg-[#203250] border border-[#385276] text-xs font-black text-[#FBBF24] flex items-center justify-center shrink-0">
                    {entry.rank === 1 ? <Trophy className="w-3.5 h-3.5 text-[#FBBF24]" /> : `#${entry.rank}`}
                  </span>
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: colorHex }} />
                  <ClimberAvatarIcon avatar={normalizeAvatarId(entry.avatar)} size={32} />
                  <div className="text-left min-w-0">
                    <span className="text-xs font-black text-[#F8FAFC] block truncate">{entry.nickname}</span>
                    <span className="text-[10px] text-[#AFC0D8] block">
                      {pState?.isBankrupt ? '💀 Bangkrut' : '👑 Bertahan'} • {entry.skillsUsedCount} Properti
                    </span>
                  </div>
                </div>
                <span className="text-xs font-black text-[#16B981] shrink-0">
                  {formatRupiah(entry.finalHeight, true)}
                </span>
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
