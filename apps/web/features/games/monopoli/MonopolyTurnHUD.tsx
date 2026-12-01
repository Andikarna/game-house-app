'use client';

import React from 'react';
import {
  MonopolyGameState,
  MONOPOLY_PLAYER_COLOR_META,
  MONOPOLY_BOARD_TILES,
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
        const isTurn = gameState.currentTurnPlayerId === pId && !p.isBankrupt && gameState.status !== 'finished';
        const isMe = pId === myPlayerId;
        const colorMeta = MONOPOLY_PLAYER_COLOR_META[p.color] || MONOPOLY_PLAYER_COLOR_META.red;
        const ownedCount = Object.values(gameState.properties).filter((pr) => pr.ownerId === pId).length;
        const tileName = MONOPOLY_BOARD_TILES[p.position]?.shortName || 'START';

        return (
          <div
            key={pId}
            className={`relative rounded-xl p-2 border transition-all flex items-center gap-2 overflow-hidden ${
              p.isBankrupt
                ? 'bg-slate-900/50 border-slate-800/80 opacity-50 grayscale'
                : isTurn
                ? 'bg-slate-900/95 border-amber-400 shadow-lg shadow-amber-500/15 ring-1 ring-amber-400/40'
                : isMe
                ? 'bg-slate-900/80 border-emerald-500/40'
                : 'bg-slate-900/70 border-slate-800'
            }`}
          >
            <span
              className="absolute left-0 top-0 bottom-0 w-1.5"
              style={{ backgroundColor: colorMeta.hex }}
            />
            <div className="pl-1 shrink-0">
              <ClimberAvatarIcon avatar={normalizeAvatarId(p.avatar)} size={34} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-black text-white truncate">
                  {p.nickname}
                </span>
                {isMe && (
                  <span className="text-[8px] font-black px-1 py-0.2 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                    YOU
                  </span>
                )}
              </div>
              {p.isBankrupt ? (
                <span className="text-[10px] font-black text-rose-400 block">💀 Bangkrut</span>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-black text-emerald-400">${p.cash}</span>
                    <span className="text-[9px] text-slate-400 font-bold">🏠 {ownedCount}</span>
                  </div>
                  <div className="flex items-center justify-between text-[9px] text-slate-400 truncate">
                    <span className="truncate">{p.inJail ? '🔒 Penjara' : `📍 ${tileName}`}</span>
                    {p.jailFreeCards > 0 && <span className="text-amber-300 font-bold">🎫{p.jailFreeCards}</span>}
                  </div>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
