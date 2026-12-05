'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MonopolyGameState,
  MonopolyColorGroup,
  MONOPOLY_BOARD_TILES,
  MONOPOLY_GROUP_META,
  formatRupiah,
  normalizeAvatarId,
} from '@gamehouse/shared';
import { ClimberAvatarIcon } from '../../../components/ui/AvatarSelector';
import { getMonopolyPlayerPalette } from './monopolyTheme';
import {
  usePlayerChatBubbles,
  usePlayerEmoteBubbles,
  CharacterChatBubbleOverlay,
  CharacterEmoteBubbleOverlay,
} from '../shared/CharacterChatBubble';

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

  const myPlayerObj = gameState.players[myPlayerId];
  const opponentIds = gameState.playerOrder.filter((id) => id !== myPlayerId && gameState.players[id]);
  const { activeChats, dismissChat } = usePlayerChatBubbles();
  const { emoteByPlayer, dismissEmote } = usePlayerEmoteBubbles();

  const renderPlayerCard = (pId: string, isFeaturedSelf: boolean) => {
    const p = gameState.players[pId];
    if (!p) return null;
    const isTurn =
      gameState.currentTurnPlayerId === pId && !p.isBankrupt && gameState.status !== 'finished';
    const isMe = pId === myPlayerId;
    const playerPalette = getMonopolyPlayerPalette(p.color);
    const ownedProps = Object.values(gameState.properties).filter((pr) => pr.ownerId === pId);
    const tile = MONOPOLY_BOARD_TILES[p.position];
    const visibleCash = displayedCash[pId] ?? p.cash;
    const activeFloat = cashFloats[pId];

    const groupCounts: Partial<Record<MonopolyColorGroup, number>> = {};
    ownedProps.forEach((pr) => {
      const g = MONOPOLY_BOARD_TILES[pr.tileIndex]?.group;
      if (g) groupCounts[g] = (groupCounts[g] || 0) + 1;
    });

    const heldCardLabel =
      p.heldCard === 'free_fine'
        ? '🛡️ Bebas Denda 1×'
        : p.heldCard === 'free_jail' || p.jailFreeCards > 0
        ? '🗝️ Bebas Penjara 1×'
        : 'Kartu: Kosong';

    return (
      <div key={pId} className="relative h-full">
        {/* Character Live Chat & Emote Speech Bubbles */}
        <CharacterChatBubbleOverlay
          chat={activeChats[pId]}
          accentColor={playerPalette.hex}
          placement="bottom"
          onDismiss={() => dismissChat(pId)}
        />
        <CharacterEmoteBubbleOverlay
          emote={emoteByPlayer[pId]}
          accentColor={playerPalette.hex}
          placement="bottom"
          hasActiveChat={Boolean(activeChats[pId])}
          onDismiss={() => emoteByPlayer[pId] && dismissEmote(emoteByPlayer[pId]!.id)}
        />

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
                  ? 'bg-[#16B981] text-[#101A35] border-[#6EE7B7] shadow-[0_6px_18px_rgba(22,185,129,0.55)]'
                  : 'bg-[#FB7185] text-[#F8FAFC] border-[#FDA4AF] shadow-[0_6px_18px_rgba(244,63,94,0.55)]'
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
          className={`relative h-full rounded-xl sm:rounded-2xl p-1.5 sm:p-2.5 border transition-all flex flex-col justify-between gap-1 sm:gap-1.5 overflow-hidden backdrop-blur-md ${
            p.isBankrupt
              ? 'bg-[#17243D]/55 border-[#385276]/50 opacity-50 grayscale'
              : activeFloat
              ? activeFloat.delta > 0
                ? 'bg-[#087B58]/60 border-[#16B981]'
                : 'bg-[#881337]/60 border-[#FB7185]'
              : isTurn
              ? 'bg-gradient-to-br from-[#203250] via-[#17243D] to-[#282B5E]'
              : isFeaturedSelf
              ? 'bg-gradient-to-br from-[#203250] to-[#17243D] shadow-xl'
              : 'bg-[#17243D]/90'
          }`}
          style={{
            borderColor: isTurn
              ? playerPalette.hex
              : isFeaturedSelf
              ? `${playerPalette.hex}cc`
              : '#385276',
            boxShadow: isTurn ? `0 0 22px ${playerPalette.glow}` : undefined,
          }}
        >
          <span
            className="absolute left-0 top-0 bottom-0 w-1 sm:w-1.5"
            style={{ backgroundColor: playerPalette.hex }}
          />

          <div className="flex items-center gap-1.5 sm:gap-2 pl-1">
            <div className="relative shrink-0">
              <div className="sm:hidden">
                <ClimberAvatarIcon avatar={normalizeAvatarId(p.avatar)} size={isFeaturedSelf ? 30 : 24} />
              </div>
              <div className="hidden sm:block">
                <ClimberAvatarIcon avatar={normalizeAvatarId(p.avatar)} size={isFeaturedSelf ? 38 : 32} />
              </div>
              {isTurn && (
                <span
                  className="absolute -top-0.5 -right-0.5 sm:-top-1 sm:-right-1 w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full border-2 border-[#17243D] animate-ping"
                  style={{ backgroundColor: playerPalette.hex }}
                />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <span className="text-[10px] sm:text-[11px] font-black text-[#F8FAFC] truncate">{p.nickname}</span>
                {isMe && (
                  <span
                    className="text-[8px] font-black px-1 rounded border shrink-0"
                    style={{
                      backgroundColor: `${playerPalette.hex}26`,
                      color: playerPalette.light,
                      borderColor: `${playerPalette.hex}66`,
                    }}
                  >
                    YOU
                  </span>
                )}
              </div>

              {p.isBankrupt ? (
                <span className="text-[9px] sm:text-[10px] font-black text-[#FB7185] block">💀 Bangkrut</span>
              ) : (
                <div className="flex items-baseline justify-between gap-1">
                  <motion.span
                    key={`${pId}-${visibleCash}`}
                    initial={{ scale: 1.15 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 0.28 }}
                    className="text-[10px] sm:text-xs font-black text-[#16B981] truncate"
                    title={formatRupiah(visibleCash)}
                  >
                    <span className="sm:hidden">{isFeaturedSelf ? formatRupiah(visibleCash) : formatRupiah(visibleCash, true)}</span>
                    <span className="hidden sm:inline">{formatRupiah(visibleCash)}</span>
                  </motion.span>
                  <span className="text-[8px] sm:text-[9px] text-[#AFC0D8] font-bold shrink-0">
                    🏠{ownedProps.length}
                  </span>
                </div>
              )}
            </div>
          </div>

          {!p.isBankrupt && (
            <div className="pl-1 flex flex-col gap-0.5 sm:gap-1 pt-0.5 sm:pt-1 border-t border-[#385276]/60">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[8.5px] sm:text-[9px] text-[#AFC0D8] truncate">
                  {p.inJail ? '🔒 Penjara' : `${tile?.cityBadge || '📍'} ${tile?.shortName || 'START'}`}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <span
                    title={
                      p.hasPassedStart
                        ? 'Sudah melewati START — boleh bangun di lahan sendiri saat menginjaknya'
                        : 'Putaran #1: belum melewati START — hanya boleh beli lahan'
                    }
                    className={`text-[7.5px] sm:text-[8px] font-black px-1 sm:px-1.5 py-0.5 rounded-full border ${
                      p.hasPassedStart
                        ? 'bg-[#16B981]/20 text-[#6EE7B7] border-[#16B981]/45'
                        : 'bg-[#203250] text-[#AFC0D8] border-[#385276]'
                    }`}
                  >
                    <span className="sm:hidden">{p.hasPassedStart ? '🏗️' : '🏁#1'}</span>
                    <span className="hidden sm:inline">{p.hasPassedStart ? '🏗️ Bangun' : '🏁 Putaran #1'}</span>
                  </span>
                  <div className="hidden sm:flex items-center gap-0.5">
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
                  </div>
                </div>
              </div>

              {/* Held Card Status Pill */}
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`text-[7.5px] sm:text-[8px] font-black px-1 sm:px-1.5 py-0.5 rounded-md border truncate ${
                    p.heldCard === 'free_fine'
                      ? 'bg-[#5146C8]/30 text-[#DDD6FE] border-[#8065D8]/60'
                      : p.heldCard === 'free_jail' || p.jailFreeCards > 0
                      ? 'bg-[#FBBF24]/20 text-[#FDE68A] border-[#FBBF24]/50'
                      : 'bg-[#101A35]/40 text-[#AFC0D8]/60 border-[#385276]/40'
                  }`}
                >
                  {heldCardLabel}
                </span>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    );
  };

  return (
    <div className="w-full max-w-6xl mx-auto flex flex-col lg:flex-row items-stretch gap-1.5 sm:gap-2.5 mb-1.5 sm:mb-2 z-20">
      {myPlayerObj && (
        <div className="w-full lg:w-[270px] shrink-0 flex flex-col gap-0.5 sm:gap-1">
          <div className="hidden sm:flex items-center justify-between px-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#6EE7B7]">
              👤 Kartu Saya (POV Anda)
            </span>
          </div>
          {renderPlayerCard(myPlayerObj.playerId, true)}
        </div>
      )}

      {myPlayerObj && opponentIds.length > 0 && (
        <div className="hidden lg:block w-px bg-[#385276]/75 my-1 shrink-0" />
      )}

      <div className="flex-1 min-w-0 flex flex-col gap-0.5 sm:gap-1">
        <div className="flex items-center justify-between px-1">
          <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-[#AFC0D8]">
            ⚔️ Lawan ({opponentIds.length} Pemain)
          </span>
        </div>
        <div
          className={`grid ${
            opponentIds.length === 3
              ? 'grid-cols-3'
              : opponentIds.length >= 5
              ? 'grid-cols-3 lg:grid-cols-5'
              : opponentIds.length === 4
              ? 'grid-cols-2 sm:grid-cols-4'
              : 'grid-cols-2 sm:grid-cols-3'
          } gap-1.5 sm:gap-2 flex-1`}
        >
          {opponentIds.map((pId) => renderPlayerCard(pId, false))}
        </div>
      </div>
    </div>
  );
};
