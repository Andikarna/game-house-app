'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MonopolyGameState,
  MonopolyCardDef,
  MonopolyLogEntry,
  MonopolyPlayerState,
  MONOPOLY_BOARD_TILES,
  MONOPOLY_PLAYER_COLOR_META,
  MONOPOLY_GROUP_META,
  formatRupiah,
  normalizeAvatarId,
} from '@gamehouse/shared';
import { ClimberAvatarIcon } from '../../../components/ui/AvatarSelector';
import { getMonopolyTileMedia } from './monopolyTileMedia';
import { getMonopolyPlayerPalette } from './monopolyTheme';
import { soundManager } from '../../../components/audio/SoundManager';
import {
  ArrowRight,
  Sparkles,
  TrendingUp,
  TrendingDown,
  Building2,
  Gavel,
  Crown,
  Lock,
  Skull,
  X,
  Ticket,
  Coins,
  MapPin,
} from 'lucide-react';

type PopupKind = 'card' | 'transfer' | 'gain' | 'pay' | 'property' | 'takeover' | 'jail' | 'bankrupt';

interface ActivePopupData {
  id: string;
  kind: PopupKind;
  title: string;
  subtitle: string;
  description: string;
  amount?: number;
  secondaryNote?: string;
  primaryPlayer?: MonopolyPlayerState | null;
  secondaryPlayer?: MonopolyPlayerState | null;
  tileIndex?: number | null;
  card?: MonopolyCardDef | null;
  passedGoBonus?: boolean;
  durationMs: number;
}

interface MonopolyEventPopupProps {
  gameState: MonopolyGameState;
  myPlayerId: string;
  isAnimatingBoard: boolean;
}

interface PendingDeltaState {
  cashDeltas: Record<string, number>;
  logs: MonopolyLogEntry[];
  card: MonopolyCardDef | null;
  passedGo: boolean;
  actorId: string | null;
  tileIndex: number | null;
}

const EMPTY_BATCH = (): PendingDeltaState => ({
  cashDeltas: {},
  logs: [],
  card: null,
  passedGo: false,
  actorId: null,
  tileIndex: null,
});

