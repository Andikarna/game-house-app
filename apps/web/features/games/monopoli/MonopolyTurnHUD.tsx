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
  MonopolySkillId,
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

export const MONOPOLY_SKILL_DETAILS: Record<MonopolySkillId, { title: string; chance: string; description: string }> = {
  free_toll: { title: 'Bebas Biaya & Ambil Alih', chance: 'Pilihan · saat ke lahan lawan', description: 'Pilih untuk memakai skill agar bebas sewa dan mengambil alih lahan tanpa biaya.' },
  instant_hotel: { title: 'Hotel Instan', chance: 'Saat ke lahan sendiri', description: 'Langsung bangun hotel 3D di lahanmu saat uang dan stok hotel mencukupi.' },
  black_hole: { title: 'Black Hole', chance: 'Saat ke lahan sendiri', description: 'Pilih kota pintu masuk. Pemain yang masuk berpindah ke kota pemilik skill dan portal hilang.' },
  magnet: { title: 'Magnet Pemain', chance: 'Saat ke lahan sendiri', description: 'Tarik pemain dalam jarak 3 petak ke posisimu.' },
  wall: { title: 'Tembok Penahan', chance: 'Saat ke lahan sendiri', description: 'Pilih petak di map. Tabrakan pertama menghentikan langkah dan menghilangkan tembok.' },
  relocate_player: { title: 'Pindahkan Lawan', chance: 'Saat bertemu lawan', description: 'Pilih petak di map untuk memindahkan lawan.' },
};

const SKILL_ART: Record<MonopolySkillId, { icon: string; color: string; accent: string; dark: string }> = {
  free_toll: { icon: '🛡️', color: '#10B981', accent: '#6EE7B7', dark: '#064E3B' },
  instant_hotel: { icon: '🏨', color: '#F59E0B', accent: '#FDE68A', dark: '#78350F' },
  black_hole: { icon: '🌀', color: '#8B5CF6', accent: '#67E8F9', dark: '#2E1065' },
  magnet: { icon: '🧲', color: '#0EA5E9', accent: '#BAE6FD', dark: '#1E3A8A' },
  wall: { icon: '🧱', color: '#F97316', accent: '#FED7AA', dark: '#7C2D12' },
  relocate_player: { icon: '✨', color: '#EC4899', accent: '#FBCFE8', dark: '#831843' },
};

