'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MonopolyGameState,
  MonopolyCardDef,
  MonopolyLogEntry,
  MonopolyPlayerState,
  MONOPOLY_BOARD_TILES,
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

function pickFunnyHeadline(kind: PopupKind, seed: number, extra?: string): string {
  const bank: Record<PopupKind, string[]> = {
    card: [
      'Deg-degan Buka Amplop! 🎴',
      'Kejutan Tak Terduga! ✨',
      'Plot Twist Nusantara! 🃏',
    ],
    transfer: [
      'Dompet Langsung Diet! 💸',
      'Kena Palak Sewa Halus! 😅',
      'Saldo Mengalir ke Tetangga! 🚀',
    ],
    gain: [
      'Cuan Ngalir Deras Bos! 🤑',
      'Auto Senyum Lebar Nih! 💰',
      'Rezeki Sultan Gak Ke Mana! ✨',
    ],
    pay: [
      'Aduh, Dompet Merintih! 😭',
      'Setor Demi Kebaikan Bersama! 🧾',
      'Keluar Duit Lagi Deh! 💸',
    ],
    property: [
      'Resmi Jadi Juragan Tanah! 🏡',
      'Properti Baru Siap Cuan! 📈',
      'Makin Tajir Melintir! 🧱',
    ],
    takeover: [
      'Kudeta Lahan Sukses! 🏴‍☠️',
      'Permisi, Sekarang Punya Saya! 😎',
      'Bajak Properti Tetangga! 👑',
    ],
    jail: [
      'Auto Rebahan Di Sel Dulu! 🔒',
      'Kena Tilang Nusantara! 🚓',
      'Saatnya Nyantai Di Balik Jeruji! 😅',
    ],
    bankrupt: [
      'Dompet Kosong Melompong! 💀',
      'Yah, Gulung Tikar Deh! 🏳️',
      'Tamat Sudah Riwayat Saldo! 💸',
    ],
  };

  if (kind === 'jail' && extra && /bebas|kartu bebas/i.test(extra)) {
    return 'Merdeka! Keluar Penjara! 🕊️';
  }
  if (kind === 'property' && extra && /hotel/i.test(extra)) {
    return 'Sultan Bintang 5 Beraksi! 🏨✨';
  }
  if (kind === 'property' && extra && /menjual|menggadaikan/i.test(extra)) {
    return 'Cairin Aset Demi Bertahan! 🏦';
  }
  const pool = bank[kind];
  return pool[Math.abs(seed) % pool.length];
}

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
    const seed = (state.turnNumber || 1) + (state.lastMove?.seq || 0);
    const actor =
      (batch.actorId && players[batch.actorId]) ||
      players[state.currentTurnPlayerId] ||
      null;
    const focusTileIdx = batch.tileIndex ?? (actor ? actor.position : null);

    const payers = cashEntries
      .filter(([, delta]) => delta < 0)
      .sort((a, b) => a[1] - b[1]);
    const receivers = cashEntries
      .filter(([, delta]) => delta > 0)
      .sort((a, b) => b[1] - a[1]);

    const goNote = batch.passedGo ? '🏁 Bonus Gajian START +Rp 200.000' : undefined;

    // 1. Bankruptcy alert
    const bankruptLog = batch.logs.find((l) => l.type === 'bankrupt');
    if (bankruptLog) {
      soundManager.playJailAlarm();
      showPopupWithTimeout({
        id: `pop-${Date.now()}`,
        kind: 'bankrupt',
        title: pickFunnyHeadline('bankrupt', seed),
        subtitle: 'Tumbang Di Meja Monopoli',
        description: bankruptLog.text,
        primaryPlayer: payers[0] ? players[payers[0][0]] : actor,
        durationMs: 4200,
      });
      return;
    }

    // 2. Chance / Community Chest Card Reveal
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
        title: `${card.title}`,
        subtitle: card.deck === 'chance' ? 'KARTU KESEMPATAN' : 'KARTU DANA UMUM',
        description: card.description,
        amount: nonGoDelta !== 0 ? nonGoDelta : undefined,
        secondaryNote: goNote,
        primaryPlayer: actor,
        tileIndex: card.targetTile ?? focusTileIdx,
        card,
        passedGoBonus: batch.passedGo,
        durationMs: 4800,
      });
      return;
    }

    // 3. Hostile Property Acquisition
    const takeoverLog = batch.logs.find((l) => /akuisisi/i.test(l.text));
    if (takeoverLog) {
      const buyer = payers[0] ? players[payers[0][0]] : actor;
      const seller = receivers[0] ? players[receivers[0][0]] : null;
      const takeoverAmt = payers[0] ? Math.abs(payers[0][1]) : receivers[0] ? receivers[0][1] : undefined;
      soundManager.playBuildHouse();
      showPopupWithTimeout({
        id: `pop-${Date.now()}`,
        kind: 'takeover',
        title: pickFunnyHeadline('takeover', seed),
        subtitle: MONOPOLY_BOARD_TILES[focusTileIdx ?? -1]?.name || 'Ambil Alih Properti',
        description: takeoverLog.text,
        amount: takeoverAmt,
        primaryPlayer: buyer,
        secondaryPlayer: seller,
        tileIndex: focusTileIdx,
        durationMs: 4200,
      });
      return;
    }

    // 4. Jail events
    const jailLog = batch.logs.find((l) => l.type === 'jail');
    if (jailLog && !batch.passedGo && payers.length === 0 && receivers.length === 0) {
      const freed = /bebas|kartu bebas/i.test(jailLog.text);
      if (freed) soundManager.playCashGain();
      showPopupWithTimeout({
        id: `pop-${Date.now()}`,
        kind: 'jail',
        title: pickFunnyHeadline('jail', seed, jailLog.text),
        subtitle: freed ? 'Siap Cari Cuan Lagi' : 'Status Tahanan Nusantara',
        description: jailLog.text,
        primaryPlayer: actor,
        tileIndex: 10,
        durationMs: 3800,
      });
      return;
    }

    // 5. Property Purchase / Build / Sell / Mortgage
    const propLog = batch.logs.find((l) => l.type === 'buy' || l.type === 'build');
    if (propLog) {
      const targetPlayer =
        (payers[0] && players[payers[0][0]]) ||
        (receivers[0] && players[receivers[0][0]]) ||
        actor;
      const delta = targetPlayer ? batch.cashDeltas[targetPlayer.playerId] || 0 : 0;
      soundManager.playBuildHouse();
      const isSellOrMortgage = /menjual|menggadaikan/i.test(propLog.text);

      showPopupWithTimeout({
        id: `pop-${Date.now()}`,
        kind: isSellOrMortgage ? 'gain' : 'property',
        title: pickFunnyHeadline(isSellOrMortgage ? 'gain' : 'property', seed, propLog.text),
        subtitle: MONOPOLY_BOARD_TILES[focusTileIdx ?? -1]?.name || 'Transaksi Lahan',
        description: propLog.text,
        amount: delta !== 0 ? delta : undefined,
        secondaryNote: goNote,
        primaryPlayer: targetPlayer,
        tileIndex: focusTileIdx,
        passedGoBonus: batch.passedGo,
        durationMs: 3800,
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
        title: pickFunnyHeadline('transfer', seed),
        subtitle: MONOPOLY_BOARD_TILES[focusTileIdx ?? -1]?.name || 'Tagihan Sewa',
        description: rentLog?.text || `${players[payerId]?.nickname} setor sewa ke dompet ${players[receiverId]?.nickname}.`,
        amount: transferAmt,
        secondaryNote: goNote,
        primaryPlayer: players[payerId] || actor,
        secondaryPlayer: players[receiverId] || null,
        tileIndex: focusTileIdx,
        passedGoBonus: batch.passedGo,
        durationMs: 4000,
      });
      return;
    }

    // 7. Tax / Jail Bail / Bank Payment (-Rp)
    if (payers.length > 0) {
      const [payerId, negDelta] = payers[0];
      const payer = players[payerId] || actor;
      soundManager.playCashPay();
      const taxOrRentText = rentLog?.text || jailLog?.text || newestLog?.text || state.lastMoveNotice;
      showPopupWithTimeout({
        id: `pop-${Date.now()}`,
        kind: 'pay',
        title: pickFunnyHeadline('pay', seed, taxOrRentText),
        subtitle: MONOPOLY_BOARD_TILES[focusTileIdx ?? -1]?.name || 'Setoran Bank',
        description: taxOrRentText,
        amount: negDelta,
        secondaryNote: goNote,
        primaryPlayer: payer,
        tileIndex: focusTileIdx,
        passedGoBonus: batch.passedGo,
        durationMs: 3800,
      });
      return;
    }

    // 8. Cash Gain
    if (receivers.length > 0) {
      const [recId, posDelta] = receivers[0];
      const receiver = players[recId] || actor;
      soundManager.playCashGain();
      const gainText =
        rentLog?.text ||
        newestLog?.text ||
        (batch.passedGo
          ? `${receiver?.nickname || 'Pemain'} panen Gaji START +${formatRupiah(posDelta)}!`
          : state.lastMoveNotice);

      showPopupWithTimeout({
        id: `pop-${Date.now()}`,
        kind: 'gain',
        title: /Parkir Bebas|Jackpot/i.test(gainText)
          ? 'Jackpot Parkir Bebas Cair! 🅿️🎉'
          : pickFunnyHeadline('gain', seed),
        subtitle: MONOPOLY_BOARD_TILES[focusTileIdx ?? -1]?.name || 'Penerimaan Kas',
        description: gainText,
        amount: posDelta,
        primaryPlayer: receiver,
        tileIndex: focusTileIdx,
        passedGoBonus: batch.passedGo,
        durationMs: 3800,
      });
    }
  };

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

    Object.values(gameState.players).forEach((p) => {
      const prev = prevCashRef.current[p.playerId];
      if (prev !== undefined && p.cash !== prev) {
        pendingBatchRef.current.cashDeltas[p.playerId] =
          (pendingBatchRef.current.cashDeltas[p.playerId] || 0) + (p.cash - prev);
      }
      prevCashRef.current[p.playerId] = p.cash;
    });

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

    const cardKey = gameState.lastCard
      ? `${gameState.lastCard.id}_${gameState.lastMove?.seq || 0}_${gameState.turnNumber}`
      : '';
    if (gameState.lastCard && cardKey !== seenCardKeyRef.current) {
      seenCardKeyRef.current = cardKey;
      pendingBatchRef.current.card = gameState.lastCard;
    }

    const move = gameState.lastMove;
    if (move && move.seq > seenMoveSeqRef.current) {
      seenMoveSeqRef.current = move.seq;
      const actorPlayer = gameState.players[move.playerId] || null;

      // If this move is triggered by a Chance / Community card, show the Card Notification IMMEDIATELY
      // BEFORE the pawn walks / flies to START, Penjara, etc. (no dice roll needed!)
      if (move.cardDrawn) {
        const card = move.cardDrawn;
        pendingBatchRef.current.card = null;
        pendingBatchRef.current.logs = pendingBatchRef.current.logs.filter(
          (l) => l.type !== 'card' && !(move.sentToJail && l.type === 'jail')
        );
        soundManager.playCardDraw();
        showPopupWithTimeout({
          id: `pop-card-${Date.now()}`,
          kind: 'card',
          title: card.title,
          subtitle: card.deck === 'chance' ? 'KARTU KESEMPATAN' : 'KARTU DANA UMUM',
          description: card.description,
          primaryPlayer: actorPlayer,
          tileIndex: move.sentToJail ? 10 : card.targetTile ?? move.toTile,
          card,
          passedGoBonus: move.passedGo,
          durationMs: 4200,
        });
      }

      awaitingMoveSeqRef.current = move.seq;
      sawBusyForMoveRef.current = isAnimatingBoard;
      pendingBatchRef.current.actorId = move.playerId;
      pendingBatchRef.current.tileIndex = move.toTile;
      if (move.passedGo) {
        pendingBatchRef.current.passedGo = true;
      }

      if (fallbackFlushRef.current) clearTimeout(fallbackFlushRef.current);
      fallbackFlushRef.current = setTimeout(() => {
        if (awaitingMoveSeqRef.current === move.seq && !latestBusyRef.current) {
          awaitingMoveSeqRef.current = null;
          flushBatch(latestStateRef.current);
        }
      }, 2400);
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
        }, 700);
      } else {
        flushBatch(gameState);
      }
    }
  }, [gameState]);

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
    /* Non-blocking Corner Toast Dock (top-right edge on both mobile & desktop — NEVER covers board tiles, Total Aset, or Emote button!) */
    <div className="fixed top-14 right-2 sm:top-16 sm:right-4 z-40 flex flex-col items-end pointer-events-none max-w-[245px] sm:max-w-[305px] w-[calc(100%-16px)]">
      <AnimatePresence mode="wait">
        {activePopup && (
          <motion.div
            key={activePopup.id}
            initial={
              activePopup.kind === 'card'
                ? { opacity: 0, scale: 0.72, rotateY: 145, x: 40 }
                : { opacity: 0, scale: 0.88, x: 48 }
            }
            animate={
              activePopup.kind === 'card'
                ? { opacity: 1, scale: 1, rotateY: 0, x: 0 }
                : { opacity: 1, scale: 1, rotateY: 0, x: 0 }
            }
            exit={{ opacity: 0, scale: 0.9, x: 48 }}
            transition={
              activePopup.kind === 'card'
                ? { duration: 0.55, ease: [0.22, 1, 0.36, 1] }
                : { type: 'spring', stiffness: 400, damping: 26 }
            }
            style={{ perspective: 1000, transformStyle: 'preserve-3d' }}
            onClick={dismissPopup}
            className="pointer-events-auto cursor-pointer w-full rounded-2xl overflow-hidden shadow-[0_14px_38px_rgba(10,16,36,0.75)] backdrop-blur-xl relative"
          >
            <div
              className={`relative p-2.5 sm:p-3 text-[#F8FAFC] ${
                activePopup.kind === 'card'
                  ? activePopup.card?.deck === 'chance'
                    ? 'bg-gradient-to-br from-[#203250]/92 via-[#17243D]/92 to-[#9A3412]/88 border-[#FB923C]'
                    : 'bg-gradient-to-br from-[#183B72]/92 via-[#17243D]/92 to-[#203250]/92 border-[#38BDF8]'
                  : activePopup.kind === 'gain' || activePopup.kind === 'transfer'
                  ? activePopup.kind === 'gain'
                    ? 'bg-gradient-to-br from-[#087B58]/92 via-[#17243D]/92 to-[#203250]/92 border-[#16B981]'
                    : 'bg-gradient-to-br from-[#17243D]/92 via-[#203250]/92 to-[#183B72]/92 border-[#FBBF24]'
                  : activePopup.kind === 'pay' || activePopup.kind === 'bankrupt'
                  ? 'bg-gradient-to-br from-[#881337]/92 via-[#17243D]/92 to-[#203250]/92 border-[#FB7185]'
                  : activePopup.kind === 'property'
                  ? 'bg-gradient-to-br from-[#17243D]/92 via-[#087B58]/80 to-[#203250]/92 border-[#20B982]'
                  : activePopup.kind === 'takeover'
                  ? 'bg-gradient-to-br from-[#5146C8]/92 via-[#17243D]/92 to-[#8065D8]/88 border-[#A78BFA]'
                  : 'bg-gradient-to-br from-[#17243D]/92 via-[#203250]/92 to-[#183B72]/92 border-[#FBBF24]'
              } border-2 rounded-2xl`}
            >
              {/* Top Pill + Dismiss */}
              <div className="flex items-center justify-between gap-1.5 mb-1.5">
                <span
                  className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider flex items-center gap-1 ${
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
                      <Coins className="w-2.5 h-2.5" /> TRANSFER SEWA
                    </>
                  )}
                  {activePopup.kind === 'gain' && (
                    <>
                      <TrendingUp className="w-2.5 h-2.5" /> CUAN MASUK
                    </>
                  )}
                  {activePopup.kind === 'pay' && (
                    <>
                      <TrendingDown className="w-2.5 h-2.5" /> SETORAN
                    </>
                  )}
                  {activePopup.kind === 'property' && (
                    <>
                      <Building2 className="w-2.5 h-2.5" /> {activePopup.subtitle.toUpperCase()}
                    </>
                  )}
                  {activePopup.kind === 'takeover' && (
                    <>
                      <Crown className="w-2.5 h-2.5" /> KUDETA LAHAN
                    </>
                  )}
                  {activePopup.kind === 'jail' && (
                    <>
                      <Lock className="w-2.5 h-2.5" /> PENJARA
                    </>
                  )}
                  {activePopup.kind === 'bankrupt' && (
                    <>
                      <Skull className="w-2.5 h-2.5" /> BANGKRUT
                    </>
                  )}
                </span>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    dismissPopup();
                  }}
                  className="p-0.5 rounded-md bg-white/10 hover:bg-white/20 text-slate-300 transition-colors cursor-pointer"
                  aria-label="Tutup notifikasi"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>

              {(activePopup.kind === 'transfer' || activePopup.kind === 'takeover') &&
              activePopup.primaryPlayer &&
              activePopup.secondaryPlayer ? (
                <div className="flex items-center justify-between gap-1.5 p-2 rounded-xl bg-black/30 border border-white/10 mb-1.5">
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    <ClimberAvatarIcon avatar={normalizeAvatarId(activePopup.primaryPlayer.avatar)} size={28} />
                    <div className="min-w-0">
                      <span className="text-[10px] font-black text-rose-300 truncate block">
                        {activePopup.primaryPlayer.nickname}
                      </span>
                      <span className="text-[9px] font-black text-rose-400 block">
                        -{formatRupiah(Math.abs(activePopup.amount || 0), true)}
                      </span>
                    </div>
                  </div>

                  <motion.div
                    animate={{ x: [0, 4, 0] }}
                    transition={{ repeat: Infinity, duration: 0.9, ease: 'easeInOut' }}
                    className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-[10px] shrink-0"
                  >
                    <span>💸</span>
                    <ArrowRight className="w-2.5 h-2.5" />
                  </motion.div>

                  <div className="flex items-center justify-end gap-1.5 min-w-0 flex-1 text-right">
                    <div className="min-w-0">
                      <span className="text-[10px] font-black text-emerald-300 truncate block">
                        {activePopup.secondaryPlayer.nickname}
                      </span>
                      <span className="text-[9px] font-black text-emerald-400 block">
                        +{formatRupiah(Math.abs(activePopup.amount || 0), true)}
                      </span>
                    </div>
                    <ClimberAvatarIcon avatar={normalizeAvatarId(activePopup.secondaryPlayer.avatar)} size={28} />
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2.5 mb-1.5">
                  {tileMedia && tile ? (
                    <div
                      className="relative w-11 h-11 rounded-xl overflow-hidden border-2 shrink-0 shadow bg-[#203250]"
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
                        <div className="absolute -bottom-0.5 -right-0.5 rounded-full bg-slate-950 p-0.5 border border-white/30">
                          <ClimberAvatarIcon avatar={normalizeAvatarId(activePopup.primaryPlayer.avatar)} size={16} />
                        </div>
                      )}
                    </div>
                  ) : activePopup.primaryPlayer ? (
                    <div className="shrink-0">
                      <ClimberAvatarIcon avatar={normalizeAvatarId(activePopup.primaryPlayer.avatar)} size={36} />
                    </div>
                  ) : null}

                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs sm:text-[13px] font-black text-white leading-tight truncate">
                      {activePopup.title}
                    </h4>
                    {activePopup.primaryPlayer && (
                      <span className="text-[10px] font-bold text-slate-300 block truncate">
                        {activePopup.primaryPlayer.nickname}
                        {tile && tileMedia ? ` • ${tile.name}` : ''}
                      </span>
                    )}

                    {activePopup.amount !== undefined && activePopup.amount !== 0 && (
                      <span
                        className={`inline-flex items-center gap-1 mt-0.5 px-2 py-0.5 rounded-md text-[10px] font-black border ${
                          activePopup.amount > 0
                            ? 'bg-emerald-500/25 text-emerald-300 border-emerald-400/60'
                            : 'bg-rose-500/25 text-rose-300 border-rose-400/60'
                        }`}
                      >
                        <Sparkles className="w-2.5 h-2.5" />
                        {activePopup.amount > 0 ? '+' : '-'}
                        {formatRupiah(Math.abs(activePopup.amount))}
                      </span>
                    )}

                    {activePopup.card?.effect === 'jail_free' && (
                      <span className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded-md bg-amber-400/25 border border-amber-300/60 text-amber-200 text-[10px] font-black">
                        <Ticket className="w-2.5 h-2.5" /> +1 Bebas Penjara!
                      </span>
                    )}
                  </div>
                </div>
              )}

              <p className="text-[11px] text-slate-200 leading-snug bg-black/25 px-2 py-1.5 rounded-lg border border-white/10 line-clamp-2">
                {activePopup.description}
              </p>

              {activePopup.kind === 'card' && activePopup.card?.targetTile !== undefined && tile && tileMedia && (
                <div className="mt-1 flex items-center gap-1 text-[9px] font-bold text-amber-200">
                  <MapPin className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                  <span className="truncate">Menuju: {tile.name}</span>
                </div>
              )}

              <motion.div
                key={`bar-${activePopup.id}`}
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: activePopup.durationMs / 1000, ease: 'linear' }}
                style={{ transformOrigin: 'left' }}
                className="h-0.5 w-full mt-1.5 rounded-full bg-gradient-to-r from-amber-300 via-emerald-400 to-sky-400 opacity-85"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
