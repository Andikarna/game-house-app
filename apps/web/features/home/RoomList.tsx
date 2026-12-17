'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ClimberAvatarIcon } from '../../components/ui/AvatarSelector';
import { GameObjectProp } from '../../components/design/DesignAssets';
import { lobbyRealtime } from '../../lib/lobby-realtime';
import { PublicRoomSummary, getGameMeta, GameId } from '../../shared';
import {
  Users,
  RefreshCw,
  Search,
  LogIn,
  Plus,
  Crown,
  ChevronLeft,
  ChevronRight,
  Radio,
  Gamepad2,
} from 'lucide-react';

interface RoomListProps {
  onCreateRoom: () => void;
  onJoinRoom: (room: PublicRoomSummary) => void;
  removedCode?: string | null;
}

const ROOMS_PER_PAGE = 6;

const GAME_MODE_LABELS: Record<string, string> = {
  classic: 'Klasik',
  quick: 'Cepat',
  'uno-classic': 'UNO Klasik',
  'uno-stack': 'UNO Stack',
  'uno-chaos': 'UNO Chaos',
  'uno-tag-team': 'UNO Tag Tim',
  'monopoli-klasik': 'Monopoli Klasik',
  'monopoli-cepat': 'Monopoli Cepat',
  'monopoli-card-exclusive': 'Monopoli Card Exclusive',
  'snake-classic': 'Ular Tangga Klasik',
  'snake-quick': 'Ular Tangga Cepat',
  'snake-hard': 'Ular Tangga Hard',
};

const GAME_FILTERS: { id: 'all' | GameId; label: string; emoji: string }[] = [
  { id: 'all', label: 'Semua Room', emoji: '🌐' },
  { id: 'uno', label: 'UNO', emoji: '🃏' },
  { id: 'monopoli', label: 'Monopoli', emoji: '🎩' },
  { id: 'ludo', label: 'Ludo', emoji: '🎲' },
  { id: 'snake-ladder', label: 'Ular Tangga', emoji: '🐍' },
];

function timeAgo(ts: number): string {
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'baru dibuat';
  if (mins < 60) return `${mins} mnt lalu`;
  const hours = Math.floor(mins / 60);
  return `${hours} jam lalu`;
}

function getStandaloneServerUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const configured = process.env.NEXT_PUBLIC_GAME_SERVER_URL;
  if (configured) return configured;
  const hostname = window.location.hostname;
  const isLocal =
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname.startsWith('192.168.') ||
    hostname.startsWith('10.') ||
    hostname.startsWith('172.') ||
    hostname.endsWith('.local');
  return isLocal ? `http://${hostname || 'localhost'}:4000` : null;
}