export const MonopolyEventPopup: React.FC<MonopolyEventPopupProps> = ({
  gameState,
  myPlayerId,
  isAnimatingBoard,
}) => {
  const [activePopup, setActivePopup] = useState<ActivePopupData | null>(null);

  const initializedRef = useRef(false);
  const prevCashRef = useRef<Record<string, number>>({});
  const seenLogIdsRef = useRef<Set<string>>(new Set());
  const seenCardKeyRef = useRef<string>('');
  const seenMoveSeqRef = useRef<number>(gameState.lastMove?.seq || 0);
  const awaitingMoveSeqRef = useRef<number | null>(null);
  const sawBusyForMoveRef = useRef(false);
  const pendingBatchRef = useRef<PendingDeltaState>(EMPTY_BATCH());
  const dismissTimerRef = useRef<NodeJS.Timeout | null>(null);
  const fallbackFlushRef = useRef<NodeJS.Timeout | null>(null);
  const latestStateRef = useRef(gameState);
  latestStateRef.current = gameState;
  const latestBusyRef = useRef(isAnimatingBoard);
  latestBusyRef.current = isAnimatingBoard;

  const showPopupWithTimeout = (popup: ActivePopupData) => {
    if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
    setActivePopup(popup);
    dismissTimerRef.current = setTimeout(() => {
      setActivePopup((cur) => (cur?.id === popup.id ? null : cur));
    }, popup.durationMs);
  };

  const dismissPopup = () => {
    if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
    setActivePopup(null);
  };

  useEffect(() => {
    return () => {
      if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
      if (fallbackFlushRef.current) clearTimeout(fallbackFlushRef.current);
    };
  }, []);

  const flushBatch = (state: MonopolyGameState) => {
    const batch = pendingBatchRef.current;
    pendingBatchRef.current = EMPTY_BATCH();

    const hasLogs = batch.logs.length > 0;
    const cashEntries = Object.entries(batch.cashDeltas).filter(([, v]) => v !== 0);
    if (!hasLogs && !batch.card && cashEntries.length === 0) {
      return;
    }

    const players = state.players;
    const newestLog = batch.logs[batch.logs.length - 1];
    const actor =
      (batch.actorId && players[batch.actorId]) ||
      players[state.currentTurnPlayerId] ||
      null;
    const focusTileIdx =
      batch.tileIndex ??
      (actor ? actor.position : null);

    // Compute primary positive & negative cash flows
    const payers = cashEntries
      .filter(([, delta]) => delta < 0)
      .sort((a, b) => a[1] - b[1]);
    const receivers = cashEntries
      .filter(([, delta]) => delta > 0)
      .sort((a, b) => b[1] - a[1]);

    const goNote = batch.passedGo ? '🏁 Bonus Lewat START +Rp 200.000' : undefined;

    // 1. Bankruptcy alert takes priority
    const bankruptLog = batch.logs.find((l) => l.type === 'bankrupt');
    if (bankruptLog) {
      soundManager.playJailAlarm();
      showPopupWithTimeout({
        id: `pop-${Date.now()}`,
        kind: 'bankrupt',
        title: 'Pemain Bangkrut!',
        subtitle: 'Tereliminasi dari Permainan',
        description: bankruptLog.text,
        primaryPlayer: payers[0] ? players[payers[0][0]] : actor,
        durationMs: 5200,
      });
      return;
    }

    // 2. Chance / Community Chest Card Reveal (3D Card Flip — extra read time!)
    if (batch.card) {
      const card = batch.card;
      const actorDelta = actor ? batch.cashDeltas[actor.playerId] || 0 : 0;
      const nonGoDelta = batch.passedGo && card.targetTile === undefined ? actorDelta - 200_000 : actorDelta;
      soundManager.playCardDraw();
      if (nonGoDelta > 0) {
        setTimeout(() => soundManager.playCashGain(), 240);
      } else if (nonGoDelta < 0) {
        setTimeout(() => soundManager.playCashPay(), 240);
      }
      showPopupWithTimeout({
        id: `pop-${Date.now()}`,
        kind: 'card',
        title: card.title,
        subtitle: card.deck === 'chance' ? 'KARTU KESEMPATAN' : 'KARTU DANA UMUM',
        description: card.description,
        amount: nonGoDelta !== 0 ? nonGoDelta : undefined,
        secondaryNote: goNote,
        primaryPlayer: actor,
        tileIndex: card.targetTile ?? focusTileIdx,
        card,
        passedGoBonus: batch.passedGo,
        durationMs: 6200,
      });
      return;
    }

    // 3. Hostile Property Acquisition (Akuisisi Lahan + Rumah Musuh)
    const takeoverLog = batch.logs.find((l) => /akuisisi/i.test(l.text));
    if (takeoverLog) {
      const buyer = payers[0] ? players[payers[0][0]] : actor;
      const seller = receivers[0] ? players[receivers[0][0]] : null;
      const takeoverAmt = payers[0] ? Math.abs(payers[0][1]) : receivers[0] ? receivers[0][1] : undefined;
      soundManager.playBuildHouse();
      showPopupWithTimeout({
        id: `pop-${Date.now()}`,
        kind: 'takeover',
        title: 'Akuisisi Lahan Sukses!',
        subtitle: MONOPOLY_BOARD_TILES[focusTileIdx ?? -1]?.name || 'Ambil Alih Properti',
        description: takeoverLog.text,
        amount: takeoverAmt,
        primaryPlayer: buyer,
        secondaryPlayer: seller,
        tileIndex: focusTileIdx,
        durationMs: 5500,
      });
      return;
    }

    // 4. Jail events (sent to jail or freed)
    const jailLog = batch.logs.find((l) => l.type === 'jail');
    if (jailLog && !batch.passedGo && payers.length === 0 && receivers.length === 0) {
      const freed = /bebas|kartu bebas/i.test(jailLog.text);
      if (freed) soundManager.playCashGain();
      showPopupWithTimeout({
        id: `pop-${Date.now()}`,
        kind: 'jail',
        title: freed ? 'Bebas dari Penjara!' : 'Masuk Penjara!',
        subtitle: 'Status Tahanan Nusantara',
        description: jailLog.text,
        primaryPlayer: actor,
        tileIndex: 10,
        durationMs: 5200,
      });
      return;
    }

    // 5. Property Purchase / Auction Win / Build House or Hotel / Mortgage
    const propLog = batch.logs.find(
      (l) =>
        l.type === 'buy' ||
        l.type === 'build' ||
        (l.type === 'auction' && /memenangkan lelang/i.test(l.text))
    );
    if (propLog) {
      const targetPlayer =
        (payers[0] && players[payers[0][0]]) ||
        (receivers[0] && players[receivers[0][0]]) ||
        actor;
      const delta = targetPlayer ? batch.cashDeltas[targetPlayer.playerId] || 0 : 0;
      soundManager.playBuildHouse();
      const isSellOrMortgage = /menjual|menggadaikan/i.test(propLog.text);
      const isAuction = propLog.type === 'auction';
      const isBuild = propLog.type === 'build' && !isSellOrMortgage && !/menebus/i.test(propLog.text);

      showPopupWithTimeout({
        id: `pop-${Date.now()}`,
        kind: isSellOrMortgage ? 'gain' : 'property',
        title: isAuction
          ? 'Pemenang Lelang!'
          : isBuild
          ? /HOTEL|STASIUN|PEMBANGKIT|BENDUNGAN|LANDMARK/i.test(propLog.text)
            ? 'Bangunan Ikonik Berdiri!'
            : 'Rumah Baru Dibangun!'
          : isSellOrMortgage
          ? 'Dana Cair!'
          : /menebus/i.test(propLog.text)
          ? 'Gadai Ditebus!'
          : 'Properti Dibeli!',
        subtitle: propLog.type === 'auction' ? 'Balai Lelang Nusantara' : 'Transaksi Sertifikat',
        description: propLog.text,
        amount: delta !== 0 ? delta : undefined,
        secondaryNote: goNote,
        primaryPlayer: targetPlayer,
        tileIndex: state.auction?.tileIndex ?? focusTileIdx,
        passedGoBonus: batch.passedGo,
        durationMs: 5200,
      });
      return;
    }

    // 6. Player-to-Player Rent / Transfer Payment
    const rentLog = batch.logs.find((l) => l.type === 'rent');
    if (payers.length > 0 && receivers.length > 0) {
      const [payerId, negDelta] = payers[0];
      const [receiverId, posDelta] = receivers[0];
      const transferAmt = Math.min(Math.abs(negDelta), posDelta) || Math.abs(negDelta);
      if (payerId === myPlayerId) {
        soundManager.playCashPay();
      } else {
        soundManager.playCashGain();
      }

      showPopupWithTimeout({
        id: `pop-${Date.now()}`,
        kind: 'transfer',
        title: 'Pembayaran Sewa Properti',
        subtitle: MONOPOLY_BOARD_TILES[focusTileIdx ?? -1]?.name || 'Tagihan Sewa',
        description: rentLog?.text || `${players[payerId]?.nickname} membayar sewa kepada ${players[receiverId]?.nickname}.`,
        amount: transferAmt,
        secondaryNote: goNote,
        primaryPlayer: players[payerId] || actor,
        secondaryPlayer: players[receiverId] || null,
        tileIndex: focusTileIdx,
        passedGoBonus: batch.passedGo,
        durationMs: 5200,
      });
      return;
    }

    // 7. Tax / Jail Bail / Bank Payment (-Rp)
    if (payers.length > 0) {
      const [payerId, negDelta] = payers[0];
      const payer = players[payerId] || actor;
      if (payerId === myPlayerId || !myPlayerId) {
        soundManager.playCashPay();
      } else {
        soundManager.playCashPay();
      }
      const taxOrRentText = rentLog?.text || jailLog?.text || newestLog?.text || state.lastMoveNotice;
      showPopupWithTimeout({
        id: `pop-${Date.now()}`,
        kind: 'pay',
        title: /Pajak/i.test(taxOrRentText)
          ? 'Pembayaran Pajak'
          : /Penjara|Jaminan|Denda/i.test(taxOrRentText)
          ? 'Pembayaran Denda'
          : 'Pengeluaran Dana',
        subtitle: MONOPOLY_BOARD_TILES[focusTileIdx ?? -1]?.name || 'Setoran Bank',
        description: taxOrRentText,
        amount: negDelta,
        secondaryNote: goNote,
        primaryPlayer: payer,
        tileIndex: focusTileIdx,
        passedGoBonus: batch.passedGo,
        durationMs: 5200,
      });
      return;
    }

    // 8. Cash Gain (GO Salary / Free Parking Jackpot / Refund)
    if (receivers.length > 0) {
      const [recId, posDelta] = receivers[0];
      const receiver = players[recId] || actor;
      soundManager.playCashGain();
      const gainText =
        rentLog?.text ||
        newestLog?.text ||
        (batch.passedGo
          ? `${receiver?.nickname || 'Pemain'} menerima Gaji START ${formatRupiah(posDelta)}!`
          : state.lastMoveNotice);

      showPopupWithTimeout({
        id: `pop-${Date.now()}`,
        kind: 'gain',
        title: /Parkir Bebas|Jackpot/i.test(gainText)
          ? 'Jackpot Parkir Bebas!'
          : batch.passedGo
          ? 'Gaji Melewati START!'
          : 'Pendapatan Uang!',
        subtitle: MONOPOLY_BOARD_TILES[focusTileIdx ?? -1]?.name || 'Penerimaan Kas',
        description: gainText,
        amount: posDelta,
        primaryPlayer: receiver,
        tileIndex: focusTileIdx,
        passedGoBonus: batch.passedGo,
        durationMs: 5200,
      });
    }
  };

  // Capture deltas on every state update; flush only when board finishes animating
  useEffect(() => {
    if (!initializedRef.current) {
      initializedRef.current = true;
      Object.values(gameState.players).forEach((p) => {
        prevCashRef.current[p.playerId] = p.cash;
      });
      gameState.logs.forEach((l) => seenLogIdsRef.current.add(l.id));
      seenMoveSeqRef.current = gameState.lastMove?.seq || 0;
      seenCardKeyRef.current = gameState.lastCard
        ? `${gameState.lastCard.id}_${gameState.lastMove?.seq || 0}_${gameState.turnNumber}`
        : '';
      return;
    }

    // Record cash deltas across all players
    Object.values(gameState.players).forEach((p) => {
      const prev = prevCashRef.current[p.playerId];
      if (prev !== undefined && p.cash !== prev) {
        pendingBatchRef.current.cashDeltas[p.playerId] =
          (pendingBatchRef.current.cashDeltas[p.playerId] || 0) + (p.cash - prev);
      }
      prevCashRef.current[p.playerId] = p.cash;
    });

    // Record new log entries (logs are prepended newest-first)
    const freshLogs: MonopolyLogEntry[] = [];
    for (let i = gameState.logs.length - 1; i >= 0; i--) {
      const log = gameState.logs[i];
      if (!seenLogIdsRef.current.has(log.id)) {
        seenLogIdsRef.current.add(log.id);
        freshLogs.push(log);
      }
    }
    if (freshLogs.length > 0) {
      pendingBatchRef.current.logs.push(...freshLogs);
    }

    // Record newly drawn card
    const cardKey = gameState.lastCard
      ? `${gameState.lastCard.id}_${gameState.lastMove?.seq || 0}_${gameState.turnNumber}`
      : '';
    if (gameState.lastCard && cardKey !== seenCardKeyRef.current) {
      seenCardKeyRef.current = cardKey;
      pendingBatchRef.current.card = gameState.lastCard;
    }

    // Track move sequence so we wait for dice + walking animation to finish before popping up
    const move = gameState.lastMove;
    if (move && move.seq > seenMoveSeqRef.current) {
      seenMoveSeqRef.current = move.seq;
      awaitingMoveSeqRef.current = move.seq;
      sawBusyForMoveRef.current = isAnimatingBoard;
      pendingBatchRef.current.actorId = move.playerId;
      pendingBatchRef.current.tileIndex = move.toTile;
      if (move.passedGo) {
        pendingBatchRef.current.passedGo = true;
      }

      if (fallbackFlushRef.current) clearTimeout(fallbackFlushRef.current);
      // Fallback in case a zero-walk move resolves before busy flips
      fallbackFlushRef.current = setTimeout(() => {
        if (awaitingMoveSeqRef.current === move.seq && !latestBusyRef.current) {
          awaitingMoveSeqRef.current = null;
          flushBatch(latestStateRef.current);
        }
      }, 2200);
      return;
    }

    if (!isAnimatingBoard && awaitingMoveSeqRef.current === null) {
      const hasCashSpend = Object.values(pendingBatchRef.current.cashDeltas).some((v) => v < 0);
      const isMoneyThrowLog = pendingBatchRef.current.logs.some(
        (l) =>
          l.type === 'rent' ||
          l.type === 'jail' ||
          /akuisisi|denda|pajak|jaminan|bayar/i.test(l.text)
      );
      if (hasCashSpend && isMoneyThrowLog) {
        if (fallbackFlushRef.current) clearTimeout(fallbackFlushRef.current);
        fallbackFlushRef.current = setTimeout(() => {
          flushBatch(latestStateRef.current);
        }, 800);
      } else {
        flushBatch(gameState);
      }
    }
  }, [gameState]);

  // Trigger buffered popup right when the board stops walking
  useEffect(() => {
    if (isAnimatingBoard) {
      if (awaitingMoveSeqRef.current !== null) {
        sawBusyForMoveRef.current = true;
      }
      return;
    }

    if (awaitingMoveSeqRef.current !== null && sawBusyForMoveRef.current) {
      awaitingMoveSeqRef.current = null;
      sawBusyForMoveRef.current = false;
      if (fallbackFlushRef.current) {
        clearTimeout(fallbackFlushRef.current);
        fallbackFlushRef.current = null;
      }
      flushBatch(latestStateRef.current);
    }
  }, [isAnimatingBoard, gameState]);

  const tile =
    activePopup?.tileIndex !== null && activePopup?.tileIndex !== undefined
      ? MONOPOLY_BOARD_TILES[activePopup.tileIndex]
      : null;
  const tileMedia = tile ? getMonopolyTileMedia(tile.index) : null;
  const groupMeta = tile?.group ? MONOPOLY_GROUP_META[tile.group] : null;

  return (
    <div className="fixed inset-x-0 top-16 sm:top-20 z-50 flex justify-center px-3 pointer-events-none">
      <AnimatePresence mode="wait">
        {activePopup && (
          <motion.div
            key={activePopup.id}
            initial={
              activePopup.kind === 'card'
                ? { opacity: 0, scale: 0.72, rotateY: 85, y: -22 }
                : { opacity: 0, scale: 0.84, y: -28 }
            }
            animate={{ opacity: 1, scale: 1, rotateY: 0, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: -18 }}
            transition={{ type: 'spring', stiffness: 360, damping: 24 }}
            style={{ perspective: 1000 }}
            onClick={dismissPopup}
            className="pointer-events-auto cursor-pointer w-full max-w-md rounded-2xl overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.75)] border-2 backdrop-blur-xl relative"
          >
            {/* Dynamic Surface Background */}
            <div
              className={`relative p-3.5 sm:p-4 text-[#F8FAFC] ${
                activePopup.kind === 'card'
                  ? activePopup.card?.deck === 'chance'
                    ? 'bg-gradient-to-br from-[#203250]/95 via-[#17243D]/95 to-[#9A3412]/90 border-[#FB923C]'
                    : 'bg-gradient-to-br from-[#183B72]/95 via-[#17243D]/95 to-[#203250]/95 border-[#38BDF8]'
                  : activePopup.kind === 'gain' || activePopup.kind === 'transfer'
                  ? activePopup.kind === 'gain'
                    ? 'bg-gradient-to-br from-[#087B58]/95 via-[#17243D]/95 to-[#203250]/95 border-[#16B981]'
                    : 'bg-gradient-to-br from-[#17243D]/95 via-[#203250]/95 to-[#183B72]/95 border-[#FBBF24]'
                  : activePopup.kind === 'pay' || activePopup.kind === 'bankrupt'
                  ? 'bg-gradient-to-br from-[#881337]/95 via-[#17243D]/95 to-[#203250]/95 border-[#FB7185]'
                  : activePopup.kind === 'property'
                  ? 'bg-gradient-to-br from-[#17243D]/95 via-[#087B58]/80 to-[#203250]/95 border-[#20B982]'
                  : activePopup.kind === 'takeover'
                  ? 'bg-gradient-to-br from-[#5146C8]/95 via-[#17243D]/95 to-[#8065D8]/90 border-[#A78BFA]'
                  : 'bg-gradient-to-br from-[#17243D]/95 via-[#203250]/95 to-[#183B72]/95 border-[#FBBF24]'
              } border-2 rounded-2xl`}
            >
              {/* Shimmer / Sparkle Ambient Strip */}
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: '220%' }}
                transition={{ duration: 1.25, ease: 'easeInOut' }}
                className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent -skew-x-12 pointer-events-none"
              />

              {/* Top Badge + Close */}
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1 ${
                      activePopup.kind === 'card'
                        ? activePopup.card?.deck === 'chance'
                          ? 'bg-orange-500/30 text-orange-200 border border-orange-400/50'
                          : 'bg-sky-500/30 text-sky-200 border border-sky-400/50'
                        : activePopup.kind === 'gain'
                        ? 'bg-emerald-500/30 text-emerald-200 border border-emerald-400/50'
                        : activePopup.kind === 'pay' || activePopup.kind === 'bankrupt'
                        ? 'bg-rose-500/30 text-rose-200 border border-rose-400/50'
                        : 'bg-amber-500/25 text-amber-200 border border-amber-400/50'
                    }`}
                  >
                    {activePopup.kind === 'card' && (activePopup.card?.deck === 'chance' ? '❓ KESEMPATAN' : '📦 DANA UMUM')}
                    {activePopup.kind === 'transfer' && (
                      <>
                        <Coins className="w-3 h-3" /> TRANSFER SEWA
                      </>
                    )}
                    {activePopup.kind === 'gain' && (
                      <>
                        <TrendingUp className="w-3 h-3" /> PENDAPATAN
                      </>
                    )}
                    {activePopup.kind === 'pay' && (
                      <>
                        <TrendingDown className="w-3 h-3" /> PEMBAYARAN
                      </>
                    )}
                    {activePopup.kind === 'property' && (
                      <>
                        {/Lelang/i.test(activePopup.title) ? <Gavel className="w-3 h-3" /> : <Building2 className="w-3 h-3" />}
                        {activePopup.subtitle.toUpperCase()}
                      </>
                    )}
                    {activePopup.kind === 'takeover' && (
                      <>
                        <Crown className="w-3 h-3" /> AKUISISI LAHAN
                      </>
                    )}
                    {activePopup.kind === 'jail' && (
                      <>
                        <Lock className="w-3 h-3" /> PENJARA
                      </>
                    )}
                    {activePopup.kind === 'bankrupt' && (
                      <>
                        <Skull className="w-3 h-3" /> BANGKRUT
                      </>
                    )}
                  </span>

                  {activePopup.passedGoBonus && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/25 text-emerald-300 border border-emerald-400/40 text-[9px] font-black">
                      🏁 +Rp 200rb START
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    dismissPopup();
                  }}
                  className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 transition-colors cursor-pointer"
                  aria-label="Tutup popup"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Dual-Avatar Money Transfer Graphic */}
              {(activePopup.kind === 'transfer' || activePopup.kind === 'takeover') &&
              activePopup.primaryPlayer &&
              activePopup.secondaryPlayer ? (
                <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-black/35 border border-white/10 mb-2.5">
                  <div className="flex flex-col items-center text-center min-w-0 flex-1">
                    <ClimberAvatarIcon avatar={normalizeAvatarId(activePopup.primaryPlayer.avatar)} size={38} />
                    <span className="text-[11px] font-black text-rose-300 truncate max-w-full mt-1">
                      {activePopup.primaryPlayer.nickname}
                    </span>
                    <span className="text-[10px] font-black text-rose-400">
                      -{formatRupiah(Math.abs(activePopup.amount || 0), true)}
                    </span>
                  </div>

                  <div className="flex flex-col items-center shrink-0 px-2">
                    <motion.div
                      animate={{ x: [0, 6, 0] }}
                      transition={{ repeat: Infinity, duration: 0.9, ease: 'easeInOut' }}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400 text-slate-950 font-black text-xs shadow-[0_0_15px_rgba(251,191,36,0.6)]"
                    >
                      <span>💸</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </motion.div>
                    <span className="text-[9px] font-bold text-slate-400 mt-1 truncate max-w-[110px]">
                      {activePopup.subtitle}
                    </span>
                  </div>

                  <div className="flex flex-col items-center text-center min-w-0 flex-1">
                    <ClimberAvatarIcon avatar={normalizeAvatarId(activePopup.secondaryPlayer.avatar)} size={38} />
                    <span className="text-[11px] font-black text-emerald-300 truncate max-w-full mt-1">
                      {activePopup.secondaryPlayer.nickname}
                    </span>
                    <span className="text-[10px] font-black text-emerald-400">
                      +{formatRupiah(Math.abs(activePopup.amount || 0), true)}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3 mb-2">
                  {/* Left: Tile Photo or Avatar */}
                  {tileMedia && tile ? (
                    <div
                      className="relative w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 shadow-lg bg-[#203250]"
                      style={{
                        borderColor:
                          groupMeta?.hex ||
                          (activePopup.primaryPlayer
                            ? getMonopolyPlayerPalette(activePopup.primaryPlayer.color).hex
                            : '#FBBF24'),
                      }}
                    >
                      <img src={tileMedia.photo} alt={tile.name} className="w-full h-full object-cover" />
                      {activePopup.primaryPlayer && (
                        <div className="absolute -bottom-1 -right-1 rounded-full bg-slate-950 p-0.5 border border-white/30">
                          <ClimberAvatarIcon avatar={normalizeAvatarId(activePopup.primaryPlayer.avatar)} size={22} />
                        </div>
                      )}
                    </div>
                  ) : activePopup.primaryPlayer ? (
                    <div className="shrink-0">
                      <ClimberAvatarIcon avatar={normalizeAvatarId(activePopup.primaryPlayer.avatar)} size={46} />
                    </div>
                  ) : null}

                  {/* Right: Headline + Animated Rupiah Pill */}
                  <div className="flex-1 min-w-0">
                    <h4 className="text-base font-black text-white leading-tight truncate">{activePopup.title}</h4>
                    {activePopup.primaryPlayer && (
                      <span className="text-[11px] font-bold text-slate-300 block truncate">
                        {activePopup.primaryPlayer.nickname}
                        {tileMedia && tile ? ` • ${tile.name}` : ''}
                      </span>
                    )}

                    {activePopup.amount !== undefined && activePopup.amount !== 0 && (
                      <motion.div
                        initial={{ scale: 0.65 }}
                        animate={{ scale: [0.65, 1.12, 1] }}
                        transition={{ duration: 0.35 }}
                        className={`inline-flex items-center gap-1 mt-1 px-2.5 py-0.5 rounded-lg text-xs font-black border ${
                          activePopup.amount > 0
                            ? 'bg-emerald-500/25 text-emerald-300 border-emerald-400/60'
                            : 'bg-rose-500/25 text-rose-300 border-rose-400/60'
                        }`}
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>
                          {activePopup.amount > 0 ? '+' : '-'}
                          {formatRupiah(Math.abs(activePopup.amount))}
                        </span>
                      </motion.div>
                    )}

                    {activePopup.card?.effect === 'jail_free' && (
                      <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-lg bg-amber-400/25 border border-amber-300/60 text-amber-200 text-[11px] font-black">
                        <Ticket className="w-3 h-3" /> +1 Kartu Bebas Penjara!
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Card/Event Description */}
              <p className="text-xs text-slate-200 leading-snug bg-black/25 px-2.5 py-2 rounded-xl border border-white/10">
                {activePopup.description}
              </p>

              {/* Card destination city preview if moved by card */}
              {activePopup.kind === 'card' && activePopup.card?.targetTile !== undefined && tile && tileMedia && (
                <div className="mt-2 flex items-center gap-1.5 text-[10px] font-bold text-amber-200">
                  <MapPin className="w-3 h-3 text-amber-400 shrink-0" />
                  <span className="truncate">Destinasi: {tile.name} ({tileMedia.locationLabel})</span>
                </div>
              )}

              {/* Shrinking Auto-Dismiss Progress Bar */}
              <motion.div
                key={`bar-${activePopup.id}`}
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: activePopup.durationMs / 1000, ease: 'linear' }}
                style={{ transformOrigin: 'left' }}
                className="h-1 w-full mt-2.5 rounded-full bg-gradient-to-r from-amber-300 via-emerald-400 to-sky-400 opacity-85"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
