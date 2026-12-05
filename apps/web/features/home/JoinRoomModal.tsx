'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { AvatarSelector } from '../../components/ui/AvatarSelector';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { useGameStore } from '../../stores/useGameStore';
import { getGlobalSocket } from '../../hooks/useSocket';
import { globalPollingSocket } from '../../lib/polling-socket';
import { PublicRoomSummary, getGameMeta } from '../../shared';
import { LogIn, Users, Crown } from 'lucide-react';

interface JoinRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCode?: string;
  roomPreview?: PublicRoomSummary | null;
  onRoomUnavailable?: (code: string) => void;
}

export const JoinRoomModal: React.FC<JoinRoomModalProps> = ({
  isOpen,
  onClose,
  initialCode = '',
  roomPreview = null,
  onRoomUnavailable,
}) => {
  const router = useRouter();
  const { nickname, avatar, setNickname, setAvatar } = useSettingsStore();
  const { socket, setRoom, setPlayerId, playerId, addToast } = useGameStore();

  const [roomCode, setRoomCode] = useState(initialCode);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setRoomCode(initialCode || '');
      setIsLoading(false);
    }
  }, [isOpen, initialCode]);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();

    const cleanCode = roomCode.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (!cleanCode || cleanCode.length < 3) {
      addToast('Masukkan kode room 5 digit (contoh: 48291).', 'error');
      return;
    }

    if (!nickname.trim() || nickname.trim().length < 2) {
      addToast('Masukkan nickname minimal 2 karakter.', 'error');
      return;
    }

    const candidateSocket = socket?.connected ? socket : getGlobalSocket();
    const activeSocket =
      candidateSocket && candidateSocket.connected
        ? candidateSocket
        : (globalPollingSocket as any);

    setIsLoading(true);
    activeSocket.emit(
      'room:join',
      {
        roomCode: cleanCode,
        nickname: nickname.trim(),
        avatar,
        playerId,
      },
      (res: any) => {
        setIsLoading(false);
        if (res?.success && res?.room) {
          setRoom(res.room);
          const me = res.room.players?.find(
            (p: any) =>
              p.socketId === activeSocket.id ||
              p.id === (res.playerId || playerId)
          );
          if (me) {
            setPlayerId(me.id);
            if (me.avatar && me.avatar !== avatar) {
              setAvatar(me.avatar);
              addToast('Karakter disesuaikan agar berbeda dari pemain lain di room!', 'info');
            }
          } else if (res.playerId) {
            setPlayerId(res.playerId);
          }
          onClose();
          router.push(`/room/${res.room.code}`);
        } else {
          const errMsg = res?.error || 'Room tidak ditemukan. Periksa kembali kode room.';
          if (
            errMsg.toLowerCase().includes('not found') ||
            errMsg.toLowerCase().includes('tidak ditemukan')
          ) {
            onRoomUnavailable?.(cleanCode);
          }
          addToast(errMsg, 'error');
        }
      }
    );
  };

  const activePreview =
    roomPreview && roomPreview.code === roomCode.replace(/[^A-Za-z0-9]/g, '').toUpperCase()
      ? roomPreview
      : null;
  const previewMeta = activePreview ? getGameMeta(activePreview.gameId) : null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Masuk Party Room" tone="playful">
      <form onSubmit={handleJoin} className="flex flex-col gap-4 sm:gap-5">
        {activePreview && previewMeta && (
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#EAF3FF] border-2 border-[#B6CEF5]">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-2xl p-1.5 rounded-xl bg-white border border-[#D5E3FA] shadow-sm shrink-0">
                {previewMeta.emoji}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-black text-[#26324A] truncate">
                  {activePreview.name}
                </div>
                <div className="flex items-center gap-2 text-[10px] font-extrabold text-[#287BFA]">
                  <span>{previewMeta.title}</span>
                  {activePreview.hostNickname && (
                    <>
                      <span>•</span>
                      <span className="inline-flex items-center gap-0.5 text-[#D46000]">
                        <Crown className="w-2.5 h-2.5" /> {activePreview.hostNickname}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#E7F9F2] border border-[#A7EBCE] text-[#0E8F63] text-xs font-black shrink-0">
              <Users className="w-3.5 h-3.5" />
              {activePreview.playerCount}/{activePreview.maxPlayers}
            </span>
          </div>
        )}

        <div>
          <label className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-[#566582] block mb-1.5">
            Kode Room (5 Digit)
          </label>
          <input
            type="text"
            required
            maxLength={8}
            autoFocus={!initialCode}
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase())}
            placeholder="Contoh: 48291"
            className="w-full px-4 py-3 bg-[#F3F7FE] border-2 border-[#C7D8F4] rounded-2xl text-[#D46000] font-black tracking-widest text-2xl text-center placeholder-[#9BB0D1] focus:outline-none focus:border-[#287BFA] focus:bg-white transition-colors"
          />
          <span className="text-[11px] font-bold text-[#7B8AA6] mt-1 block text-center">
            {activePreview
              ? 'Kode room otomatis terisi dari daftar room aktif'
              : 'Masukkan 5 digit kode yang dibagikan temanmu'}
          </span>
        </div>

        <div>
          <label className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-[#566582] block mb-1.5">
            Nickname Kamu
          </label>
          <input
            type="text"
            required
            maxLength={18}
            autoFocus={Boolean(initialCode)}
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="Masukkan nama..."
            className="w-full px-4 py-2.5 bg-[#F3F7FE] border-2 border-[#C7D8F4] rounded-2xl text-[#26324A] font-bold placeholder-[#9BB0D1] focus:outline-none focus:border-[#287BFA] focus:bg-white transition-colors"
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
          variant="primary"
          size="lg"
          isLoading={isLoading}
          icon={<LogIn className="w-5 h-5" />}
          className="w-full mt-1 py-3"
        >
          Masuk ke Lobby Room
        </Button>
      </form>
    </Modal>
  );
};
