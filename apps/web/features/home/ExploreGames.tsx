'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { GameId } from '@gamehouse/shared';
import {
  Users,
  Play,
  Lock,
  Sparkles,
  Clock,
  ChevronLeft,
  ChevronRight,
  Wrench,
} from 'lucide-react';

interface ExploreProps {
  onSelectGame: (gameId: GameId) => void;
}

type GameStatus = 'playable' | 'maintenance' | 'coming-soon';

interface CatalogGame {
  id: GameId | string;
  title: string;
  description: string;
  emoji: string;
  players: string;
  category: string;
  status: GameStatus;
  eta?: string;
}

/** Maximum cards rendered per page (4 columns x 2 rows on desktop). */
const PAGE_SIZE = 8;

const CATALOG: CatalogGame[] = [
  {
    id: 'monopoli',
    title: 'Monopoli Nusantara',
    description:
      'Duel taipan 4-6 pemain di papan 40 petak! Karakter 3D, lelang properti, rumah/hotel, gadai & trade aset.',
    emoji: '🎩',
    players: '4-6',
    category: 'Strategy Board',
    status: 'playable',
  },
  {
    id: 'uno',
    title: 'UNO Party Arena',
    description:
      'Duel kartu UNO 4-10 pemain dengan efek partikel, kartu foil 3D, 12 karakter & leaderboard MySQL.',
    emoji: '🃏',
    players: '4-10',
    category: 'Party / Card',
    status: 'playable',
  },
  {
    id: 'ludo',
    title: 'Ludo Party',
    description:
      'Papan klasik favorit keluarga! Lempar dadu 3D, tendang bidak lawan, dan balapan ke finish.',
    emoji: '🎲',
    players: '2-6',
    category: 'Classic Board',
    status: 'playable',
  },
  {
    id: 'snake-ladder',
    title: 'Ular Tangga 2.5D',
    description:
      'Balapan seru di papan 1-100! Ular 2.5D hidup, efek naik tangga, dan luncuran ular dramatis.',
    emoji: '🐍',
    players: '2-6',
    category: '2.5D Board',
    status: 'playable',
  },
  {
    id: 'panjat-pinang',
    title: 'Panjat Pinang Battle',
    description:
      'Lomba panjat tiang licin khas 17 Agustus. Sedang pemeliharaan fisika & balancing skill.',
    emoji: '🌴',
    players: '2-8',
    category: 'Competitive',
    status: 'maintenance',
  },
  {
    id: 'impostor-desa',
    title: "I'amPostor",
    description:
      'Social deduction pedesaan! Warga memegang kata rahasia, 1 impostor menyusup. Segera hadir.',
    emoji: '🌾',
    players: '4-6',
    category: 'Social Deduction',
    status: 'coming-soon',
    eta: 'Coming Soon',
  },
  {
    id: 'hidden-team',
    title: 'Hidden Team: Secret Role',
    description:
      'Dewan rahasia 6 pemain! 3 faksi tersembunyi & 6 role unik. Segera hadir.',
    emoji: '🕵️',
    players: '6',
    category: 'Secret Role',
    status: 'coming-soon',
    eta: 'Coming Soon',
  },
  {
    id: 'obstacle-race',
    title: 'Obstacle Race',
    description:
      'Lintasan halang rintang lucu penuh palu berayun, titian sempit, dan lantai jebakan.',
    emoji: '🏃‍♂️',
    players: '2-12',
    category: 'Party / Platformer',
    status: 'coming-soon',
    eta: 'Next Update',
  },
  {
    id: 'mini-battle-arena',
    title: 'Mini Battle Arena',
    description:
      'Dorong dan tabrak temanmu keluar dari arena apung yang menyusut dalam bumper battle mini.',
    emoji: '⚔️',
    players: '2-8',
    category: 'Action / Brawler',
    status: 'coming-soon',
    eta: 'In Development',
  },
  {
    id: 'card-battle',
    title: 'Card Battle Party',
    description:
      'Duel kartu taktik cepat dengan efek konyol untuk membalikkan situasi pertandingan.',
    emoji: '🎴',
    players: '2-6',
    category: 'Strategy / Card',
    status: 'coming-soon',
    eta: 'Concept Lab',
  },
];

