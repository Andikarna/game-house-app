'use client';

import React from 'react';
import {
  MonopolyGameState,
  MonopolyColorGroup,
  MONOPOLY_PLAYER_COLOR_META,
  MONOPOLY_BOARD_TILES,
  MONOPOLY_GROUP_META,
  formatRupiah,
  normalizeAvatarId,
} from '@gamehouse/shared';
import { ClimberAvatarIcon } from '../../../components/ui/AvatarSelector';

interface MonopolyTurnHUDProps {
  gameState: MonopolyGameState;
  myPlayerId: string;
}

export const MonopolyTurnHUD: React.FC<MonopolyTurnHUDProps> = ({ gameState, myPlayerId }) => {
  return (
    <div className="w-full max-w-6xl mx-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 mb-2 z-10">
      {gameState.playerOrder.map((pId) => {
        const p = gameState.players[pId];
        if (!p) return null;
        const isTurn =
          gameState.currentTurnPlayerId === pId && !p.isBankrupt && gameState.status !== 'finished';
        const isMe = pId === myPlayerId;
        const colorMeta = MONOPOLY_PLAYER_COLOR_META[p.color] || MONOPOLY_PLAYER_COLOR_META.red;
        const ownedProps = Object.values(gameState.properties).filter((pr) => pr.ownerId === pId);
        const tile = MONOPOLY_BOARD_TILES[p.position];

        // Collect unique color groups owned (or partial)
        const groupCounts: Partial<Record<MonopolyColorGroup, number>> = {};
        ownedProps.forEach((pr) => {
          const g = MONOPOLY_BOARD_TILES[pr.tileIndex]?.group;
          if (g) groupCounts[g] = (groupCounts[g] || 0) + 1;
        });

        return (
          <div
            key={pId}
            className={`relative rounded-2xl p-2.5 border transition-all flex flex-col gap-1.5 overflow-hidden backdrop-blur-md ${
              p.isBankrupt
                ? 'bg-slate-900/45 border-slate-800/70 opacity-50 grayscale'
                : isTurn
                ? 'bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/50 border-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.22)] ring-1 ring-amber-400/50'
                : isMe
                ? 'bg-slate-900/85 border-emerald-500/45 shadow-lg'
                : 'bg-slate-900/70 border-slate-800/90'
            }`}
          >
            <span
              className="absolute left-0 top-0 bottom-0 w-1.5"
              style={{ backgroundColor: colorMeta.hex }}
            />

            <div className="flex items-center gap-2 pl-1">
              <div className="relative shrink-0">
                <ClimberAvatarIcon avatar={normalizeAvatarId(p.avatar)} size={34} />
                {isTurn && (
                  <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-amber-400 border-2 border-slate-950 animate-ping" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <span className="text-[11px] font-black text-white truncate">{p.nickname}</span>
                  {isMe && (
                    <span className="text-[8px] font-black px-1 rounded bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 shrink-0">
                      YOU
                    </span>
                  )}
                </div>

                {p.isBankrupt ? (
                  <span className="text-[10px] font-black text-rose-400 block">💀 Bangkrut</span>
                ) : (
                  <div className="flex items-baseline justify-between gap-1">
                    <span
                      className="text-xs font-black text-emerald-400 truncate"
                      title={formatRupiah(p.cash)}
                    >
                      {formatRupiah(p.cash, true)}
                    </span>
                    <span className="text-[9px] text-slate-400 font-bold shrink-0">
                      🏠 {ownedProps.length}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {!p.isBankrupt && (
              <div className="pl-1 flex items-center justify-between gap-1 pt-1 border-t border-slate-800/80">
                <span className="text-[9px] text-slate-400 truncate">
                  {p.inJail ? '🔒 Penjara' : `${tile?.cityBadge || '📍'} ${tile?.shortName || 'START'}`}
                </span>
                <div className="flex items-center gap-0.5 shrink-0">
                  {Object.entries(groupCounts).slice(0, 5).map(([g, cnt]) => {
                    const meta = MONOPOLY_GROUP_META[g as MonopolyColorGroup];
                    const isFull = cnt === meta.tileIndices.length;
                    return (
                      <span
                        key={g}
                        title={`${meta.label}: ${cnt}/${meta.tileIndices.length}`}
                        className={`w-2 h-2 rounded-full ${isFull ? 'ring-1 ring-white scale-110' : 'opacity-70'}`}
                        style={{ backgroundColor: meta.hex }}
                      />
                    );
                  })}
                  {p.jailFreeCards > 0 && (
                    <span className="text-[9px] text-amber-300 font-black ml-0.5">🎫{p.jailFreeCards}</span>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
