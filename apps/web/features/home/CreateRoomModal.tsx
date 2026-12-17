'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { AvatarSelector } from '../../components/ui/AvatarSelector';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { useGameStore } from '../../stores/useGameStore';
import { getGlobalSocket } from '../../hooks/useSocket';
import { createRoomResilient } from '../../lib/room-join-helper';
import { GameId, GameMode } from '@gamehouse/shared';
import { Sparkles, Users, Flame, Clock } from 'lucide-react';

interface CreateRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialGameId?: GameId;
  initialAutoFillBots?: boolean;
}

export const CreateRoomModal: React.FC<CreateRoomModalProps> = ({
  isOpen,
  onClose,
  initialGameId,
  initialAutoFillBots = false,
}) => {
  const router = useRouter();
  const { nickname, avatar, setNickname, setAvatar } = useSettingsStore();
  const { socket, setRoom, setPlayerId, playerId, addToast } = useGameStore();

  const [selectedGame, setSelectedGame] = useState<GameId>(
    initialGameId === 'uno'
      ? 'uno'
      : initialGameId === 'monopoli'
      ? 'monopoli'
      : initialGameId === 'snake-ladder'
      ? 'snake-ladder'
      : initialGameId === 'carrom'
      ? 'carrom'
      : 'ludo'
  );
  const [roomName, setRoomName] = useState(`${nickname}'s Party`);
  const [gameMode, setGameMode] = useState<GameMode>('classic');
  const [maxPlayers, setMaxPlayers] = useState<number>(4);
  const [autoFillBots, setAutoFillBots] = useState<boolean>(initialAutoFillBots);
  const [isLoading, setIsLoading] = useState(false);

  // Sync selected game whenever modal opens (only playable games allowed)
  React.useEffect(() => {
    if (isOpen) {
      if (initialAutoFillBots) {
        setAutoFillBots(true);
      }
      const nextGame: GameId =
        initialGameId === 'panjat-pinang'
          ? 'panjat-pinang'
          : initialGameId === 'uno'
          ? 'uno'
          : initialGameId === 'monopoli'
          ? 'monopoli'
          : initialGameId === 'snake-ladder'
          ? 'snake-ladder'
          : initialGameId === 'carrom'
          ? 'carrom'
          : 'ludo';
      setSelectedGame(nextGame);
      setMaxPlayers(nextGame === 'uno' ? 6 : 4);
      setGameMode(
        nextGame === 'panjat-pinang'
          ? 'classic-race'
          : nextGame === 'uno'
          ? 'uno-classic'
          : nextGame === 'monopoli'
          ? 'monopoli-klasik'
          : nextGame === 'snake-ladder'
          ? 'snake-classic'
          : nextGame === 'carrom'
          ? 'carrom-doubles'
          : 'classic'
      );
      setRoomName(
        nextGame === 'panjat-pinang'
          ? `${nickname || 'Player'}'s Panjat Pinang`
          : nextGame === 'uno'
          ? `${nickname || 'Player'}'s UNO Party`
          : nextGame === 'monopoli'
          ? `${nickname || 'Player'}'s Monopoli`
          : nextGame === 'snake-ladder'
          ? `${nickname || 'Player'}'s Ular Tangga`
          : nextGame === 'carrom'
          ? `${nickname || 'Player'}'s Carrom Board`
          : `${nickname || 'Player'}'s Ludo Table`
      );
    }
  }, [isOpen, initialGameId, nickname]);

  const handleSelectGame = (gameId: GameId) => {
    if (gameId === 'impostor-desa' || gameId === 'hidden-team') {
      addToast('Game ini masih berstatus Coming Soon dan belum dapat dimainkan.', 'info');
      return;
    }
    setSelectedGame(gameId);
    setMaxPlayers(gameId === 'uno' ? 6 : 4);
    setGameMode(
      gameId === 'panjat-pinang'
        ? 'classic-race'
        : gameId === 'uno'
        ? 'uno-classic'
        : gameId === 'monopoli'
        ? 'monopoli-klasik'
        : gameId === 'snake-ladder'
        ? 'snake-classic'
        : gameId === 'carrom'
        ? (maxPlayers === 4 ? 'carrom-doubles' : maxPlayers === 5 ? 'carrom-ffa-5' : 'carrom-ffa-6')
        : 'classic'
    );
    setRoomName(
      gameId === 'panjat-pinang'
        ? `${nickname || 'Player'}'s Panjat Pinang`
        : gameId === 'uno'
        ? `${nickname || 'Player'}'s UNO Party`
        : gameId === 'monopoli'
        ? `${nickname || 'Player'}'s Monopoli`
        : gameId === 'snake-ladder'
        ? `${nickname || 'Player'}'s Ular Tangga`
        : gameId === 'carrom'
        ? `${nickname || 'Player'}'s Carrom Board`
        : `${nickname || 'Player'}'s Ludo Table`
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();

    if (
      selectedGame !== 'ludo' &&
      selectedGame !== 'snake-ladder' &&
      selectedGame !== 'uno' &&
      selectedGame !== 'monopoli' &&
      selectedGame !== 'carrom' &&
      selectedGame !== 'panjat-pinang'
    ) {
      addToast('Game yang dipilih masih berstatus Coming Soon.', 'error');
      return;
    }

    if (!nickname.trim() || nickname.length < 2) {
      addToast('Please enter a nickname with at least 2 characters.', 'error');
      return;
    }

    const candidateSocket = socket?.connected ? socket : getGlobalSocket();

    setIsLoading(true);
    const { res, usedSocket } = await createRoomResilient({
      payload: {
        nickname: nickname.trim(),
        avatar,
        roomName: roomName.trim() || (selectedGame === 'ludo' ? `${nickname}'s Ludo Table` : `${nickname}'s Arena`),
        gameId: selectedGame,
        gameMode,
        maxPlayers,
        playerId,
      },
      preferredSocket: candidateSocket,
    });
    setIsLoading(false);

    if (res.success && res.room) {
      setRoom(res.room);
      const hostPlayer = res.room.players?.find((p: any) => p.isHost);
      if (hostPlayer) {
        setPlayerId(hostPlayer.id);
      } else if (res.playerId) {
        setPlayerId(res.playerId);
      }
      if (autoFillBots) {
        usedSocket?.emit('room:fill-bots');
      }
      onClose();
      router.push(`/room/${res.room.code}`);
    } else {
      addToast(res.error || 'Failed to create room', 'error');
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Buat Party Room" tone="playful">
      <form onSubmit={handleCreate} className="flex flex-col gap-5">
        {/* Nickname & Avatar */}
        <div>
          <label className="text-xs font-extrabold uppercase tracking-wider text-[#566582] block mb-1.5">
            Nickname Kamu
          </label>
          <input
            type="text"
            required
            maxLength={18}
            value={nickname}
            onChange={(e) => {
              setNickname(e.target.value);
              setRoomName(`${e.target.value}'s Arena`);
            }}
            placeholder="Masukkan nickname..."
            className="w-full px-4 py-2.5 bg-[#F3F7FE] border-2 border-[#C7D8F4] rounded-2xl text-[#26324A] font-bold placeholder-[#9BB0D1] focus:outline-none focus:border-[#287BFA] focus:bg-white transition-colors"
          />
        </div>

        <div>
          <label className="text-xs font-extrabold uppercase tracking-wider text-[#566582] block mb-2">
            Pilih Karakter Andalan
          </label>
          <AvatarSelector selected={avatar} onSelect={setAvatar} tone="playful" />
        </div>

        {/* Game Selection */}
        <div className="space-y-2.5">
          <label className="text-xs font-extrabold uppercase tracking-wider text-[#566582] block">
            Pilih Permainan
          </label>

          {/* Row 1: Playable Games (2x2 balanced grid) */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleSelectGame('uno')}
              className={`p-2.5 rounded-2xl border-2 text-left transition-all flex items-center gap-2.5 min-w-0 cursor-pointer ${
                selectedGame === 'uno'
                  ? 'bg-[#FFEAF1] border-[#FF6B9A] shadow-[0_3px_0_0_#FF6B9A] text-[#26324A]'
                  : 'bg-[#F3F7FE] border-[#D5E3FA] text-[#566582] hover:border-[#287BFA] hover:bg-white'
              }`}
            >
              <div className="w-9 h-9 rounded-xl bg-white border border-[#FFC0D4] flex items-center justify-center text-xl shrink-0">
                🃏
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <h4 className="text-xs sm:text-sm font-black text-[#26324A] leading-tight truncate">UNO Party</h4>
                  <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full bg-[#E7F9F2] text-[#0E8F63] border border-[#A7EBCE] uppercase shrink-0">
                    Baru
                  </span>
                </div>
                <p className="text-[10px] font-bold text-[#7B8AA6] mt-0.5 truncate">4–10 Pemain</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleSelectGame('ludo')}
              className={`p-2.5 rounded-2xl border-2 text-left transition-all flex items-center gap-2.5 min-w-0 cursor-pointer ${
                selectedGame === 'ludo'
                  ? 'bg-[#EAF3FF] border-[#287BFA] shadow-[0_3px_0_0_#287BFA] text-[#26324A]'
                  : 'bg-[#F3F7FE] border-[#D5E3FA] text-[#566582] hover:border-[#287BFA] hover:bg-white'
              }`}
            >
              <div className="w-9 h-9 rounded-xl bg-white border border-[#B6CEF5] flex items-center justify-center text-xl shrink-0">
                🎲
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <h4 className="text-xs sm:text-sm font-black text-[#26324A] leading-tight truncate">Ludo Party</h4>
                  <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full bg-[#E7F9F2] text-[#0E8F63] border border-[#A7EBCE] uppercase shrink-0">
                    Siap
                  </span>
                </div>
                <p className="text-[10px] font-bold text-[#7B8AA6] mt-0.5 truncate">4 / 6 Board</p>
              </div>
            </button>

            <button type="button" onClick={() => handleSelectGame('carrom')}
              className={`p-2.5 rounded-2xl border-2 text-left transition-all flex items-center gap-2.5 min-w-0 cursor-pointer ${selectedGame === 'carrom' ? 'bg-[#FFF3E6] border-[#C47A3A] shadow-[0_3px_0_0_#C47A3A] text-[#26324A]' : 'bg-[#F3F7FE] border-[#D5E3FA] text-[#566582] hover:border-[#C47A3A] hover:bg-white'}`}>
              <div className="w-9 h-9 rounded-xl bg-white border border-[#E5C5A1] flex items-center justify-center text-xl shrink-0">🟤</div>
              <div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-1"><h4 className="text-xs sm:text-sm font-black text-[#26324A] leading-tight truncate">Carrom Board</h4><span className="text-[8px] font-black px-1.5 py-0.5 rounded-full bg-[#FFF3E6] text-[#A85D1D] border border-[#E5C5A1] uppercase shrink-0">Baru</span></div><p className="text-[10px] font-bold text-[#7B8AA6] mt-0.5 truncate">Flick striker · 4–6 Pemain</p></div>
            </button>

            <button
              type="button"
              onClick={() => handleSelectGame('snake-ladder')}
              className={`p-2.5 rounded-2xl border-2 text-left transition-all flex items-center gap-2.5 min-w-0 cursor-pointer ${
                selectedGame === 'snake-ladder'
                  ? 'bg-[#E7F9F2] border-[#20B981] shadow-[0_3px_0_0_#20B981] text-[#26324A]'
                  : 'bg-[#F3F7FE] border-[#D5E3FA] text-[#566582] hover:border-[#287BFA] hover:bg-white'
              }`}
            >
              <div className="w-9 h-9 rounded-xl bg-white border border-[#A7EBCE] flex items-center justify-center text-xl shrink-0">
                🐍
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <h4 className="text-xs sm:text-sm font-black text-[#26324A] leading-tight truncate">Ular Tangga</h4>
                  <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full bg-[#E7F9F2] text-[#0E8F63] border border-[#A7EBCE] uppercase shrink-0">
                    Siap
                  </span>
                </div>
                <p className="text-[10px] font-bold text-[#7B8AA6] mt-0.5 truncate">4 / 6 Board</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleSelectGame('monopoli')}
              className={`p-2.5 rounded-2xl border-2 text-left transition-all flex items-center gap-2.5 min-w-0 cursor-pointer ${
                selectedGame === 'monopoli'
                  ? 'bg-[#FFF3E6] border-[#FF8A26] shadow-[0_3px_0_0_#FF8A26] text-[#26324A]'
                  : 'bg-[#F3F7FE] border-[#D5E3FA] text-[#566582] hover:border-[#287BFA] hover:bg-white'
              }`}
            >
              <div className="w-9 h-9 rounded-xl bg-white border border-[#FFD3AC] flex items-center justify-center text-xl shrink-0">
                🎩
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <h4 className="text-xs sm:text-sm font-black text-[#26324A] leading-tight truncate">Monopoli</h4>
                  <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full bg-[#E7F9F2] text-[#0E8F63] border border-[#A7EBCE] uppercase shrink-0">
                    Baru
                  </span>
                </div>
                <p className="text-[10px] font-bold text-[#7B8AA6] mt-0.5 truncate">4–6 Pemain</p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => handleSelectGame('panjat-pinang')}
              className={`p-2.5 rounded-2xl border-2 text-left transition-all flex items-center gap-2.5 min-w-0 cursor-pointer ${
                selectedGame === 'panjat-pinang'
                  ? 'bg-[#FFF3E6] border-[#FF8A26] shadow-[0_3px_0_0_#FF8A26] text-[#26324A]'
                  : 'bg-[#F3F7FE] border-[#D5E3FA] text-[#566582] hover:border-[#287BFA] hover:bg-white'
              }`}
            >
              <div className="w-9 h-9 rounded-xl bg-white border border-[#FFD3AC] flex items-center justify-center text-xl shrink-0">
                🌴
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <h4 className="text-xs sm:text-sm font-black text-[#26324A] leading-tight truncate">Panjat Pinang</h4>
                  <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full bg-[#E7F9F2] text-[#0E8F63] border border-[#A7EBCE] uppercase shrink-0">
                    Siap
                  </span>
                </div>
                <p className="text-[10px] font-bold text-[#7B8AA6] mt-0.5 truncate">2–8 Pemain</p>
              </div>
            </button>
          </div>

          {/* Row 2: Coming Soon (2 balanced columns) */}
          <div className="grid grid-cols-2 gap-2">
            {[
              {
                id: 'impostor-desa' as GameId,
                emoji: '🌾',
                title: "I'amPostor",
                badge: 'Soon',
                badgeClass: 'bg-[#EAF3FF] text-[#1D64D8] border-[#B6CEF5]',
                tooltip: "Game I'amPostor segera hadir (Coming Soon)",
              },
              {
                id: 'hidden-team' as GameId,
                emoji: '🕵️',
                title: 'Hidden Team',
                badge: 'Soon',
                badgeClass: 'bg-[#F5EDFF] text-[#8B35E0] border-[#DFC4FE]',
                tooltip: 'Game Hidden Team segera hadir (Coming Soon)',
              },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                disabled
                onClick={() => handleSelectGame(item.id)}
                className="p-2 rounded-2xl border-2 text-left flex flex-col gap-1 opacity-60 cursor-not-allowed bg-[#F3F7FE] border-[#E1ECFC] text-[#7B8AA6] overflow-hidden min-w-0"
                title={item.tooltip}
              >
                <div className="flex items-center justify-between gap-1 w-full">
                  <span className="text-lg grayscale leading-none">{item.emoji}</span>
                  <span className={`text-[8px] font-black px-1.5 py-0.5 rounded-full border uppercase shrink-0 ${item.badgeClass}`}>
                    {item.badge}
                  </span>
                </div>
                <h4 className="text-[11px] font-extrabold leading-tight text-[#566582] truncate w-full">
                  {item.title}
                </h4>
              </button>
            ))}
          </div>
        </div>

        {/* Room Name */}
        <div>
          <label className="text-xs font-extrabold uppercase tracking-wider text-[#566582] block mb-1.5">
            Nama Room
          </label>
          <input
            type="text"
            maxLength={30}
            value={roomName}
            onChange={(e) => setRoomName(e.target.value)}
            placeholder="Nama Room..."
            className="w-full px-4 py-2.5 bg-[#F3F7FE] border-2 border-[#C7D8F4] rounded-2xl text-[#26324A] font-bold placeholder-[#9BB0D1] focus:outline-none focus:border-[#287BFA] focus:bg-white transition-colors"
          />
        </div>

        {/* Game Mode */}
        <div>
          <label className="text-xs font-extrabold uppercase tracking-wider text-[#566582] block mb-1.5">
            Mode Permainan
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {selectedGame === 'hidden-team' ? (
              [
                { id: 'hidden-team-5r', title: '5 Ronde (Standar)' },
                { id: 'hidden-team-4r', title: '4 Ronde (Cepat)' },
                { id: 'hidden-team-6r', title: '6 Ronde (Panjang)' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setGameMode(m.id as GameMode)}
                  className={`py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold transition-all cursor-pointer ${
                    gameMode === m.id
                      ? 'bg-[#FFEAF1] text-[#D63B6F] border-[#FF6B9A] shadow-[0_2px_0_0_#FF6B9A]'
                      : 'bg-[#F3F7FE] border-[#D5E3FA] text-[#566582] hover:text-[#26324A]'
                  }`}
                >
                  {m.title}
                </button>
              ))
            ) : selectedGame === 'impostor-desa' ? (
              [
                { id: 'impostor-classic', title: 'Tebak Impostor (Klasik)' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setGameMode(m.id as GameMode)}
                  className="py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold transition-all bg-[#E7F9F2] text-[#0E8F63] border-[#20B981]"
                >
                  {m.title}
                </button>
              ))
            ) : selectedGame === 'panjat-pinang' ? (
              [
                { id: 'classic-race', title: 'Classic Race' },
                { id: 'survival-climb', title: 'Survival' },
                { id: 'skill-battle', title: 'Skill Battle' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setGameMode(m.id as GameMode)}
                  className={`py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold transition-all cursor-pointer ${
                    gameMode === m.id
                      ? 'bg-[#FFF3E6] text-[#D46000] border-[#FF8A26]'
                      : 'bg-[#F3F7FE] text-[#566582] border-[#D5E3FA] hover:text-[#26324A]'
                  }`}
                >
                  {m.title}
                </button>
              ))
            ) : selectedGame === 'uno' ? (
              [
                { id: 'uno-classic', title: 'Klasik (Resmi)' },
                { id: 'uno-stack', title: 'Turbo Stack (+2/+4)' },
                { id: 'uno-chaos', title: 'Chaos 7-0' },
                { id: 'uno-tag-team', title: 'Tag Tim (2 Tim Genap)' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    const nextMode = m.id as GameMode;
                    setGameMode(nextMode);
                    if (nextMode === 'uno-tag-team') {
                      setMaxPlayers((prev) => {
                        const clamped = Math.min(10, Math.max(4, prev));
                        return clamped % 2 !== 0 ? (clamped < 10 ? clamped + 1 : 10) : clamped;
                      });
                    }
                  }}
                  className={`py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold transition-all cursor-pointer ${
                    gameMode === m.id
                      ? 'bg-[#FFEAF1] text-[#D63B6F] border-[#FF6B9A] shadow-[0_2px_0_0_#FF6B9A]'
                      : 'bg-[#F3F7FE] text-[#566582] border-[#D5E3FA] hover:text-[#26324A]'
                  }`}
                >
                  {m.title}
                </button>
              ))
            ) : selectedGame === 'monopoli' ? (
              [
                { id: 'monopoli-klasik', title: 'Klasik (Rp 1,5 Jt)' },
                { id: 'monopoli-cepat', title: 'Mode Cepat ⚡' },
                { id: 'monopoli-card-exclusive', title: 'Card Exclusive 🃏' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setGameMode(m.id as GameMode)}
                  className={`py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold transition-all cursor-pointer ${
                    gameMode === m.id
                      ? 'bg-[#FFF3E6] text-[#D46000] border-[#FF8A26] shadow-[0_2px_0_0_#FF8A26]'
                      : 'bg-[#F3F7FE] text-[#566582] border-[#D5E3FA] hover:text-[#26324A]'
                  }`}
                >
                  {m.title}
                </button>
              ))
            ) : selectedGame === 'carrom' ? (
              [
                { id: 'carrom-doubles', title: 'Classic Doubles · 4 pemain' },
                { id: 'carrom-ffa-5', title: 'FFA GameHouse · 5 pemain' },
                { id: 'carrom-ffa-6', title: 'FFA GameHouse · 6 pemain' },
              ].map((m) => (
                <button key={m.id} type="button" onClick={() => { setGameMode(m.id as GameMode); setMaxPlayers(m.id === 'carrom-ffa-5' ? 5 : m.id === 'carrom-ffa-6' ? 6 : 4); }} className={`py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold transition-all cursor-pointer ${gameMode === m.id ? 'bg-[#FFF3E6] text-[#A85D1D] border-[#C47A3A] shadow-[0_2px_0_0_#C47A3A]' : 'bg-[#F3F7FE] text-[#566582] border-[#D5E3FA] hover:text-[#26324A]'}`}>
                  {m.title}
                </button>
              ))
            ) : selectedGame === 'snake-ladder' ? (
              [
                { id: 'snake-classic', title: 'Klasik (Pantul 100)' },
                { id: 'snake-quick', title: 'Cepat (Santai)' },
                { id: 'snake-hard', title: 'Sulit (Ular Evolusi 🔥)' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setGameMode(m.id as GameMode)}
                  className={`py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold transition-all cursor-pointer ${
                    gameMode === m.id
                      ? 'bg-[#E7F9F2] text-[#0E8F63] border-[#20B981] shadow-[0_2px_0_0_#20B981]'
                      : 'bg-[#F3F7FE] text-[#566582] border-[#D5E3FA] hover:text-[#26324A]'
                  }`}
                >
                  {m.title}
                </button>
              ))
            ) : (
              [
                { id: 'classic', title: 'Classic (4 Bidak)' },
                { id: 'quick', title: 'Quick (2 Bidak Menang)' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setGameMode(m.id as GameMode)}
                  className={`py-2 px-2.5 rounded-xl border-2 text-xs font-extrabold transition-all cursor-pointer ${
                    gameMode === m.id
                      ? 'bg-[#EAF3FF] text-[#1D64D8] border-[#287BFA] shadow-[0_2px_0_0_#287BFA]'
                      : 'bg-[#F3F7FE] text-[#566582] border-[#D5E3FA] hover:text-[#26324A]'
                  }`}
                >
                  {m.title}
                </button>
              ))
            )}
          </div>
        </div>

        {/* Board Size / Max Players */}
        <div>
          <div className="flex justify-between items-center mb-1.5">
            <label className="text-xs font-extrabold uppercase tracking-wider text-[#566582]">
              {selectedGame === 'ludo'
                ? `Pilihan Board: ${maxPlayers > 4 ? '6 Board' : '4 Board'}`
                : `Kapasitas: ${maxPlayers} Pemain`}
            </label>
            <span className="text-xs font-bold text-[#7B8AA6]">
              {selectedGame === 'hidden-team'
                ? 'Tepat 6 Pemain Dewan'
                : selectedGame === 'uno'
                ? gameMode === 'uno-tag-team'
                  ? 'Genap: 4, 6, 8, atau 10 Pemain'
                  : '4 - 10 Pemain'
                : selectedGame === 'impostor-desa' || selectedGame === 'monopoli'
                ? '4 - 6 Pemain'
                : selectedGame === 'carrom'
                ? `${maxPlayers} Pemain · ${maxPlayers === 4 ? 'Doubles' : 'FFA GameHouse'}`
                : selectedGame === 'ludo'
                ? '4 atau 6 Board'
                : selectedGame === 'snake-ladder'
                ? '2 - 6 Pemain'
                : '2 - 8 Pemain'}
            </span>
          </div>
          {selectedGame === 'hidden-team' ? (
            <div className="p-2.5 rounded-2xl bg-[#F3F7FE] border-2 border-[#D5E3FA] text-xs font-bold text-[#566582] flex items-center justify-between">
              <span>🏛️ Kursi Dewan Tetap: <strong>6 Slot</strong></span>
              <span className="text-[10px] text-[#8B35E0] font-extrabold bg-[#F5EDFF] px-2 py-0.5 rounded-full border border-[#DFC4FE]">Fixed 6 Seats</span>
            </div>
          ) : selectedGame === 'ludo' ? (
            <div className="grid grid-cols-2 gap-2.5">
              {[
                {
                  size: 4,
                  title: '4 Board',
                  subtitle: 'Papan Klasik 4 Sudut (Maks. 4 Pemain)',
                  badge: 'Klasik',
                },
                {
                  size: 6,
                  title: '6 Board',
                  subtitle: 'Papan Heksagonal 6 Sudut (Maks. 6 Pemain)',
                  badge: 'Party',
                },
              ].map((opt) => {
                const active = (maxPlayers > 4 ? 6 : 4) === opt.size;
                return (
                  <button
                    key={opt.size}
                    type="button"
                    onClick={() => setMaxPlayers(opt.size)}
                    className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-[#EAF3FF] text-[#26324A] border-[#287BFA] shadow-[0_3px_0_0_#287BFA]'
                        : 'bg-[#F3F7FE] text-[#566582] border-[#D5E3FA] hover:border-[#287BFA]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <span className="text-xs sm:text-sm font-black">{opt.title}</span>
                      <span
                        className={`text-[9px] font-black px-1.5 py-0.5 rounded-full border uppercase ${
                          active
                            ? 'bg-[#287BFA] text-white border-[#1B64D8]'
                            : 'bg-white text-[#7B8AA6] border-[#D5E3FA]'
                        }`}
                      >
                        {opt.badge}
                      </span>
                    </div>
                    <span className="text-[10px] font-semibold text-[#566582] block leading-snug">
                      {opt.subtitle}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : selectedGame === 'carrom' ? (
            <div className="grid grid-cols-3 gap-2">
              {[4,5,6].map((size)=><button key={size} type="button" onClick={()=>{setMaxPlayers(size);setGameMode(size===4?'carrom-doubles':size===5?'carrom-ffa-5':'carrom-ffa-6')}} className={`p-3 rounded-2xl border-2 text-center font-black ${maxPlayers===size?'bg-[#FFF3E6] border-[#C47A3A] text-[#A85D1D]':'bg-[#F3F7FE] border-[#D5E3FA] text-[#566582]'}`}>{size}<span className="block text-[9px] mt-1">{size===4?'Doubles':'FFA'}</span></button>)}
            </div>
          ) : (
            <input
              type="range"
              min={selectedGame === 'impostor-desa' || selectedGame === 'uno' || selectedGame === 'monopoli' ? 4 : 2}
              max={
                selectedGame === 'uno'
                  ? 10
                  : selectedGame === 'impostor-desa' || selectedGame === 'snake-ladder' || selectedGame === 'monopoli'
                  ? 6
                  : 8
              }
              step={selectedGame === 'uno' && gameMode === 'uno-tag-team' ? 2 : 1}
              value={maxPlayers}
              onChange={(e) => {
                let nextVal = parseInt(e.target.value, 10);
                if (selectedGame === 'uno' && gameMode === 'uno-tag-team' && nextVal % 2 !== 0) {
                  nextVal = nextVal < 10 ? nextVal + 1 : 10;
                }
                setMaxPlayers(nextVal);
              }}
              className="w-full accent-[#287BFA] cursor-pointer"
            />
          )}
        </div>

        {/* Solo / Practice with Bots Toggle */}
        <div
          onClick={() => setAutoFillBots(!autoFillBots)}
          className={`p-3 rounded-2xl border-2 transition-all cursor-pointer flex items-center justify-between gap-3 ${
            autoFillBots
              ? 'bg-[#F5EDFF] border-[#A855F7] shadow-[0_3px_0_0_#A855F7]'
              : 'bg-[#F3F7FE] border-[#D5E3FA] hover:border-[#A855F7]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white border border-[#DFC4FE] flex items-center justify-center text-base shrink-0">
              🤖
            </div>
            <div>
              <span className="text-xs font-black text-[#26324A] block">
                Main Sendiri (Otomatis Isi Bot AI)
              </span>
              <span className="text-[10px] font-bold text-[#566582] block">
                Slot langsung diisi bot latihan agar bisa langsung bermain solo
              </span>
            </div>
          </div>
          <input
            type="checkbox"
            checked={autoFillBots}
            onChange={(e) => setAutoFillBots(e.target.checked)}
            className="w-4 h-4 accent-[#A855F7] rounded cursor-pointer shrink-0"
          />
        </div>

        {/* Create Button */}
        <Button
          type="submit"
          tone="playful"
          variant="orange"
          size="lg"
          isLoading={isLoading}
          icon={<Sparkles className="w-5 h-5" />}
          className="w-full mt-1"
        >
          Buat Room & Masuk Lobby
        </Button>
      </form>
    </Modal>
  );
};
