'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { ClimberAvatarIcon } from '../../components/ui/AvatarSelector';
import { PublicRoomSummary, getGameMeta } from '../../shared';
import { lobbyRealtime } from '../../lib/lobby-realtime';
import {
  Users,
  RefreshCw,
  DoorOpen,
  Radio,
  LogIn,
  Crown,
  Search,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

const GAME_MODE_LABELS: Record<string, string> = {
  classic: 'Klasik',
  quick: 'Cepat',
  'uno-classic': 'UNO Klasik',
  'uno-stack': 'UNO Stack',
  'uno-chaos': 'UNO Chaos',
  'monopoli-klasik': 'Monopoli Klasik',
  'monopoli-cepat': 'Monopoli Cepat',
  'snake-classic': 'Ular Tangga Klasik',
  'snake-quick': 'Ular Tangga Cepat',
  'snake-hard': 'Ular Tangga Hard',
};

const ROOMS_PER_PAGE = 6;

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

interface RoomListProps {
  onCreateRoom: () => void;
  onJoinRoom: (room: PublicRoomSummary) => void;
  removedCode?: string | null;
}

export const RoomList: React.FC<RoomListProps> = ({
  onCreateRoom,
  onJoinRoom,
  removedCode,
}) => {
  const [rooms, setRooms] = useState<PublicRoomSummary[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [gameFilter, setGameFilter] = useState<string>('all');
  const [page, setPage] = useState(1);

  const fetchRooms = useCallback(async (silent = false) => {
    if (!silent) setIsRefreshing(true);
    try {
      const merged = new Map<string, PublicRoomSummary>();

      // 1. Primary Next.js / MySQL + Memory API
      const apiPromise = fetch('/api/rooms', { cache: 'no-store' })
        .then(async (res) => (res.ok ? res.json() : null))
        .catch(() => null);

      // 2. Standalone Socket.IO game-server (when running locally or configured)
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

      if (apiData?.success && Array.isArray(apiData.rooms)) {
        for (const r of apiData.rooms as PublicRoomSummary[]) {
          if (r?.code) merged.set(r.code, r);
        }
      }
      if (standaloneData?.success && Array.isArray(standaloneData.rooms)) {
        for (const r of standaloneData.rooms as PublicRoomSummary[]) {
          if (r?.code && !merged.has(r.code)) merged.set(r.code, r);
        }
      }

      if (!apiData?.success && !standaloneData?.success) {
        setFetchError('Tidak dapat memuat daftar room saat ini.');
      } else {
        const list = Array.from(merged.values()).sort((a, b) => b.createdAt - a.createdAt);
        setRooms(list);
        setLastUpdated(Date.now());
        setFetchError(null);
      }
    } catch {
      setFetchError('Tidak dapat terhubung ke server room.');
    } finally {
      if (!silent) setTimeout(() => setIsRefreshing(false), 300);
    }
  }, []);

  // Poll every 5s + subscribe to instant Supabase lobby broadcasts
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

  // Remove stale room immediately if JoinRoomModal reported 404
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
      return (
        r.name.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        (r.hostNickname || '').toLowerCase().includes(q)
      );
    });
  }, [rooms, searchQuery, gameFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRooms.length / ROOMS_PER_PAGE));
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const visibleRooms = useMemo(
    () => filteredRooms.slice((page - 1) * ROOMS_PER_PAGE, page * ROOMS_PER_PAGE),
    [filteredRooms, page]
  );

  const joinableCount = rooms.filter((r) => r.playerCount < r.maxPlayers).length;

  return (
    <section className="w-full py-10 sm:py-12 px-3 sm:px-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-5 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-3.5">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-black uppercase tracking-wider mb-2">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            Live Room List
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Room Aktif Saat Ini
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Pilih room yang sudah dibuat lalu klik <strong className="text-emerald-300">Join Room</strong> untuk langsung bergabung.
            {lastUpdated && (
              <span className="ml-1.5 text-slate-500">
                • Update{' '}
                {new Date(lastUpdated).toLocaleTimeString('id-ID', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </span>
            )}
          </p>
        </div>

        {/* Search, Filter & Refresh Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-initial min-w-[175px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama / kode room..."
              className="w-full sm:w-48 pl-8 pr-3 py-1.5 rounded-xl bg-surface-elevated border border-slate-700/80 text-xs font-semibold text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <select
            value={gameFilter}
            onChange={(e) => {
              setGameFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter game room"
            className="px-3 py-1.5 rounded-xl bg-surface-elevated border border-slate-700/80 text-xs font-bold text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
          >
            <option value="all">Semua Game ({rooms.length})</option>
            <option value="uno">🃏 UNO Party</option>
            <option value="monopoli">🎩 Monopoli</option>
            <option value="ludo">🎲 Ludo Party</option>
            <option value="snake-ladder">🐍 Ular Tangga</option>
          </select>

          <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1.5 rounded-xl">
            <Users className="w-3.5 h-3.5" />
            {joinableCount} Tersedia
          </span>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => fetchRooms()}
            icon={
              <RefreshCw
                className={`w-3.5 h-3.5 text-indigo-400 ${isRefreshing ? 'animate-spin' : ''}`}
              />
            }
            className="font-bold text-xs"
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* Error banner (fetch-level) */}
      {fetchError && rooms.length === 0 && (
        <div className="p-6 rounded-2xl bg-surface border border-slate-800 text-center mb-4">
          <p className="text-sm text-slate-400 font-semibold">{fetchError}</p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-3 font-bold text-xs"
            onClick={() => fetchRooms()}
          >
            Coba Lagi
          </Button>
        </div>
      )}

      {/* Empty state */}
      {filteredRooms.length === 0 && !fetchError && (
        <div className="p-7 rounded-3xl bg-surface/60 border border-dashed border-slate-700/80 text-center">
          <span className="text-3xl block mb-2">🚪</span>
          <p className="text-sm sm:text-base font-black text-white mb-1">
            {rooms.length === 0
              ? 'Belum ada room aktif saat ini'
              : 'Tidak ada room yang cocok dengan pencarianmu'}
          </p>
          <p className="text-xs text-slate-400 mb-4">
            {rooms.length === 0
              ? 'Jadilah host pertama! Buat room, lalu teman-temanmu bisa menemukan roommu di daftar ini.'
              : 'Coba ubah filter game atau hapus kata kunci pencarian.'}
          </p>
          {rooms.length === 0 ? (
            <Button
              variant="orange"
              size="sm"
              glow
              onClick={onCreateRoom}
              icon={<DoorOpen className="w-4 h-4" />}
              className="font-black text-xs"
            >
              Buat Room Sekarang
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearchQuery('');
                setGameFilter('all');
              }}
              className="font-bold text-xs"
            >
              Reset Filter
            </Button>
          )}
        </div>
      )}

      {/* Compact Room Grid */}
      {visibleRooms.length > 0 && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
            {visibleRooms.map((room) => {
              const meta = getGameMeta(room.gameId);
              const isFull = room.playerCount >= room.maxPlayers;

              return (
                <div
                  key={room.code}
                  className={`p-4 rounded-2xl bg-surface border transition-all duration-200 flex flex-col justify-between ${
                    isFull
                      ? 'border-slate-800 opacity-75'
                      : 'border-slate-700/80 hover:border-emerald-500/60 hover:shadow-lg hover:shadow-emerald-500/10'
                  }`}
                >
                  <div>
                    {/* Top Row: Game Icon, Room Name & Status */}
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-xl p-2 rounded-xl bg-surface-elevated border border-slate-700 shrink-0">
                          {meta.emoji}
                        </span>
                        <div className="min-w-0">
                          <h4 className="text-sm font-black text-white truncate">{room.name}</h4>
                          <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400">
                            <span className="truncate">{meta.title}</span>
                            <span>•</span>
                            <span className="text-amber-300 font-mono">#{room.code}</span>
                          </div>
                        </div>
                      </div>

                      <span
                        className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border shrink-0 ${
                          isFull
                            ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                            : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                        }`}
                      >
                        {isFull ? 'Penuh' : 'Terbuka'}
                      </span>
                    </div>

                    {/* Meta Row */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-slate-400 mb-3">
                      {room.hostNickname && (
                        <span className="flex items-center gap-1 text-slate-300">
                          <Crown className="w-3 h-3 text-amber-400 shrink-0" />
                          <span className="truncate max-w-[100px]">{room.hostNickname}</span>
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-md bg-slate-800/90 text-slate-300 text-[10px]">
                        {GAME_MODE_LABELS[room.gameMode] || room.gameMode}
                      </span>
                      <span className="text-slate-500 text-[10px]">{timeAgo(room.createdAt)}</span>
                    </div>

                    {/* Players Avatar Preview Strip */}
                    <div className="flex items-center justify-between bg-surface-elevated/60 border border-slate-800/80 rounded-xl px-2.5 py-2">
                      <div className="flex items-center -space-x-1.5">
                        {room.playersPreview && room.playersPreview.length > 0 ? (
                          room.playersPreview.map((p, idx) => (
                            <div
                              key={`${room.code}-p-${idx}`}
                              title={`${p.nickname}${p.isHost ? ' (Host)' : ''}`}
                              className="ring-2 ring-surface rounded-full"
                            >
                              <ClimberAvatarIcon avatar={p.avatar} size={24} shape="circle" />
                            </div>
                          ))
                        ) : (
                          <Users className="w-4 h-4 text-indigo-400" />
                        )}
                      </div>

                      <span className="text-xs font-black flex items-center gap-1">
                        <span className={isFull ? 'text-rose-300' : 'text-emerald-300'}>
                          {room.playerCount}/{room.maxPlayers}
                        </span>
                        <span className="text-slate-400 font-semibold text-[11px]">pemain</span>
                      </span>
                    </div>
                  </div>

                  {/* Join Action */}
                  <div className="pt-3 mt-3 border-t border-slate-800/80">
                    {isFull ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled
                        className="w-full font-black text-xs opacity-60 cursor-not-allowed bg-slate-800 text-slate-400 border-slate-700"
                      >
                        Room Penuh
                      </Button>
                    ) : (
                      <Button
                        variant="primary"
                        size="sm"
                        glow
                        onClick={() => onJoinRoom(room)}
                        icon={<LogIn className="w-3.5 h-3.5" />}
                        className="w-full font-black text-xs"
                      >
                        Join Room
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination Bar when > 6 active rooms */}
          {totalPages > 1 && (
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                aria-label="Halaman room sebelumnya"
                className="p-2 rounded-xl bg-surface-elevated border border-slate-700 text-slate-300 enabled:hover:border-indigo-500/60 enabled:hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-bold text-slate-400 px-2">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                aria-label="Halaman room berikutnya"
                className="p-2 rounded-xl bg-surface-elevated border border-slate-700 text-slate-300 enabled:hover:border-indigo-500/60 enabled:hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
};
