'use client';

import React, { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore } from '../../../stores/useGameStore';
import {
  MonopolyGameState,
  MONOPOLY_BOARD_TILES,
  MONOPOLY_GROUP_META,
  MONOPOLY_PLAYER_LIMITS,
  formatRupiah,
} from '@gamehouse/shared';
import { MonopolyBoard25D } from './MonopolyBoard25D';
import { MonopolyDice } from './MonopolyDice';
import { MonopolyTurnHUD } from './MonopolyTurnHUD';
import { MonopolyAuctionPanel } from './MonopolyAuctionPanel';
import { MonopolyTileInspectorModal, MonopolyPortfolioModal } from './MonopolyPropertyModal';
import { MonopolyTradeModal, IncomingTradeBanner } from './MonopolyTradeModal';
import { MonopolyResultModal } from './MonopolyResultModal';
import { MonopolyEventPopup } from './MonopolyEventPopup';
import { LudoChatBox } from '../ludo/LudoChatBox';
import { VoteKickModal, ActiveVoteKickBanner } from '../ludo/VoteKickModal';
import { EmotePicker } from '../../../components/emotes/EmotePicker';
import { FloatingEmoteLayer } from '../../../components/emotes/FloatingEmoteLayer';
import { soundManager } from '../../../components/audio/SoundManager';
import { getMonopolyTileMedia } from './monopolyTileMedia';
import { MusicControl } from '../../../components/audio/MusicControl';
import { getGlobalSocket } from '../../../hooks/useSocket';
import {
  LogOut,
  UserMinus,
  Box,
  Square,
  Building2,
  ArrowLeftRight,
  ScrollText,
  AlertTriangle,
  Sparkles,
  Gavel,
  Eye,
  MapPin,
} from 'lucide-react';