export const RoomList: React.FC<RoomListProps> = ({
  onCreateRoom,
  onJoinRoom,
  removedCode,
}) => {
  const [rooms, setRooms] = useState<PublicRoomSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [gameFilter, setGameFilter] = useState<'all' | GameId>('all');
  const [page, setPage] = useState(0);

  const fetchRooms = useCallback(async (silent = false) => {
    if (!silent) setIsRefreshing(true);
    try {
      const merged = new Map<string, PublicRoomSummary>();

      const apiPromise = fetch('/api/rooms', { cache: 'no-store' })
        .then(async (res) => (res.ok ? res.json() : null))
        .catch(() => null);

      const standaloneUrl = getStandaloneServerUrl();
      const standalonePromise = standaloneUrl
        ? (() => {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 1200);
            return fetch(`${standaloneUrl}/api/rooms`, {
              cache: 'no-store',
              signal: controller.signal,
            })
              .then(async (res) => (res.ok ? res.json() : null))
              .catch(() => null)
              .finally(() => clearTimeout(timer));
          })()
        : Promise.resolve(null);

      const [apiData, standaloneData] = await Promise.all([apiPromise, standalonePromise]);

      const isBotOnlyRoom = (r: PublicRoomSummary): boolean => {
        if (!Array.isArray(r.playersPreview) || r.playersPreview.length === 0) return false;
        return r.playersPreview.every((p) => Boolean(p.isBot));
      };

      if (apiData?.success && Array.isArray(apiData.rooms)) {
        for (const r of apiData.rooms as PublicRoomSummary[]) {
          if (r?.code && !isBotOnlyRoom(r)) merged.set(r.code, r);
        }
      }
      if (standaloneData?.success && Array.isArray(standaloneData.rooms)) {
        for (const r of standaloneData.rooms as PublicRoomSummary[]) {
          if (r?.code && !merged.has(r.code) && !isBotOnlyRoom(r)) merged.set(r.code, r);
        }
      }

      if (!apiData?.success && !standaloneData?.success) {
        setFetchError('Tidak dapat memuat daftar room saat ini.');
      } else {
        const list = Array.from(merged.values()).sort(
          (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
        );
        setRooms(list);
        setFetchError(null);
      }
    } catch {
      setFetchError('Tidak dapat terhubung ke server room.');
    } finally {
      setIsLoading(false);
      if (!silent) setTimeout(() => setIsRefreshing(false), 300);
    }
  }, []);

  useEffect(() => {
    fetchRooms(true);
    const interval = setInterval(() => fetchRooms(true), 5000);
    const unsub = lobbyRealtime?.subscribe((evt) => {
      if (evt.type === 'room:deleted') {
        setRooms((prev) => prev.filter((r) => r.code !== evt.room.code));
      } else {
        fetchRooms(true);
      }
    });
    return () => {
      clearInterval(interval);
      unsub?.();
    };
  }, [fetchRooms]);

  useEffect(() => {
    if (removedCode) {
      setRooms((prev) => prev.filter((r) => r.code !== removedCode));
    }
  }, [removedCode]);

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rooms.filter((r) => {
      if (gameFilter !== 'all' && r.gameId !== gameFilter) return false;
      if (!q) return true;
      const meta = getGameMeta(r.gameId);
      return (
        r.name.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        (r.hostNickname || '').toLowerCase().includes(q) ||
        meta.title.toLowerCase().includes(q)
      );
    });
  }, [rooms, gameFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRooms.length / ROOMS_PER_PAGE));
  const currentPage = Math.min(page, totalPages - 1);
  const pagedRooms = useMemo(
    () =>
      filteredRooms.slice(
        currentPage * ROOMS_PER_PAGE,
        (currentPage + 1) * ROOMS_PER_PAGE
      ),
    [filteredRooms, currentPage]
  );

  return (
    <section className="space-y-6">
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <StatusBadge tone="green" pulse icon={<Radio className="w-3.5 h-3.5" />}>
            Live Party Room Browser
          </StatusBadge>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#26324A] tracking-tight">
            Gabung <span className="text-[#20B981]">Room Terbuka</span>
          </h2>
          <p className="text-sm sm:text-base text-[#566582] font-semibold max-w-2xl">
            Lihat daftar room yang sedang menunggu pemain dan langsung klik{' '}
            <strong className="text-[#287BFA]">Gabung</strong> tanpa repot mengetik kode manual!
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start md:self-auto">
          <Button
            tone="playful"
            variant="secondary"
            size="sm"
            onClick={() => fetchRooms(false)}
            icon={
              <RefreshCw
                className={`w-4 h-4 text-[#287BFA] ${isRefreshing ? 'animate-spin' : ''}`}
              />
            }
          >
            Muat Ulang
          </Button>
          <Button
            tone="playful"
            variant="primary"
            size="sm"
            onClick={onCreateRoom}
            icon={<Plus className="w-4 h-4" />}
          >
            Buat Room Baru
          </Button>
        </div>
      </div>

      {/* Filter & Search Bar Card */}
      <div className="rounded-3xl bg-white border-2 border-[#D5E3FA] p-3.5 sm:p-4 shadow-[0_6px_0_0_#D5E3FA] flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#7B8AA6] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(0);
            }}
            placeholder="Cari nama room, kode 5 digit, atau host..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#F3F7FE] border-2 border-[#D5E3FA] text-sm font-bold text-[#26324A] placeholder-[#7B8AA6] focus:outline-none focus:border-[#287BFA] focus:bg-white transition-colors"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {GAME_FILTERS.map((f) => {
            const active = gameFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setGameFilter(f.id);
                  setPage(0);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer border-2 ${
                  active
                    ? 'bg-[#287BFA] border-[#1B64D8] text-white shadow-[0_3px_0_0_#1554BD]'
                    : 'bg-[#F3F7FE] border-transparent text-[#566582] hover:text-[#26324A] hover:border-[#D5E3FA]'
                }`}
              >
                <span>{f.emoji}</span>
                <span>{f.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {fetchError && rooms.length === 0 && !isLoading && (
        <div className="rounded-2xl bg-[#FFF3E6] border-2 border-[#FFD3AC] px-4 py-3 text-xs font-bold text-[#D46000]">
          {fetchError}
        </div>
      )}

      {/* Room Cards Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[0, 1, 2].map((skeleton) => (
            <div
              key={skeleton}
              className="h-48 rounded-3xl bg-white border-2 border-[#D5E3FA] animate-pulse p-5"
            />
          ))}
        </div>
      ) : pagedRooms.length === 0 ? (
        <div className="rounded-3xl bg-white border-2 border-dashed border-[#B6CEF5] p-8 sm:p-10 text-center flex flex-col items-center justify-center gap-4 shadow-[0_8px_22px_-8px_rgba(38,50,74,0.08)]">
          <GameObjectProp kind="chest" alt="Belum ada room" size={72} />
          <div className="space-y-1 max-w-md">
            <h3 className="font-display text-xl font-bold text-[#26324A]">
              {rooms.length === 0
                ? 'Belum Ada Party Room Aktif'
                : 'Room Tidak Ditemukan'}
            </h3>
            <p className="text-xs sm:text-sm font-semibold text-[#566582]">
              {rooms.length === 0
                ? 'Jadilah host pertama! Buat room dan bagikan kode ke teman atau ajak Bot AI bermain.'
                : 'Coba ubah filter permainan atau kata kunci pencarianmu.'}
            </p>
          </div>
          <Button
            tone="playful"
            variant="orange"
            size="md"
            onClick={onCreateRoom}
            icon={<Gamepad2 className="w-4 h-4" />}
          >
            Buat Room Pertama
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {pagedRooms.map((room, idx) => {
            const meta = getGameMeta(room.gameId);
            const isFull = room.playerCount >= room.maxPlayers;
            const modeLabel = GAME_MODE_LABELS[room.gameMode] || room.gameMode;

            return (
              <motion.div
                key={room.code}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: idx * 0.04 }}
                className="rounded-3xl bg-white border-2 border-[#C7D8F4] hover:border-[#287BFA] p-5 flex flex-col justify-between gap-4 shadow-[0_8px_20px_-6px_rgba(38,50,74,0.09),0_5px_0_0_#D5E3FA] transition-all"
              >
                {/* Header */}
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-[#EAF3FF] border-2 border-[#B6CEF5] flex items-center justify-center text-2xl shrink-0">
                        {meta.emoji}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-display text-base sm:text-lg font-bold text-[#26324A] truncate">
                          {room.name}
                        </h3>
                        <p className="text-xs font-extrabold text-[#287BFA] truncate">
                          {meta.title} • {modeLabel}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="inline-block px-2.5 py-1 rounded-xl bg-[#FFF3E6] border border-[#FFD3AC] text-[#D46000] font-mono font-black text-xs tracking-wider">
                        #{room.code}
                      </span>
                      <span className="block text-[10px] font-bold text-[#7B8AA6] mt-0.5">
                        {timeAgo(room.createdAt)}
                      </span>
                    </div>
                  </div>

                  {/* Host & Players Stack */}
                  <div className="rounded-2xl bg-[#F3F7FE] border border-[#D5E3FA] p-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="flex items-center -space-x-2">
                        {(room.playersPreview || []).slice(0, 4).map((p, i) => (
                          <div
                            key={`${room.code}-${i}`}
                            className="rounded-xl border-2 border-white bg-white shadow-sm overflow-hidden"
                          >
                            <ClimberAvatarIcon avatar={p.avatar} size={28} />
                          </div>
                        ))}
                      </div>
                      <span className="text-[11px] font-bold text-[#566582] truncate inline-flex items-center gap-1">
                        <Crown className="w-3 h-3 text-[#FF8A26] shrink-0" />
                        {room.hostNickname || 'Host'}
                      </span>
                    </div>

                    <StatusBadge
                      tone={isFull ? 'orange' : 'green'}
                      icon={<Users className="w-3 h-3" />}
                    >
                      {room.playerCount}/{room.maxPlayers}
                    </StatusBadge>
                  </div>
                </div>

                {/* Join CTA */}
                <Button
                  tone="playful"
                  variant={isFull ? 'secondary' : 'primary'}
                  size="sm"
                  disabled={isFull}
                  onClick={() => onJoinRoom(room)}
                  icon={<LogIn className="w-4 h-4" />}
                  className="w-full"
                >
                  {isFull ? 'Room Penuh' : 'Gabung Sekarang'}
                </Button>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-2">
          <span className="text-xs font-extrabold text-[#566582] mr-1">
            Halaman {currentPage + 1} / {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border-2 border-[#D5E3FA] text-xs font-extrabold text-[#26324A] hover:border-[#287BFA] disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Prev
          </button>
          <button
            type="button"
            disabled={currentPage >= totalPages - 1}
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#287BFA] border-2 border-[#1B64D8] text-xs font-extrabold text-white shadow-[0_3px_0_0_#1554BD] disabled:opacity-40 cursor-pointer"
          >
            Next <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </section>
  );
};