const STATUS_BADGES: Record<
  GameStatus,
  { label: string; className: string }
> = {
  playable: {
    label: 'Ready',
    className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  },
  maintenance: {
    label: 'Maintenance',
    className: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  },
  'coming-soon': {
    label: 'Soon',
    className: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
  },
};

export const ExploreGames: React.FC<ExploreProps> = ({ onSelectGame }) => {
  const totalPages = Math.max(1, Math.ceil(CATALOG.length / PAGE_SIZE));
  const [page, setPage] = useState(1);

  // Clamp page when the catalog size ever changes
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const visibleGames = useMemo(
    () => CATALOG.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [page]
  );

  const playableCount = CATALOG.filter((g) => g.status === 'playable').length;

  return (
    <section className="w-full py-12 sm:py-16 px-3 sm:px-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-8 text-center max-w-xl mx-auto">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/15 border border-purple-500/30 text-purple-300 text-xs font-black uppercase tracking-wider mb-2">
          <Sparkles className="w-3.5 h-3.5 text-purple-400" />
          Ekosistem Party Games
        </div>
        <h2 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
          Katalog Game GameHouse
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-2">
          {playableCount} game siap dimainkan, {CATALOG.length - playableCount} sedang
          dikembangkan. Room code sama untuk semua game.
        </p>
      </div>

      {/* Compact 4-column grid, 8 cards per page */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {visibleGames.map((game) => {
          const badge = STATUS_BADGES[game.status];
          return (
            <div
              key={game.id}
              className={`p-3 sm:p-4 rounded-2xl bg-surface border flex flex-col justify-between transition-all duration-200 ${
                game.status === 'playable'
                  ? 'border-slate-700/80 hover:border-indigo-500/60 hover:shadow-lg hover:shadow-indigo-500/10'
                  : 'border-slate-800/80 opacity-75 hover:opacity-95'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2.5">
                  <span className="text-2xl sm:text-3xl p-2 rounded-xl bg-surface-elevated border border-slate-700/80 shrink-0">
                    {game.emoji}
                  </span>
                  <span
                    className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border shrink-0 ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </div>

                <h4 className="text-sm sm:text-base font-black text-white leading-tight mb-0.5">
                  {game.title}
                </h4>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide block mb-1.5">
                  {game.category}
                </span>

                <p className="text-[11px] sm:text-xs text-slate-400 leading-snug line-clamp-3">
                  {game.description}
                </p>
              </div>

              <div className="pt-2.5 mt-2.5 border-t border-slate-800/90 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-slate-400">
                  <Users className="w-3 h-3 text-indigo-400" /> {game.players}p
                </span>

                {game.status === 'playable' ? (
                  <Button
                    variant="orange"
                    size="sm"
                    glow
                    onClick={() => onSelectGame(game.id as GameId)}
                    icon={<Play className="w-3 h-3 fill-white" />}
                    className="font-black text-[10px] sm:text-[11px] px-3 py-1.5"
                  >
                    Buat Room
                  </Button>
                ) : game.status === 'maintenance' ? (
                  <span className="flex items-center gap-1 text-[10px] font-black text-amber-400/80">
                    <Wrench className="w-3 h-3" /> Maintenance
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-[10px] font-black text-slate-500">
                    <Lock className="w-3 h-3" /> {game.eta || 'Soon'}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination (appears when more than 8 games) */}
      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            aria-label="Halaman sebelumnya"
            className="p-2 rounded-xl bg-surface-elevated border border-slate-700 text-slate-300 enabled:hover:border-indigo-500/60 enabled:hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPage(p)}
                aria-label={`Halaman ${p}`}
                className={`w-2.5 h-2.5 rounded-full transition-all ${
                  p === page
                    ? 'bg-orange-500 scale-125 shadow-glow-orange'
                    : 'bg-slate-700 hover:bg-slate-500'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            aria-label="Halaman berikutnya"
            className="p-2 rounded-xl bg-surface-elevated border border-slate-700 text-slate-300 enabled:hover:border-indigo-500/60 enabled:hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <span className="ml-2 text-[11px] font-bold text-slate-500">
            <Clock className="w-3 h-3 inline mr-1" />
            {page}/{totalPages}
          </span>
        </div>
      )}
    </section>
  );
};
