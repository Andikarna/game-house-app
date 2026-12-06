'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useGameStore } from '../../../stores/useGameStore';
import { PanjatPinangCanvas } from './PanjatPinangCanvas';
import { ClimberStatusHUD } from './ClimberStatusHUD';
import { SkillActionBar } from './SkillActionBar';
import { VirtualControls } from './VirtualControls';
import { GameSpectatorHUD } from './GameSpectatorHUD';
import { GameResultModal } from './GameResultModal';
import { GameStartIntroOverlay } from './GameStartIntroOverlay';
import { EmotePicker } from '../../../components/emotes/EmotePicker';
import { FloatingEmoteLayer } from '../../../components/emotes/FloatingEmoteLayer';
import { LudoChatBox } from '../ludo/LudoChatBox';
import { useKeyboardControls } from '../../../hooks/useKeyboardControls';
import { soundManager } from '../../../components/audio/SoundManager';
import { SkillType } from '@gamehouse/shared';

export const PanjatPinangView: React.FC = () => {
  const {
    socket,
    room,
    playerId,
    gameState,
    countdown,
    gameResults,
    setGameResults,
  } = useGameStore();

  const isHost = room?.hostId === playerId;
  const [showGo, setShowGo] = useState(false);
  const prevCountdownRef = useRef<number | null>(countdown);

  // Auto-start Indonesian 17 Agustus Party BGM during Panjat Pinang gameplay
  useEffect(() => {
    soundManager.playPanjatBGM();
  }, []);

  // Detect transition from countdown 1 -> 0 / started to blast "GO!"
  useEffect(() => {
    const prev = prevCountdownRef.current;
    if (prev === 1 && (countdown === null || countdown === 0)) {
      setShowGo(true);
      const timer = setTimeout(() => {
        setShowGo(false);
      }, 950);
      return () => clearTimeout(timer);
    }
    prevCountdownRef.current = countdown;
  }, [countdown]);

  const handleActivateSkill = useCallback((skill: SkillType) => {
    if (socket && socket.connected) {
      socket.emit('player:skill', skill);
    }
  }, [socket]);

  const { activeInputs, setInputKey } = useKeyboardControls(handleActivateSkill);

  const handlePlayAgain = () => {
    if (socket && socket.connected && isHost) {
      socket.emit('game:restart');
      setGameResults(null);
    }
  };

  const handleLeaveRoom = () => {
    if (socket && socket.connected) {
      socket.emit('room:leave');
      window.location.href = '/';
    }
  };

  if (!gameState || gameState.gameId !== 'panjat-pinang' || !gameState.climbers) {
    return (
      <div className="relative w-full h-screen overflow-hidden bg-[#EAF3FF] flex flex-col items-center justify-center text-[#26324A] gap-3 select-none">
        <div className="w-12 h-12 border-4 border-[#FFD3AC] border-t-[#FF8A26] rounded-full animate-spin" />
        <span className="font-black text-sm text-[#26324A]">Menyiapkan Arena Panjat Pinang...</span>

        {/* Modern High-Resolution Game Start / Countdown Intro */}
        <GameStartIntroOverlay
          countdown={countdown}
          showGo={showGo}
          room={room}
          gameState={gameState}
          myPlayerId={playerId}
        />
      </div>
    );
  }

  const myClimber = gameState.climbers?.[playerId];

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#EAF3FF] touch-control">
      {/* 2D Canvas Scene */}
      <PanjatPinangCanvas gameState={gameState} myPlayerId={playerId} />

      {/* Top Spectator HUD: Timer, Mode, Live Rankings & Minimap */}
      <GameSpectatorHUD gameState={gameState} />

      {/* Dynamic Arena Event Banner (Event Heboh 17-an) */}
      {gameState.activeEvent && gameState.activeEvent.type !== 'none' && (
        <div className="absolute top-14 sm:top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-none animate-bounce">
          <div
            className={`px-3.5 sm:px-5 py-1.5 rounded-full border-2 shadow-[0_4px_0_0_rgba(38,50,74,0.12)] flex items-center gap-2 text-[11px] sm:text-xs font-black tracking-wide ${
              gameState.activeEvent.type === 'angin_kencang'
                ? 'bg-[#EAF3FF]/95 border-[#287BFA] text-[#1D64D8]'
                : gameState.activeEvent.type === 'oli_tumpah'
                ? 'bg-[#FFF3E6]/95 border-[#FF8A26] text-[#D46000]'
                : 'bg-[#FFEAF1]/95 border-[#FF6B9A] text-[#D63B6F]'
            }`}
          >
            <span>{gameState.activeEvent.label}</span>
            <span className="hidden sm:inline text-[#26324A]/80 font-bold">
              {gameState.activeEvent.description}
            </span>
            <span className="px-1.5 py-0.5 rounded-full bg-white/90 text-[#26324A] border border-current/20 text-[10px] font-mono font-black">
              {Math.ceil(gameState.activeEvent.remainingSeconds)}s
            </span>
          </div>
        </div>
      )}

      {/* Mobile Top Status Card (Ultra-compact 30px HUD strip on mobile, leaving minimap open at right) */}
      {myClimber && (
        <div className="sm:hidden absolute top-12 left-2 right-14 z-20 pointer-events-none">
          <ClimberStatusHUD climber={myClimber} compact />
        </div>
      )}

      {/* ================= BOTTOM IN-GAME CONTROLS (ELEVATED FOR MOBILE SCREENS) ================= */}
      <div className="absolute bottom-6 sm:bottom-0 inset-x-0 z-20 pointer-events-none">
        {/* MOBILE CONTROLS (D-Pad on left thumb, Action & Skills on right thumb) */}
        {myClimber ? (
          <div className="sm:hidden w-full">
            <VirtualControls
              inputState={activeInputs}
              setInputKey={setInputKey}
              climber={myClimber}
              onActivateSkill={handleActivateSkill}
            />
          </div>
        ) : (
          <div className="sm:hidden w-full text-center pb-2 pointer-events-auto">
            <span className="inline-block bg-slate-900/80 backdrop-blur-md px-3 py-1.5 rounded-full border border-slate-700/60 text-xs font-bold text-slate-400 shadow-lg">
              Mode Penonton (Spectating)
            </span>
          </div>
        )}

        {/* DESKTOP HUD (Status card on left + 6 Skill Action Bar on right) */}
        {myClimber ? (
          <div className="hidden sm:flex items-end justify-between gap-4 max-w-5xl mx-auto px-6 pb-6 pointer-events-auto">
            {/* Climber Stats */}
            <div className="w-80">
              <ClimberStatusHUD climber={myClimber} />
            </div>

            {/* 6 Skills Action Bar */}
            <SkillActionBar climber={myClimber} onActivateSkill={handleActivateSkill} />
          </div>
        ) : (
          <div className="hidden sm:flex items-center justify-center pb-6 pointer-events-auto">
            <span className="bg-slate-900/80 backdrop-blur-md px-4 py-2 rounded-xl border border-slate-700/60 text-sm font-bold text-slate-400 shadow-xl">
              Mode Penonton (Spectating)
            </span>
          </div>
        )}
      </div>

      {/* Modern High-Resolution Game Start / Countdown Intro */}
      <GameStartIntroOverlay
        countdown={countdown}
        showGo={showGo}
        room={room}
        gameState={gameState}
        myPlayerId={playerId}
      />

      {/* Floating Animated Emote Broadcast Layer */}
      <FloatingEmoteLayer />

      {/* In-Game Emote & Quick Chat Controls */}
      <EmotePicker buttonPosition="social-dock" />
      <LudoChatBox />

      {/* Match Result Screen */}
      {gameResults && (
        <GameResultModal
          results={gameResults}
          isHost={isHost}
          onPlayAgain={handlePlayAgain}
          onLeaveRoom={handleLeaveRoom}
        />
      )}
    </div>
  );
};
