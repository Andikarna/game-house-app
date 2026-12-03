'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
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
  isAnimatingBoard?: boolean;
}

interface CashFloatBadge {
  id: string;
  delta: number;
}

export const MonopolyTurnHUD: React.FC<MonopolyTurnHUDProps> = ({
  gameState,
  myPlayerId,
  isAnimatingBoard = false,
}) => {
  const [displayedCash, setDisplayedCash] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    Object.values(gameState.players).forEach((p) => {
      init[p.playerId] = p.cash;
    });
    return init;
  });
  const [cashFloats, setCashFloats] = useState<Record<string, CashFloatBadge | null>>({});

  const initializedRef = useRef(false);
  const settledCashRef = useRef<Record<string, number>>({});
  const seenMoveSeqRef = useRef<number>(gameState.lastMove?.seq || 0);
  const waitingMoveAnimRef = useRef(false);
  const sawBusyRef = useRef(false);
  const clearTimersRef = useRef<Record<string, NodeJS.Timeout>>({});
  const fallbackTimerRef = useRef<NodeJS.Timeout | null>(null);
  const latestStateRef = useRef(gameState);
  latestStateRef.current = gameState;
  const latestBusyRef = useRef(isAnimatingBoard);
  latestBusyRef.current = isAnimatingBoard;

  const syncCashNow = (state: MonopolyGameState) => {
    const newFloats: Record<string, CashFloatBadge> = {};
    const nextDisplayed: Record<string, number> = {};

    Object.values(state.players).forEach((p) => {
      nextDisplayed[p.playerId] = p.cash;
      const prev = settledCashRef.current[p.playerId];
      if (prev !== undefined && p.cash !== prev) {
        const delta = p.cash - prev;
        const badgeId = `${p.playerId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        newFloats[p.playerId] = { id: badgeId, delta };
      }
      settledCashRef.current[p.playerId] = p.cash;
    });

    setDisplayedCash(nextDisplayed);

    const floatEntries = Object.entries(newFloats);
    if (floatEntries.length > 0) {
      setCashFloats((cur) => {
        const merged = { ...cur };
        floatEntries.forEach(([pid, badge]) => {
          merged[pid] = badge;
          if (clearTimersRef.current[pid]) clearTimeout(clearTimersRef.current[pid]);
          clearTimersRef.current[pid] = setTimeout(() => {
            setCashFloats((latest) => (latest[pid]?.id === badge.id ? { ...latest, [pid]: null } : latest));
          }, 2300);
        });
        return merged;
      });
    }
  };

  useEffect(() => {
    return () => {
      Object.values(clearTimersRef.current).forEach((t) => clearTimeout(t));
      if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!initializedRef.current) {
      initializedRef.current = true;
      const init: Record<string, number> = {};
      Object.values(gameState.players).forEach((p) => {
        init[p.playerId] = p.cash;
        settledCashRef.current[p.playerId] = p.cash;
      });
      setDisplayedCash(init);
      seenMoveSeqRef.current = gameState.lastMove?.seq || 0;
      return;
    }

    const seq = gameState.lastMove?.seq || 0;
    if (seq > seenMoveSeqRef.current) {
      seenMoveSeqRef.current = seq;
      waitingMoveAnimRef.current = true;
      sawBusyRef.current = isAnimatingBoard;
      if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = setTimeout(() => {
        if (waitingMoveAnimRef.current && !latestBusyRef.current) {
          waitingMoveAnimRef.current = false;
          sawBusyRef.current = false;
          syncCashNow(latestStateRef.current);
        }
      }, 2200);
      return;
    }

    if (!isAnimatingBoard && !waitingMoveAnimRef.current) {
      syncCashNow(gameState);
    }
  }, [gameState]);

  useEffect(() => {
    if (isAnimatingBoard) {
      if (waitingMoveAnimRef.current) {
        sawBusyRef.current = true;
      }
      return;
    }

    if (waitingMoveAnimRef.current && sawBusyRef.current) {
      waitingMoveAnimRef.current = false;
      sawBusyRef.current = false;
      if (fallbackTimerRef.current) {
        clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
      syncCashNow(latestStateRef.current);
    }
  }, [isAnimatingBoard, gameState]);

  return (
    <div className="w-full max-w-6xl mx-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 mb-2 z-20">
      {gameState.playerOrder.map((pId) => {
        const p = gameState.players[pId];
        if (!p) return null;
        const isTurn =
          gameState.currentTurnPlayerId === pId && !p.isBankrupt && gameState.status !== 'finished';
        const isMe = pId === myPlayerId;
        const colorMeta = MONOPOLY_PLAYER_COLOR_META[p.color] || MONOPOLY_PLAYER_COLOR_META.red;
        const ownedProps = Object.values(gameState.properties).filter((pr) => pr.ownerId === pId);
        const tile = MONOPOLY_BOARD_TILES[p.position];
        const visibleCash = displayedCash[pId] ?? p.cash;
        const activeFloat = cashFloats[pId];

        const groupCounts: Partial<Record<MonopolyColorGroup, number>> = {};
        ownedProps.forEach((pr) => {
          const g = MONOPOLY_BOARD_TILES[pr.tileIndex]?.group;
          if (g) groupCounts[g] = (groupCounts[g] || 0) + 1;
        });

        return (
          <div key={pId} className="relative">
            {/* Floating +/- Rupiah Animation Badge */}
            <AnimatePresence>
              {activeFloat && (
                <motion.div
                  key={activeFloat.id}
                  initial={{ opacity: 0, y: 10, scale: 0.65 }}
                  animate={{ opacity: [0, 1, 1, 0], y: [-6, -18, -26, -34], scale: [0.75, 1.15, 1, 0.9] }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 2.15, ease: 'easeOut' }}
                  className={`absolute -top-3 right-1.5 z-40 px-2 py-0.5 rounded-full text-[11px] font-black border shadow-lg pointer-events-none whitespace-nowrap ${
                    activeFloat.delta > 0
                      ? 'bg-emerald-400 text-slate-950 border-emerald-100 shadow-[0_6px_18px_rgba(16,185,129,0.65)]'
                      : 'bg-rose-500 text-white border-rose-200 shadow-[0_6px_18px_rgba(244,63,94,0.65)]'
                  }`}
                >
                  {activeFloat.delta > 0 ? '+' : '-'}
                  {formatRupiah(Math.abs(activeFloat.delta), true)}
                </motion.div>
              )}
            </AnimatePresence>

            <motion.div
              animate={
                activeFloat
                  ? {
                      scale: [1, 1.04, 1],
                      boxShadow:
                        activeFloat.delta > 0
                          ? '0 0 24px rgba(16, 185, 129, 0.48)'
                          : '0 0 24px rgba(244, 63, 94, 0.48)',
                    }
                  : { scale: 1 }
              }
              transition={{ duration: 0.45 }}
              className={`relative rounded-2xl p-2.5 border transition-all flex flex-col gap-1.5 overflow-hidden backdrop-blur-md ${
                p.isBankrupt
                  ? 'bg-slate-900/45 border-slate-800/70 opacity-50 grayscale'
                  : activeFloat
                  ? activeFloat.delta > 0
                    ? 'bg-emerald-950/65 border-emerald-400'
                    : 'bg-rose-950/65 border-rose-400'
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
                      <motion.span
                        key={`${pId}-${visibleCash}`}
                        initial={{ scale: 1.15 }}
                        animate={{ scale: 1 }}
                        transition={{ duration: 0.28 }}
                        className="text-xs font-black text-emerald-400 truncate"
                        title={formatRupiah(visibleCash)}
                      >
                        {formatRupiah(visibleCash, true)}
                      </motion.span>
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
                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      title={
                        p.hasPassedStart
                          ? 'Sudah melewati START — boleh bangun di lahan sendiri saat menginjaknya'
                          : 'Putaran #1: belum melewati START — hanya boleh beli lahan'
                      }
                      className={`text-[8px] font-black px-1.5 py-0.5 rounded-full border ${
                        p.hasPassedStart
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35'
                          : 'bg-slate-800/90 text-slate-300 border-slate-600/60'
                      }`}
                    >
                      {p.hasPassedStart ? '🏗️ Bangun' : '🏁 Putaran #1'}
                    </span>
                    <div className="flex items-center gap-0.5">
                      {Object.entries(groupCounts).slice(0, 4).map(([g, cnt]) => {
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
                </div>
              )}
            </motion.div>
          </div>
        );
      })}
    </div>
  );
};
