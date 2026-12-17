'use client';

import React, { useEffect, useState } from 'react';
import { useGameStore } from '../../stores/useGameStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { useSocket, getGlobalSocket } from '../../hooks/useSocket';
import { globalPollingSocket } from '../../lib/polling-socket';
import { joinRoomResilient } from '../../lib/room-join-helper';
import { LobbyView } from '../lobby/LobbyView';
import { PanjatPinangView } from '../games/panjat-pinang/PanjatPinangView';
import { LudoView } from '../games/ludo/LudoView';
import { SnakeLadderView } from '../games/snake-ladder/SnakeLadderView';
import { UnoView } from '../games/uno/UnoView';
import { MonopolyView } from '../games/monopoli/MonopolyView';
import { CarromView } from '../games/carrom/CarromView';
import { ImpostorDesaView } from '../games/impostor-desa/ImpostorDesaView';
import { HiddenTeamView } from '../games/hidden-team/HiddenTeamView';
import { Button } from '../../components/ui/Button';
import { AvatarSelector } from '../../components/ui/AvatarSelector';
import { GameHouseLogo } from '../../components/branding/GameHouseLogo';
import { ToastContainer } from '../../components/ui/ToastContainer';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { GameObjectProp, NusantaraSkyBackdrop } from '../../components/design/DesignAssets';
import { soundManager } from '../../components/audio/SoundManager';
import { ArrowLeft, LogIn } from 'lucide-react';
import Link from 'next/link';

interface RoomContainerProps {
  roomCode: string;
}

