'use client';

import React, { useMemo, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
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
      'Lomba panjat tiang licin khas 17 Agustus dengan 6 skill kocak, efek pasif karakter & event heboh!',
    emoji: '🌴',
    players: '2-8',
    category: 'Competitive',
    status: 'playable',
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

export const ExploreGames: React.FC<ExploreProps> = ({ onSelectGame }) => {
  const [filter, setFilter] = useState<'all' | GameStatus>('all');
  const [page, setPage] = useState(0);

  const filteredGames = useMemo(
    () => (filter === 'all' ? CATALOG : CATALOG.filter((g) => g.status === filter)),
    [filter]
  );

  const totalPages = Math.max(1, Math.ceil(filteredGames.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages - 1);
  const pagedGames = useMemo(
    () =>
      filteredGames.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE),
    [filteredGames, currentPage]
  );

  const handleSelectFilter = (next: 'all' | GameStatus) => {
    setFilter(next);
    setPage(0);
  };

  return (
    <section id="explore-games" className="scroll-mt-24 space-y-6">
      {/* Header & Status Filter */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <StatusBadge tone="purple" icon={<Sparkles className="w-3.5 h-3.5" />}>
            Peta Roadmap & Katalog
          </StatusBadge>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#26324A] tracking-tight">
            Semua Game <span className="text-[#A855F7]">Nusantara</span>
          </h2>
          <p className="text-sm sm:text-base text-[#566582] font-semibold max-w-2xl">
            Lihat game yang sudah siap mabar, yang sedang maintenance, maupun game pesta baru yang sedang disiapkan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 bg-white p-1.5 rounded-2xl border-2 border-[#D5E3FA] shadow-[0_4px_0_0_#D5E3FA] self-start md:self-auto">
          {[
            { id: 'all' as const, label: `Semua (${CATALOG.length})` },
            { id: 'playable' as const, label: 'Siap Main' },
            { id: 'maintenance' as const, label: 'Maintenance' },
            { id: 'coming-soon' as const, label: 'Coming Soon' },
          ].map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#A855F7] text-white shadow-[0_3px_0_0_#6F20BD]'
                    : 'text-[#566582] hover:text-[#26324A] hover:bg-[#EAF3FF]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4-Column Compact Catalog Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {pagedGames.map((game) => {
          const isPlayable = game.status === 'playable';
          const isMaint = game.status === 'maintenance';

          return (
            <div
              key={game.id}
              className={`rounded-3xl bg-white border-2 p-4 sm:p-5 flex flex-col justify-between gap-4 transition-all ${
                isPlayable
                  ? 'border-[#C7D8F4] hover:border-[#287BFA] shadow-[0_8px_20px_-6px_rgba(38,50,74,0.09),0_5px_0_0_#D5E3FA]'
                  : 'border-[#D5E3FA] opacity-85'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#EAF3FF] border-2 border-[#B6CEF5] flex items-center justify-center text-2xl shrink-0">
                    {game.emoji}
                  </div>
                  <StatusBadge
                    tone={isPlayable ? 'green' : isMaint ? 'orange' : 'purple'}
                    icon={
                      isPlayable ? undefined : isMaint ? (
                        <Wrench className="w-3 h-3" />
                      ) : (
                        <Clock className="w-3 h-3" />
                      )
                    }
                  >
                    {isPlayable ? 'Siap Main' : isMaint ? 'Maintenance' : game.eta || 'Soon'}
                  </StatusBadge>
                </div>

                <h3 className="font-display text-lg font-bold text-[#26324A] truncate">
                  {game.title}
                </h3>
                <div className="flex items-center gap-2 text-[11px] font-extrabold text-[#566582] mt-0.5 mb-2">
                  <span>{game.category}</span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1 text-[#287BFA]">
                    <Users className="w-3 h-3" /> {game.players}
                  </span>
                </div>

                <p className="text-xs font-semibold text-[#566582] leading-relaxed line-clamp-3">
                  {game.description}
                </p>
              </div>

              {isPlayable ? (
                <Button
                  tone="playful"
                  variant="primary"
                  size="sm"
                  onClick={() => onSelectGame(game.id as GameId)}
                  icon={<Play className="w-3.5 h-3.5 fill-current" />}
                  className="w-full"
                >
                  Buat Room
                </Button>
              ) : (
                <Button
                  tone="playful"
                  variant="secondary"
                  size="sm"
                  disabled
                  icon={<Lock className="w-3.5 h-3.5" />}
                  className="w-full opacity-60 cursor-not-allowed"
                >
                  {isMaint ? 'Dalam Perbaikan' : 'Segera Hadir'}
                </Button>
              )}
            </div>
          );
        })}
      </div>

      {/* Pagination Controls */}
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
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#A855F7] border-2 border-[#8832DC] text-xs font-extrabold text-white shadow-[0_3px_0_0_#6F20BD] disabled:opacity-40 cursor-pointer"
          >
            Next <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </section>
  );
};
