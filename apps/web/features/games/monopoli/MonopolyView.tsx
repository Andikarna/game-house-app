'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useGameStore } from '../../../stores/useGameStore';
import {
  MonopolyGameState,
  MONOPOLY_BOARD_TILES,
  MONOPOLY_GROUP_META,
} from '@gamehouse/shared';
import { MonopolyBoard25D } from './MonopolyBoard25D';
import { MonopolyDice } from './MonopolyDice';
import { MonopolyTurnHUD } from './MonopolyTurnHUD';
import { MonopolyAuctionPanel } from './MonopolyAuctionPanel';
import { MonopolyTileInspectorModal, MonopolyPortfolioModal } from './MonopolyPropertyModal';
import { MonopolyTradeModal, IncomingTradeBanner } from './MonopolyTradeModal';
import { MonopolyResultModal } from './MonopolyResultModal';
import { LudoChatBox } from '../ludo/LudoChatBox';
import { VoteKickModal, ActiveVoteKickBanner } from '../ludo/VoteKickModal';
import { EmotePicker } from '../../../components/emotes/EmotePicker';
import { FloatingEmoteLayer } from '../../../components/emotes/FloatingEmoteLayer';
import { soundManager } from '../../../components/audio/SoundManager';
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

    if (newestLog.type === 'buy' || newestLog.type === 'build') {
      soundManager.playBuildHouse();
    } else if (newestLog.type === 'card') {
      soundManager.playCardDraw();
    } else if (newestLog.type === 'bankrupt') {
      addToast(newestLog.text, 'warning');
    } else if (newestLog.type === 'trade' && mono.pendingTrade?.toPlayerId === playerId) {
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
        <span className="font-bold text-sm">Menyiapkan Papan Monopoli Nusantara...</span>
      </div>
    );
  }

  const monoState = gameState as MonopolyGameState;
  const isMyTurn = monoState.currentTurnPlayerId === playerId;
  const myPlayer = monoState.players[playerId];
  const currentTurnPlayer = monoState.players[monoState.currentTurnPlayerId];
  const pendingTile =
    monoState.pendingTileIndex !== null ? MONOPOLY_BOARD_TILES[monoState.pendingTileIndex] : null;
  const pendingGroupColor = pendingTile?.group ? MONOPOLY_GROUP_META[pendingTile.group].hex : '#0ea5e9';
  const canAffordPending = Boolean(pendingTile?.price && myPlayer && myPlayer.cash >= pendingTile.price);

  return (
    <div className="min-h-screen w-full bg-slate-950 text-white flex flex-col items-center justify-between p-2 sm:p-4 pb-6 overflow-x-hidden relative select-none">
      {/* Ambient Emerald & Gold Glow */}
      <div className="absolute top-1/4 -left-32 w-80 h-80 bg-emerald-600/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/4 -right-32 w-80 h-80 bg-amber-500/12 rounded-full blur-3xl pointer-events-none" />

      {/* 1. TOP HEADER */}
      <header className="w-full max-w-6xl flex items-center justify-between px-3 py-2 rounded-2xl bg-surface/85 backdrop-blur-md border border-slate-700/60 shadow-lg z-20 mb-2">
        <div className="flex items-center gap-2">
          <span className="text-xl sm:text-2xl">🎩</span>
          <div>
            <h3 className="text-xs sm:text-sm font-black text-white leading-tight">
              Monopoli Nusantara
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
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-[11px] font-black transition-colors cursor-pointer"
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
      <MonopolyTurnHUD gameState={monoState} myPlayerId={playerId} />

      <div className="w-full max-w-6xl z-20 mb-2">
        <ActiveVoteKickBanner />
      </div>

      {/* 3. MAIN ARENA (BOARD + CONTROL SIDEBAR) */}
      <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-4 items-start z-10 flex-1">
        {/* Left/Center: 2.5D Monopoly Board */}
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
            💡 Klik petak di papan untuk melihat detail harga sewa, rumah, dan gadai.
          </p>
        </div>

        {/* Right: Turn Action Dock, Cards, Auction, Logs */}
        <div className="lg:col-span-5 flex flex-col gap-3">
          {/* Status Banner */}
          <div className="p-3 rounded-2xl bg-surface/90 border border-slate-700/70 shadow-lg">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-xs font-black uppercase tracking-wider text-amber-400">
                {isMyTurn ? '🔥 Giliran Anda!' : `⏳ Giliran ${currentTurnPlayer?.nickname || 'Pemain'}`}
              </span>
              {myPlayer && !myPlayer.isBankrupt && (
                <span className="text-[11px] font-bold text-slate-300">
                  Kekayaan: <strong className="text-emerald-400">${myPlayer.netWorth}</strong>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-200 leading-relaxed font-semibold">
              {monoState.lastMoveNotice}
            </p>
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

          {/* Last Drawn Card Highlight */}
          {monoState.lastCard && (
            <div
              className={`p-3 rounded-2xl border shadow-lg ${
                monoState.lastCard.deck === 'chance'
                  ? 'bg-orange-950/50 border-orange-500/50'
                  : 'bg-sky-950/50 border-sky-500/50'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-black text-white mb-0.5">
                <span>{monoState.lastCard.deck === 'chance' ? '❓ KARTU KESEMPATAN' : '📦 KARTU DANA UMUM'}</span>
              </div>
              <h4 className="text-sm font-black text-amber-300">{monoState.lastCard.title}</h4>
              <p className="text-xs text-slate-200 mt-0.5">{monoState.lastCard.description}</p>
            </div>
          )}

          {/* Turn Action Controls */}
          <div className="p-3.5 rounded-2xl bg-surface/90 border border-slate-700/70 shadow-xl flex flex-col gap-3">
            <MonopolyDice
              dice={monoState.dice}
              canRoll={monoState.phase === 'roll'}
              isMyTurn={isMyTurn}
              turnColor={monoState.currentTurnColor}
              turnTimeRemaining={monoState.turnTimeRemaining}
              isBusy={isAnimatingBoard}
              onRoll={() => sendAction({ action: 'roll-dice' })}
              label={myPlayer?.inJail && monoState.phase === 'roll' ? 'Lempar (Cari Kembar)' : undefined}
            />

            {/* Jail Quick Actions */}
            {isMyTurn && monoState.phase === 'roll' && myPlayer?.inJail && !isAnimatingBoard && (
              <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-800">
                <button
                  type="button"
                  disabled={myPlayer.cash < 50}
                  onClick={() => sendAction({ action: 'pay-jail-bail' })}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-black cursor-pointer ${
                    myPlayer.cash >= 50
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  💵 Bayar Jaminan $50
                </button>
                {myPlayer.jailFreeCards > 0 && (
                  <button
                    type="button"
                    onClick={() => sendAction({ action: 'use-jail-card' })}
                    className="flex-1 py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer"
                  >
                    🎫 Pakai Kartu Bebas
                  </button>
                )}
              </div>
            )}

            {/* Buy or Auction Prompt */}
            {isMyTurn && monoState.phase === 'buy_decision' && pendingTile && !isAnimatingBoard && (
              <div className="p-3 rounded-xl bg-slate-900 border border-amber-500/40 flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-7 rounded"
                      style={{ backgroundColor: pendingGroupColor }}
                    />
                    <div>
                      <h4 className="text-xs sm:text-sm font-black text-white">{pendingTile.name}</h4>
                      <span className="text-[11px] text-emerald-400 font-bold">Harga: ${pendingTile.price}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedTileIndex(pendingTile.index)}
                    className="text-[10px] font-bold text-sky-400 hover:underline cursor-pointer"
                  >
                    Detail Sewa
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!canAffordPending}
                    onClick={() => sendAction({ action: 'buy-property' })}
                    className={`py-2 px-3 rounded-xl text-xs font-black cursor-pointer ${
                      canAffordPending
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    💰 Beli (${pendingTile.price})
                  </button>
                  <button
                    type="button"
                    onClick={() => sendAction({ action: 'start-auction' })}
                    className="py-2 px-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-black cursor-pointer"
                  >
                    🔨 Lelang
                  </button>
                </div>
              </div>
            )}

            {/* Debt Resolution Panel */}
            {isMyTurn && monoState.phase === 'debt_resolution' && monoState.debt && !isAnimatingBoard && (
              <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/60 flex flex-col gap-2">
                <div className="flex items-center gap-2 text-rose-300 text-xs font-black">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Hutang Wajib: ${monoState.debt.amount} ({monoState.debt.reason})</span>
                </div>
                <p className="text-[11px] text-slate-300">
                  Uang tunai Anda (${myPlayer?.cash || 0}) belum cukup. Jual rumah atau gadaikan properti dulu, lalu lunasi!
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!myPlayer || myPlayer.cash < monoState.debt.amount}
                    onClick={() => sendAction({ action: 'pay-debt' })}
                    className={`py-2 px-3 rounded-xl text-xs font-black cursor-pointer ${
                      myPlayer && myPlayer.cash >= monoState.debt.amount
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    💸 Bayar ${monoState.debt.amount}
                  </button>
                  <button
                    type="button"
                    onClick={() => sendAction({ action: 'declare-bankruptcy' })}
                    className="py-2 px-3 rounded-xl bg-rose-700 hover:bg-rose-600 text-white text-xs font-black cursor-pointer"
                  >
                    🏳️ Nyatakan Bangkrut
                  </button>
                </div>
              </div>
            )}

            {/* Management, Trade & End Turn Buttons */}
            {myPlayer && !myPlayer.isBankrupt && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 border-t border-slate-800">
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
                    className="col-span-2 sm:col-span-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black shadow-lg shadow-indigo-500/20 cursor-pointer"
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