export const RoomContainer: React.FC<RoomContainerProps> = ({ roomCode }) => {
  const socket = useSocket();
  const { room, playerId, setPlayerId, setRoom, addToast } = useGameStore();
  const { nickname, avatar, setNickname, setAvatar } = useSettingsStore();

  const [isJoining, setIsJoining] = useState(false);

  // Clean code without symbols
  const cleanCode = (roomCode || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();

  // If already in this room, proceed directly
  const isInThisRoom = room && (room.code === cleanCode || room.code === roomCode);

  // Auto-play BGM in room
  useEffect(() => {
    soundManager.playLobbyBGM();
  }, []);

  // Check if player can auto-reconnect upon page refresh
  useEffect(() => {
    if (isInThisRoom || !cleanCode || !playerId) return;

    let isMounted = true;
    const attemptAutoReconnect = async () => {
      // 1. Try Socket.IO rejoin first when connected to standalone server
      if (socket && socket.connected && socket !== (globalPollingSocket as any)) {
        const { res } = await joinRoomResilient({
          roomCode: cleanCode,
          nickname: (nickname || 'Player').trim(),
          avatar,
          playerId,
          preferredSocket: socket,
        });
        if (isMounted && res?.success && res.room) {
          setRoom(res.room);
          const pid = res.playerId || playerId;
          if (res.playerId) setPlayerId(res.playerId);
          const joinedMe = res.room.players?.find((p: any) => p.id === pid);
          if (joinedMe?.avatar && joinedMe.avatar !== avatar) {
            setAvatar(joinedMe.avatar);
          }
          return;
        }
      }

      // 2. Fallback to Next.js API / MySQL if Socket.IO is not yet connected or room is in DB
      try {
        const res = await fetch(`/api/rooms/${cleanCode}?playerId=${playerId}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (isMounted && data.success && data.room) {
          const isPlayerInRoom = data.room.players?.some((p: any) => p.id === playerId);
          if (isPlayerInRoom) {
            setRoom(data.room);
            if (data.gameState) {
              useGameStore.getState().setGameState(data.gameState);
            }
            if (globalPollingSocket.setContext) {
              globalPollingSocket.setContext(cleanCode, playerId);
            }
          }
        }
      } catch {
        // Silent fallback - user can click "Masuk ke Room"
      }
    };

    attemptAutoReconnect();
    return () => {
      isMounted = false;
    };
  }, [cleanCode, isInThisRoom, playerId, setRoom, setPlayerId, socket, socket?.connected, nickname, avatar]);

  const handleJoinDirectly = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (!nickname.trim() || nickname.length < 2) {
      addToast('Please enter a nickname with at least 2 characters.', 'error');
      return;
    }

    const candidateSocket = socket?.connected ? socket : getGlobalSocket();

    setIsJoining(true);
    const { res, usedSocket } = await joinRoomResilient({
      roomCode: cleanCode,
      nickname: nickname.trim(),
      avatar,
      playerId,
      preferredSocket: candidateSocket,
    });
    setIsJoining(false);

    if (res.success && res.room) {
      setRoom(res.room);
      const pid = res.playerId || playerId;
      if (res.playerId) {
        setPlayerId(res.playerId);
      }
      const joinedMe = res.room.players?.find(
        (p: any) => p.socketId === usedSocket?.id || p.id === pid
      );
      if (joinedMe?.avatar && joinedMe.avatar !== avatar) {
        setAvatar(joinedMe.avatar);
        addToast('Karakter disesuaikan agar berbeda dari pemain lain di room!', 'info');
      }
      if (usedSocket === (globalPollingSocket as any) && globalPollingSocket.setContext) {
        globalPollingSocket.setContext(res.room.code, res.playerId || playerId);
      }
    } else {
      addToast(res.error || `Room ${cleanCode} not found. Please verify the 5-digit room code.`, 'error');
    }
  };

  // If not yet in room, show the playful Join form
  if (!isInThisRoom) {
    return (
      <div className="min-h-screen bg-[#EAF3FF] text-[#26324A] flex flex-col items-center justify-center p-3 sm:p-4 py-8 sm:py-10 relative overflow-x-clip">
        <NusantaraSkyBackdrop className="absolute inset-0" />

        <div className="w-full max-w-lg bg-white border-2 border-[#C7D8F4] rounded-3xl p-4 sm:p-8 shadow-[0_20px_50px_-12px_rgba(38,50,74,0.22),0_6px_0_0_#D5E3FA] z-10 text-center relative">
          <div className="flex items-center justify-between gap-2 mb-4 sm:mb-5">
            <GameHouseLogo size="sm" tone="playful" />
            <GameObjectProp kind="dice" alt="" size={34} className="sm:w-[42px] sm:h-[42px]" />
          </div>

          <div className="flex flex-col items-center mb-5">
            <StatusBadge tone="orange" className="mb-2">
              Undangan Party Room
            </StatusBadge>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#26324A] tracking-tight">
              Gabung ke Room
            </h2>
            <div className="mt-2 inline-flex items-center gap-2 px-4 py-1.5 rounded-2xl bg-[#FFF3E6] border-2 border-[#FFD3AC]">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#566582]">
                Kode:
              </span>
              <span className="text-[#D46000] font-mono font-black text-xl tracking-widest">
                {cleanCode}
              </span>
            </div>
          </div>

          <form onSubmit={handleJoinDirectly} className="flex flex-col gap-4 text-left">
            <div>
              <label className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-[#566582] block mb-1.5">
                Nickname Kamu
              </label>
              <input
                type="text"
                required
                maxLength={18}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Masukkan nama..."
                className="w-full px-4 py-2.5 sm:py-3 bg-[#F3F7FE] border-2 border-[#C7D8F4] rounded-2xl text-[#26324A] font-bold placeholder-[#9BB0D1] focus:outline-none focus:border-[#287BFA] focus:bg-white transition-colors"
              />
            </div>

            <div>
              <label className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-[#566582] block mb-2">
                Pilih Karakter
              </label>
              <AvatarSelector selected={avatar} onSelect={setAvatar} tone="playful" />
            </div>

            <Button
              type="submit"
              tone="playful"
              variant="orange"
              size="lg"
              isLoading={isJoining}
              className="w-full mt-2 py-3"
              icon={<LogIn className="w-5 h-5" />}
            >
              Masuk ke Room
            </Button>
          </form>

          <div className="mt-5 pt-4 border-t-2 border-[#EAF3FF]">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#566582] hover:text-[#287BFA] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Beranda GameHouse
            </Link>
          </div>
        </div>

        <ToastContainer />
      </div>
    );
  }

  // If in game, render Arena based on selected game
  if (room.status === 'in-game' || room.status === 'countdown' || room.status === 'finished') {
    if (room.settings.gameId === 'carrom') {
      return <><CarromView /><ToastContainer /></>;
    }
    if (room.settings.gameId === 'hidden-team') {
      return (
        <>
          <HiddenTeamView />
          <ToastContainer />
        </>
      );
    }
    if (room.settings.gameId === 'impostor-desa') {
      return (
        <>
          <ImpostorDesaView />
          <ToastContainer />
        </>
      );
    }
    if (room.settings.gameId === 'ludo') {
      return (
        <>
          <LudoView />
          <ToastContainer />
        </>
      );
    }
    if (room.settings.gameId === 'snake-ladder') {
      return (
        <>
          <SnakeLadderView />
          <ToastContainer />
        </>
      );
    }
    if (room.settings.gameId === 'uno') {
      return (
        <>
          <UnoView />
          <ToastContainer />
        </>
      );
    }
    if (room.settings.gameId === 'monopoli') {
      return (
        <>
          <MonopolyView />
          <ToastContainer />
        </>
      );
    }
    return (
      <>
        <PanjatPinangView />
        <ToastContainer />
      </>
    );
  }

  // Otherwise in Lobby
  return (
    <>
      <LobbyView />
      <ToastContainer />
    </>
  );
};