export function MonopolySkillArt({ skill, compact = false }: { skill: MonopolySkillId; compact?: boolean }) {
  const art = SKILL_ART[skill];
  const uid = `skill3d-${skill}-${compact ? 'c' : 'f'}`;
  return (
    <motion.div
      className={`relative overflow-hidden ${compact ? 'h-7 w-10 shrink-0 rounded-md' : 'h-28 w-full rounded-2xl'}`}
      style={{ perspective: 600 }}
      whileHover={compact ? { scale: 1.08, rotateY: 8 } : { scale: 1.03, rotateX: 4, rotateY: -5 }}
      transition={{ type: 'spring', stiffness: 320, damping: 20 }}
    >
      <svg role="img" aria-label={MONOPOLY_SKILL_DETAILS[skill].title} viewBox="0 0 180 104" className="h-full w-full drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]">
        <defs>
          <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={art.accent} stopOpacity="0.95" />
            <stop offset="45%" stopColor={art.color} />
            <stop offset="100%" stopColor={art.dark} />
          </linearGradient>
          <linearGradient id={`${uid}-sheen`} x1="0" y1="0" x2="1" y2="0.4">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
            <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={`${uid}-halo`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={art.accent} stopOpacity="0.55" />
            <stop offset="100%" stopColor={art.color} stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* 3D Extruded Backplate Rim */}
        <rect x="4" y="5" width="174" height="98" rx="16" fill="#0B1325" opacity="0.85" />
        {/* Main Metallic Card Face */}
        <rect x="2" y="2" width="174" height="98" rx="16" fill={`url(#${uid}-bg)`} stroke="rgba(255,255,255,0.78)" strokeWidth="2" />
        <rect x="6" y="6" width="166" height="90" rx="12" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
        {/* Top Diagonal Glossy Sheen */}
        <path d="M16 2 H112 L52 98 H16 A14 14 0 0 1 2 84 V16 A14 14 0 0 1 16 2 Z" fill={`url(#${uid}-sheen)`} />
        <circle cx="90" cy="52" r="38" fill={`url(#${uid}-halo)`} />

        {/* Custom 3D Vector Artwork per Skill */}
        {skill === 'free_toll' && (
          <g transform="translate(90, 52)">
            <path d="M0 -34 L28 -22 L23 12 L0 34 L-23 12 L-28 -22 Z" fill="#064E3B" opacity="0.5" transform="translate(3,4)" />
            <path d="M0 -34 L28 -22 L23 12 L0 34 L-23 12 L-28 -22 Z" fill="#10B981" stroke="#ECFDF5" strokeWidth="2.5" />
            <path d="M0 -27 L20 -18 L16 8 L0 26 L-16 8 L-20 -18 Z" fill="#34D399" opacity="0.55" />
            <path d="M-11 0 L-3 9 L12 -9" fill="none" stroke="#FFFFFF" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}
        {skill === 'instant_hotel' && (
          <g transform="translate(90, 54)">
            <ellipse cx="0" cy="24" rx="34" ry="8" fill="#451A03" opacity="0.5" />
            <polygon points="-24,18 -24,-10 0,-22 0,24" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.5" />
            <polygon points="0,-22 24,-10 24,18 0,24" fill="#B45309" stroke="#FEF3C7" strokeWidth="1.5" />
            <polygon points="-26,-10 0,-28 26,-10 0,-2" fill="#FDE68A" stroke="#FFFBEB" strokeWidth="1.5" />
            <rect x="-16" y="-4" width="6" height="7" rx="1" fill="#FFFBEB" />
            <rect x="-16" y="7" width="6" height="7" rx="1" fill="#FFFBEB" />
            <rect x="8" y="-2" width="6" height="7" rx="1" fill="#FDE68A" />
            <polygon points="0,-38 3,-30 11,-29 5,-24 7,-16 0,-20 -7,-16 -5,-24 -11,-29 -3,-30" fill="#FFFFFF" />
          </g>
        )}
        {skill === 'black_hole' && (
          <g transform="translate(90, 52)">
            <ellipse cx="0" cy="2" rx="44" ry="20" transform="rotate(-14)" fill="none" stroke="#67E8F9" strokeWidth="3" opacity="0.85" />
            <ellipse cx="0" cy="2" rx="34" ry="15" transform="rotate(10)" fill="none" stroke="#E9D5FF" strokeWidth="2.5" opacity="0.9" />
            <ellipse cx="0" cy="2" rx="22" ry="12" fill="#09051D" stroke="#C084FC" strokeWidth="2.5" />
            <circle cx="-26" cy="-16" r="2.5" fill="#FFFFFF" />
            <circle cx="30" cy="14" r="2" fill="#67E8F9" />
          </g>
        )}
        {skill === 'magnet' && (
          <g transform="translate(90, 52)">
            <path d="M-20 -18 V6 A20 20 0 0 0 20 6 V-18" fill="none" stroke="#0F172A" strokeWidth="14" strokeLinecap="round" transform="translate(3,4)" opacity="0.45" />
            <path d="M-20 -18 V6 A20 20 0 0 0 20 6 V-18" fill="none" stroke="#38BDF8" strokeWidth="13" strokeLinecap="round" />
            <path d="M-20 -18 V6 A20 20 0 0 0 20 6 V-18" fill="none" stroke="#E0F2FE" strokeWidth="4" strokeLinecap="round" opacity="0.65" />
            <rect x="-27" y="-22" width="14" height="9" rx="2" fill="#F8FAFC" />
            <rect x="13" y="-22" width="14" height="9" rx="2" fill="#F8FAFC" />
            <path d="M-34 -8 Q-40 -18 -31 -27 M34 -8 Q40 -18 31 -27" fill="none" stroke="#BAE6FD" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        )}
        {skill === 'wall' && (
          <g transform="translate(90, 54)">
            <polygon points="-30,-10 6,-22 6,14 -30,26" fill="#FB923C" stroke="#FFF7ED" strokeWidth="1.6" />
            <polygon points="6,-22 30,-11 30,20 6,14" fill="#9A3412" stroke="#FFF7ED" strokeWidth="1.6" />
            <polygon points="-30,-10 -6,-26 30,-11 6,-22" fill="#FED7AA" stroke="#FFF7ED" strokeWidth="1.5" />
            <line x1="-22" y1="-2" x2="-2" y2="-9" stroke="#FFF7ED" strokeWidth="1.5" opacity="0.85" />
            <line x1="-22" y1="10" x2="-2" y2="3" stroke="#FFF7ED" strokeWidth="1.5" opacity="0.85" />
            <circle cx="-26" cy="-24" r="2.2" fill="#FEF08A" />
            <circle cx="28" cy="-20" r="2" fill="#FED7AA" />
          </g>
        )}
        {skill === 'relocate_player' && (
          <g transform="translate(90, 52)">
            <ellipse cx="0" cy="0" rx="34" ry="17" transform="rotate(-22)" fill="none" stroke="#FBCFE8" strokeWidth="4" />
            <ellipse cx="0" cy="0" rx="18" ry="30" transform="rotate(24)" fill="none" stroke="#F472B6" strokeWidth="3" />
            <circle cx="0" cy="0" r="8" fill="#FFFFFF" />
            <circle cx="-26" cy="-16" r="3" fill="#FDE68A" />
            <circle cx="26" cy="14" r="3" fill="#FBCFE8" />
          </g>
        )}
      </svg>
      {!compact && (
        <motion.div
          aria-hidden
          initial={{ x: '-120%' }}
          animate={{ x: '220%' }}
          transition={{ repeat: Infinity, repeatDelay: 2.2, duration: 1.4, ease: 'easeInOut' }}
          className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent -skew-x-12"
        />
      )}
    </motion.div>
  );
}

export const MonopolyTurnHUD: React.FC<MonopolyTurnHUDProps> = ({
  gameState,
  myPlayerId,
  isAnimatingBoard = false,
}) => {
  const [cardDetail, setCardDetail] = useState<{ playerId: string; cardId: 'free_fine' | MonopolySkillId } | null>(null);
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

              {/* Cards can be reopened for details from the player card. */}
              <div className="flex flex-wrap items-center gap-1">
                {p.heldCard === 'free_fine' && <button type="button" onClick={() => setCardDetail({ playerId: pId, cardId: 'free_fine' })} className="text-left text-[7.5px] sm:text-[8px] font-black px-1 sm:px-1.5 py-0.5 rounded-md border bg-[#5146C8]/30 text-[#DDD6FE] border-[#8065D8]/60">🛡️ Bebas Denda 1× · Detail</button>}
                {(p.heldCard === 'free_jail' || p.jailFreeCards > 0) && <span className="text-[7.5px] sm:text-[8px] font-black px-1 sm:px-1.5 py-0.5 rounded-md border bg-[#FBBF24]/20 text-[#FDE68A] border-[#FBBF24]/50">🗝️ Bebas Penjara 1×</span>}
                {(p.skillCards || []).map((skill, idx) => <button key={`${skill}-${idx}`} type="button" onClick={() => setCardDetail({ playerId: pId, cardId: skill })} className="flex items-center gap-1 text-left text-[7.5px] sm:text-[8px] font-black px-1 sm:px-1.5 py-0.5 rounded-md border bg-amber-400/15 text-amber-100 border-amber-300/50"><MonopolySkillArt skill={skill} compact />{MONOPOLY_SKILL_DETAILS[skill]?.title || skill} · Detail</button>)}
                {!p.heldCard && !(p.skillCards || []).length && <span
                  className={`text-[7.5px] sm:text-[8px] font-black px-1 sm:px-1.5 py-0.5 rounded-md border truncate ${
                    'bg-[#101A35]/40 text-[#AFC0D8]/60 border-[#385276]/40'
                  }`}
                >
                  Kartu: Kosong
                </span>}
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

      <AnimatePresence>
        {cardDetail && (() => {
          const owner = gameState.players[cardDetail.playerId];
          const isFine = cardDetail.cardId === 'free_fine';
          const detail = cardDetail.cardId === 'free_fine' ? { title: 'Bebas Biaya Denda', chance: 'Selalu berhasil · 1 kali pakai', description: 'Batalkan satu biaya denda atau sewa yang sedang diminta. Kartu akan habis setelah digunakan.' } : MONOPOLY_SKILL_DETAILS[cardDetail.cardId];
          if (!owner || !detail) return null;
          return <motion.div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setCardDetail(null)}>
            <motion.div role="dialog" aria-modal="true" aria-labelledby="monopoly-card-detail-title" className="w-full max-w-sm rounded-2xl border border-amber-300/40 bg-[#14243A] p-5 text-white shadow-2xl" initial={{ y: 12, scale: 0.96 }} animate={{ y: 0, scale: 1 }} exit={{ y: 8, scale: 0.96 }} onClick={(event) => event.stopPropagation()}>
              <div className="text-[10px] font-black uppercase tracking-widest text-amber-200">Kartu {owner.nickname}</div>
              {cardDetail.cardId !== 'free_fine' && <MonopolySkillArt skill={cardDetail.cardId} />}
              <h2 id="monopoly-card-detail-title" className="mt-1 text-lg font-black">{detail.title}</h2>
              <div className="mt-2 inline-flex rounded-full bg-amber-300/15 px-2.5 py-1 text-xs font-bold text-amber-100">{detail.chance}</div>
              <p className="mt-3 text-sm leading-relaxed text-slate-200">{detail.description}</p>
              {!isFine && <p className="mt-2 text-[11px] text-slate-400">Skill aktif otomatis saat syarat terpenuhi. Tiap kartu sekali pemicu.</p>}
              <button type="button" onClick={() => setCardDetail(null)} className="mt-4 w-full rounded-xl bg-amber-400 py-2 text-sm font-black text-slate-950">Tutup</button>
            </motion.div>
          </motion.div>;
        })()}
      </AnimatePresence>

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