export const MonopolyView: React.FC = () => {
  const {
    socket,
    room,
    playerId,
    gameState,
    gameResults,
    setGameResults,
    addToast,
  } = useGameStore();

  const isHost = room?.hostId === playerId;
  const [isVoteKickModalOpen, setIsVoteKickModalOpen] = useState(false);
  const [is25D, setIs25D] = useState(true);
  const [isAnimatingBoard, setIsAnimatingBoard] = useState(false);
  const [selectedTileIndex, setSelectedTileIndex] = useState<number | null>(null);
  const [isPortfolioOpen, setIsPortfolioOpen] = useState(false);
  const [isTradeOpen, setIsTradeOpen] = useState(false);
  const lastLogIdRef = useRef<string>('');

  useEffect(() => {
    soundManager.playMonopolyBGM();
  }, []);

  useEffect(() => {
    if (!gameState || gameState.gameId !== 'monopoli') return;
    const mono = gameState as MonopolyGameState;
    const newestLog = mono.logs?.[0];
    if (!newestLog || newestLog.id === lastLogIdRef.current) return;
    lastLogIdRef.current = newestLog.id;

    if (newestLog.type === 'trade' && mono.pendingTrade?.toPlayerId === playerId) {
      addToast(newestLog.text, 'info');
    }
  }, [gameState, addToast, playerId]);

  const activeSocket = socket || getGlobalSocket();

  const sendAction = (payload: any) => {
    if (activeSocket) {
      activeSocket.emit('game:input', payload);
    }
  };

  const handlePlayAgain = () => {
    if (activeSocket && isHost) {
      activeSocket.emit('game:restart');
      setGameResults(null);
    }
  };

  const handleLeaveRoom = () => {
    if (activeSocket) {
      activeSocket.emit('room:leave');
      window.location.href = '/';
    }
  };

  if (!gameState || gameState.gameId !== 'monopoli') {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-slate-950 text-slate-400 gap-3">
        <span className="text-4xl animate-bounce">🎩</span>
        <span className="font-bold text-sm">Menyiapkan Papan Monopoli 2.5D...</span>
      </div>
    );
  }

  const monoState = gameState as MonopolyGameState;
  const isMyTurn = monoState.currentTurnPlayerId === playerId;
  const myPlayer = monoState.players[playerId];
  const currentTurnPlayer = monoState.players[monoState.currentTurnPlayerId];
  const pendingTile =
    monoState.pendingTileIndex !== null ? MONOPOLY_BOARD_TILES[monoState.pendingTileIndex] : null;
  const pendingGroupMeta = pendingTile?.group ? MONOPOLY_GROUP_META[pendingTile.group] : null;
  const pendingMedia = pendingTile ? getMonopolyTileMedia(pendingTile.index) : null;
  const currentTile = currentTurnPlayer ? MONOPOLY_BOARD_TILES[currentTurnPlayer.position] : null;
  const currentTileMedia = currentTile ? getMonopolyTileMedia(currentTile.index) : null;
  const canAffordPending = Boolean(pendingTile?.price && myPlayer && myPlayer.cash >= pendingTile.price);

  return (
    <div className="min-h-screen w-full bg-slate-950 text-white flex flex-col items-center justify-between p-2 sm:p-4 pb-6 overflow-x-hidden relative select-none">
      {/* Ambient Luxury Tabletop Glow */}
      <div className="absolute top-1/4 -left-32 w-96 h-96 bg-emerald-600/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/4 -right-32 w-96 h-96 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 left-1/2 -translate-x-1/2 w-96 h-96 bg-teal-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* 1. TOP HEADER */}
      <header className="w-full max-w-6xl flex items-center justify-between px-3.5 py-2 rounded-2xl bg-surface/85 backdrop-blur-md border border-amber-500/25 shadow-lg z-20 mb-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-xl">
            🎩
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-black text-white leading-tight">
              Monopoli Nusantara 2.5D
            </h3>
            <span className="text-[10px] text-slate-400 font-mono">
              Room: <strong className="text-amber-400 font-black">{room?.code}</strong> •{' '}
              {monoState.gameMode === 'monopoli-cepat' ? 'Mode Cepat ⚡' : 'Klasik'} • Putaran #{monoState.turnNumber}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setIs25D((v) => !v)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-[11px] font-black transition-colors cursor-pointer"
            title={is25D ? 'Ubah ke Tampilan Datar (2D)' : 'Ubah ke Tampilan 2.5D'}
          >
            {is25D ? <Box className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{is25D ? '2.5D' : '2D'}</span>
          </button>

          {monoState.playerOrder.length > 2 && (
            <button
              type="button"
              onClick={() => setIsVoteKickModalOpen(true)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-[11px] font-black transition-colors cursor-pointer"
              title="Vote Kick pemain AFK"
            >
              <UserMinus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Kick</span>
            </button>
          )}

          <MusicControl compact />

          <button
            type="button"
            onClick={handleLeaveRoom}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-surface-elevated hover:bg-rose-600/20 border border-slate-700 hover:border-rose-500/40 text-xs font-bold text-slate-300 hover:text-rose-400 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </header>

      {/* 2. PLAYER STRIP (4-6 PLAYERS) */}
      <MonopolyTurnHUD
        gameState={monoState}
        myPlayerId={playerId}
        isAnimatingBoard={isAnimatingBoard}
      />

      {/* Animated Money, Rent, Property & 3D Card Popups */}
      <MonopolyEventPopup
        gameState={monoState}
        myPlayerId={playerId}
        isAnimatingBoard={isAnimatingBoard}
      />

      <div className="w-full max-w-6xl z-20 mb-2">
        <ActiveVoteKickBanner />
      </div>

      {/* 3. MAIN ARENA (2.5D BOARD + LUXURY COMMAND SIDEBAR) */}
      <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-4 items-start z-10 flex-1">
        {/* Left: 2.5D Board */}
        <div className="lg:col-span-7 flex flex-col items-center gap-2">
          <MonopolyBoard25D
            gameState={monoState}
            myPlayerId={playerId}
            is25D={is25D}
            selectedTileIndex={selectedTileIndex}
            onSelectTile={(idx) => setSelectedTileIndex(idx)}
            onAnimationBusyChange={setIsAnimatingBoard}
          />
          <p className="text-[11px] text-slate-400 text-center">
            💡 Klik petak kota mana saja di papan untuk melihat <strong className="text-amber-300">Sertifikat Properti & Tarif Sewa</strong>.
          </p>
        </div>

        {/* Right: Command Dock */}
        <div className="lg:col-span-5 flex flex-col gap-3">
          {/* Active Turn & Current Location Photo Card */}
          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-slate-900/95 to-slate-900 border border-amber-500/30 shadow-xl flex items-start gap-3">
            {currentTile && currentTileMedia && !isAnimatingBoard && (
              <button
                type="button"
                onClick={() => setSelectedTileIndex(currentTile.index)}
                title={`Lihat foto & detail ${currentTile.name}`}
                className="relative w-14 h-14 rounded-xl overflow-hidden border border-amber-400/45 shadow-md shrink-0 group cursor-pointer bg-slate-950"
              >
                <img
                  src={currentTileMedia.photo}
                  alt={currentTile.name}
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                />
                <span className="absolute inset-x-0 bottom-0 bg-black/70 text-[8px] font-black text-amber-200 text-center py-0.5 truncate px-0.5">
                  Detail
                </span>
              </button>
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-400">
                  <Sparkles className="w-3.5 h-3.5" />
                  {isMyTurn ? 'Giliran Anda!' : `Giliran ${currentTurnPlayer?.nickname || 'Pemain'}`}
                </span>
                {myPlayer && !myPlayer.isBankrupt && (
                  <span className="text-[11px] font-bold text-slate-300 shrink-0">
                    Aset: <strong className="text-emerald-400">{formatRupiah(myPlayer.netWorth, true)}</strong>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-200 leading-relaxed font-semibold">
                {monoState.lastMoveNotice}
              </p>
            </div>
          </div>

          {/* Incoming / Pending Trade Banner */}
          <IncomingTradeBanner
            gameState={monoState}
            myPlayerId={playerId}
            onRespond={(accept) => sendAction({ action: 'respond-trade', accept })}
            onCancel={() => sendAction({ action: 'cancel-trade' })}
          />

          {/* Live Auction Panel */}
          <MonopolyAuctionPanel
            gameState={monoState}
            myPlayerId={playerId}
            onBid={(amount) => sendAction({ action: 'auction-bid', amount })}
            onPass={() => sendAction({ action: 'auction-pass' })}
          />

          {/* Drawn Chance / Community Chest Card */}
          <AnimatePresence mode="wait">
            {monoState.lastCard && !isAnimatingBoard && (
              <motion.div
                key={`sidebar-card-${monoState.lastCard.id}-${monoState.lastMove?.seq || 0}`}
                initial={{ opacity: 0, rotateY: 75, scale: 0.9 }}
                animate={{ opacity: 1, rotateY: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                style={{ perspective: 900 }}
                className={`p-3.5 rounded-2xl border-2 shadow-lg relative overflow-hidden ${
                  monoState.lastCard.deck === 'chance'
                    ? 'bg-gradient-to-br from-orange-950/75 to-slate-950 border-orange-400/60'
                    : 'bg-gradient-to-br from-sky-950/75 to-slate-950 border-sky-400/60'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-white/85 mb-1">
                  <span>{monoState.lastCard.deck === 'chance' ? '❓ KARTU KESEMPATAN' : '📦 KARTU DANA UMUM'}</span>
                  <span className="px-1.5 py-0.5 rounded bg-white/15 animate-pulse">BARU DITARIK</span>
                </div>
                <h4 className="text-sm font-black text-amber-300">{monoState.lastCard.title}</h4>
                <p className="text-xs text-slate-200 mt-0.5 leading-snug">{monoState.lastCard.description}</p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Dual 3D Cube Dice + Turn Action Controls */}
          <div className="p-3.5 rounded-2xl bg-surface/90 border border-slate-700/75 shadow-xl flex flex-col gap-3">
            <MonopolyDice
              dice={monoState.dice}
              moveSeq={monoState.lastMove?.seq || 0}
              canRoll={monoState.phase === 'roll'}
              isMyTurn={isMyTurn}
              turnColor={monoState.currentTurnColor}
              turnTimeRemaining={monoState.turnTimeRemaining}
              isBusy={isAnimatingBoard}
              onRoll={() => sendAction({ action: 'roll-dice' })}
              label={myPlayer?.inJail && monoState.phase === 'roll' ? 'LEMPAR (CARI KEMBAR)' : undefined}
            />

            {/* Jail Quick Actions */}
            {isMyTurn && monoState.phase === 'roll' && myPlayer?.inJail && !isAnimatingBoard && (
              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  disabled={myPlayer.cash < MONOPOLY_PLAYER_LIMITS.jailBail}
                  onClick={() => sendAction({ action: 'pay-jail-bail' })}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-black cursor-pointer ${
                    myPlayer.cash >= MONOPOLY_PLAYER_LIMITS.jailBail
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  💵 Bayar Jaminan ({formatRupiah(MONOPOLY_PLAYER_LIMITS.jailBail, true)})
                </button>
                {myPlayer.jailFreeCards > 0 && (
                  <button
                    type="button"
                    onClick={() => sendAction({ action: 'use-jail-card' })}
                    className="flex-1 py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer shadow"
                  >
                    🎫 Pakai Kartu Bebas
                  </button>
                )}
              </div>
            )}

            {/* Luxury Title Deed Buy / Auction Card with Real City Photo */}
            {isMyTurn && monoState.phase === 'buy_decision' && pendingTile && !isAnimatingBoard && (
              <div className="rounded-2xl overflow-hidden border-2 border-amber-400/60 bg-slate-900 shadow-2xl">
                <div
                  className="h-1.5 w-full"
                  style={{
                    background: pendingGroupMeta ? pendingGroupMeta.hex : '#64748b',
                  }}
                />
                <div className="relative h-28 w-full overflow-hidden border-b border-white/15">
                  {pendingMedia && (
                    <img
                      src={pendingMedia.photo}
                      alt={pendingTile.name}
                      className="w-full h-full object-cover object-center"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-black/25" />

                  <div className="absolute top-2.5 left-3 right-3 flex items-center justify-between gap-2">
                    <span
                      className="text-[9px] font-black uppercase tracking-wider text-white px-2 py-0.5 rounded-full border border-white/25 backdrop-blur-md"
                      style={{
                        backgroundColor: pendingGroupMeta ? `${pendingGroupMeta.hex}dd` : 'rgba(30,41,59,0.85)',
                      }}
                    >
                      {pendingGroupMeta ? `Kompleks ${pendingGroupMeta.label}` : 'Properti Tersedia'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedTileIndex(pendingTile.index)}
                      className="px-2 py-1 rounded-lg bg-black/55 hover:bg-black/75 border border-white/20 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer shrink-0 backdrop-blur-md"
                    >
                      <Eye className="w-3 h-3" /> Detail Sewa
                    </button>
                  </div>

                  <div className="absolute bottom-2 left-3 right-3 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="text-base font-black text-white truncate drop-shadow">{pendingTile.name}</h4>
                      {pendingMedia && (
                        <span className="flex items-center gap-1 text-[10px] font-semibold text-amber-200 truncate">
                          <MapPin className="w-3 h-3 text-amber-400 shrink-0" /> {pendingMedia.locationLabel}
                        </span>
                      )}
                    </div>
                    <span className="text-xl drop-shadow">{pendingTile.cityBadge || '🏠'}</span>
                  </div>
                </div>

                <div className="p-3 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400 font-bold">Harga Beli:</span>
                    <strong className="text-base text-emerald-400 font-black">
                      {formatRupiah(pendingTile.price || 0)}
                    </strong>
                  </div>
                  {pendingTile.rent && (
                    <div className="flex items-center justify-between text-[11px] text-slate-300 bg-slate-950/70 px-2.5 py-1.5 rounded-xl border border-slate-800">
                      <span>Sewa Dasar / Hotel:</span>
                      <strong className="text-amber-300">
                        {formatRupiah(pendingTile.rent[0], true)} /{' '}
                        {formatRupiah(pendingTile.rent[pendingTile.rent.length - 1], true)}
                      </strong>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={!canAffordPending}
                      onClick={() => sendAction({ action: 'buy-property' })}
                      className={`py-2.5 px-3 rounded-xl text-xs font-black cursor-pointer ${
                        canAffordPending
                          ? 'bg-gradient-to-b from-emerald-500 to-emerald-700 hover:from-emerald-400 hover:to-emerald-600 text-white shadow-lg'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      💰 Beli ({formatRupiah(pendingTile.price || 0, true)})
                    </button>
                    <button
                      type="button"
                      onClick={() => sendAction({ action: 'start-auction' })}
                      className="py-2.5 px-3 rounded-xl bg-gradient-to-b from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white text-xs font-black flex items-center justify-center gap-1 cursor-pointer shadow-lg"
                    >
                      <Gavel className="w-3.5 h-3.5" /> Lelang
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Debt Resolution Panel */}
            {isMyTurn && monoState.phase === 'debt_resolution' && monoState.debt && !isAnimatingBoard && (
              <div className="p-3.5 rounded-2xl bg-rose-950/55 border-2 border-rose-500/70 flex flex-col gap-2.5 shadow-xl">
                <div className="flex items-center gap-2 text-rose-300 text-xs font-black">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    Hutang Wajib: {formatRupiah(monoState.debt.amount)} ({monoState.debt.reason})
                  </span>
                </div>
                <p className="text-[11px] text-slate-200 leading-snug">
                  Tunai Anda ({formatRupiah(myPlayer?.cash || 0)}) belum mencukupi. Jual bangunan atau gadaikan properti Anda melalui tombol <strong className="text-emerald-300">Properti</strong>, lalu klik Bayar!
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!myPlayer || myPlayer.cash < monoState.debt.amount}
                    onClick={() => sendAction({ action: 'pay-debt' })}
                    className={`py-2 px-3 rounded-xl text-xs font-black cursor-pointer ${
                      myPlayer && myPlayer.cash >= monoState.debt.amount
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    💸 Bayar {formatRupiah(monoState.debt.amount, true)}
                  </button>
                  <button
                    type="button"
                    onClick={() => sendAction({ action: 'declare-bankruptcy' })}
                    className="py-2 px-3 rounded-xl bg-rose-700 hover:bg-rose-600 text-white text-xs font-black cursor-pointer shadow"
                  >
                    🏳️ Bangkrut
                  </button>
                </div>
              </div>
            )}

            {/* Management, Trade & End Turn Controls */}
            {myPlayer && !myPlayer.isBankrupt && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsPortfolioOpen(true)}
                  className="py-2 px-2.5 rounded-xl bg-surface-elevated hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Building2 className="w-3.5 h-3.5 text-emerald-400" />
                  Properti
                </button>
                <button
                  type="button"
                  disabled={Boolean(monoState.pendingTrade) || monoState.phase === 'auction'}
                  onClick={() => setIsTradeOpen(true)}
                  className={`py-2 px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                    monoState.pendingTrade || monoState.phase === 'auction'
                      ? 'bg-slate-900 border-slate-800 text-slate-600 cursor-not-allowed'
                      : 'bg-surface-elevated hover:bg-slate-700 border-slate-700 text-slate-200'
                  }`}
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 text-amber-400" />
                  Trade
                </button>
                {isMyTurn && monoState.phase === 'turn_end' && !isAnimatingBoard && (
                  <button
                    type="button"
                    onClick={() => sendAction({ action: 'end-turn' })}
                    className="col-span-2 sm:col-span-1 py-2 px-3 rounded-xl bg-gradient-to-b from-indigo-500 to-indigo-700 hover:from-indigo-400 hover:to-indigo-600 text-white text-xs font-black shadow-lg shadow-indigo-500/25 cursor-pointer"
                  >
                    ✅ Akhiri Giliran
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Activity Transaction Log */}
          <div className="p-3 rounded-2xl bg-surface/85 border border-slate-800 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-black text-slate-300">
              <span className="flex items-center gap-1.5">
                <ScrollText className="w-3.5 h-3.5 text-emerald-400" /> Catatan Transaksi
              </span>
              <span className="text-[10px] text-slate-500">{monoState.logs.length} entri</span>
            </div>
            <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
              {monoState.logs.slice(0, 12).map((log) => (
                <div
                  key={log.id}
                  className="text-[11px] text-slate-300 bg-slate-900/70 px-2.5 py-1.5 rounded-lg border border-slate-800/70 leading-snug"
                >
                  {log.text}
                </div>
              ))}
            </div>
          </div>

          {/* Chat & Emote Dock */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex-1">
              <LudoChatBox />
            </div>
            <EmotePicker />
          </div>
        </div>
      </div>

      {/* Modals & Layers */}
      <MonopolyTileInspectorModal
        tileIndex={selectedTileIndex}
        gameState={monoState}
        myPlayerId={playerId}
        isMyTurn={isMyTurn}
        onClose={() => setSelectedTileIndex(null)}
        onAction={sendAction}
      />

      <MonopolyPortfolioModal
        isOpen={isPortfolioOpen}
        onClose={() => setIsPortfolioOpen(false)}
        gameState={monoState}
        myPlayerId={playerId}
        isMyTurn={isMyTurn}
        onAction={sendAction}
      />

      <MonopolyTradeModal
        isOpen={isTradeOpen}
        onClose={() => setIsTradeOpen(false)}
        gameState={monoState}
        myPlayerId={playerId}
        onPropose={sendAction}
      />

      <MonopolyResultModal
        isOpen={Boolean(gameResults && !isAnimatingBoard)}
        results={gameResults}
        gameState={monoState}
        isHost={Boolean(isHost)}
        onPlayAgain={handlePlayAgain}
        onLeave={handleLeaveRoom}
      />

      <VoteKickModal
        isOpen={isVoteKickModalOpen}
        onClose={() => setIsVoteKickModalOpen(false)}
        gameState={monoState}
      />

      <FloatingEmoteLayer />
    </div>
  );
};
