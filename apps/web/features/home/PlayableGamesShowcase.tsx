'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Button } from '../../components/ui/Button';
import { StatusBadge, StatusBadgeTone } from '../../components/ui/StatusBadge';
import { GameId } from '@gamehouse/shared';
import { GameRulesModal } from './GameRulesModal';
import { GameObjectProp, GameObjectKind } from '../../components/design/DesignAssets';
import {
  Users,
  Sparkles,
  BookOpen,
  Wrench,
  Clock,
  ChevronLeft,
  ChevronRight,
  Play,
} from 'lucide-react';

interface PlayableGamesShowcaseProps {
  onSelectGame: (gameId: GameId) => void;
}

type FilterId = 'all' | GameId;
type GameStatus = 'playable' | 'maintenance' | 'coming-soon';

interface ShowcaseGame {
  id: GameId;
  title: string;
  subtitle: string;
  description: string;
  emoji: string;
  players: string;
  category: string;
  banner: string;
  status: GameStatus;
  hasRules: boolean;
  objectProp: GameObjectKind;
  accentHex: string;
  tone: 'blue' | 'purple' | 'orange' | 'green' | 'pink';
  badgeText: string;
  buttonVariant: 'primary' | 'orange' | 'success' | 'purple' | 'pink';
}

/** Maximum cards visible per page (4 columns x 2 rows on desktop). */
const PAGE_SIZE = 8;

const GAMES: ShowcaseGame[] = [
  {
    id: 'monopoli',
    title: 'Monopoli Nusantara',
    subtitle: '40 Petak Kota & Aset',
    description:
      'Beli kota ikonik Nusantara, bangun rumah & hotel, lelang properti seru, hingga trade aset bareng teman!',
    emoji: '🎩',
    players: '4–6 Pemain',
    category: 'Strategy Board',
    banner: '/assets/gameplay/monopoli_party_banner.jpg',
    status: 'playable',
    hasRules: true,
    objectProp: 'coins',
    accentHex: '#FF8A26',
    tone: 'orange',
    badgeText: 'TERSEDIA',
    buttonVariant: 'orange',
  },
  {
    id: 'uno',
    title: 'UNO Party Arena',
    subtitle: 'Kartu Foil & Chaos 7-0',
    description:
      'Pertarungan kartu hingga 10 pemain! Tumpuk Wild +4, kejar tombol UNO, dan kuasai leaderboard global.',
    emoji: '🃏',
    players: '4–10 Pemain',
    category: 'Party Card',
    banner: '/assets/gameplay/uno_party_banner.jpg',
    status: 'playable',
    hasRules: true,
    objectProp: 'starsConfetti',
    accentHex: '#FF6B9A',
    tone: 'pink',
    badgeText: 'POPULER',
    buttonVariant: 'pink',
  },
  {
    id: 'ludo',
    title: 'Ludo Party',
    subtitle: 'Mode 4 & 6 Board',
    description:
      'Lempar dadu 3D, keluarkan bidak dari markas, tendang lawan di tengah jalan, dan rebut mahkota juara!',
    emoji: '🎲',
    players: '2–6 Pemain',
    category: 'Classic Board',
    banner: '/assets/gameplay/ludo_party_banner.jpg',
    status: 'playable',
    hasRules: true,
    objectProp: 'dice',
    accentHex: '#287BFA',
    tone: 'blue',
    badgeText: 'SIAP MAIN',
    buttonVariant: 'primary',
  },
  {
    id: 'snake-ladder',
    title: 'Ular Tangga 2.5D',
    subtitle: 'Papan Balap 1–100',
    description:
      'Naiki tangga kejayaan atau tergelincir ular raksasa di arena 2.5D dengan mode Klasik, Cepat, dan Evolusi!',
    emoji: '🐍',
    players: '2–6 Pemain',
    category: '2.5D Race',
    banner: '/assets/gameplay/snake_ladder_banner.jpg',
    status: 'playable',
    hasRules: true,
    objectProp: 'trophy',
    accentHex: '#20B981',
    tone: 'green',
    badgeText: 'SIAP MAIN',
    buttonVariant: 'success',
  },
  {
    id: 'carrom',
    title: 'Carrom Board',
    subtitle: 'Flick striker, bidik manual',
    description: 'Board kayu, striker datar, empat pocket, dan bidikan flick dengan fisika real-time. Main doubles atau FFA GameHouse.',
    emoji: '🟤',
    players: '4–6 Pemain',
    category: 'Skill Board',
    banner: '/assets/gameplay/carrom_board_banner.svg',
    status: 'playable',
    hasRules: false,
    objectProp: 'dice',
    accentHex: '#C47A3A',
    tone: 'orange',
    badgeText: 'BARU',
    buttonVariant: 'orange',
  },
  {
    id: 'panjat-pinang',
    title: 'Panjat Pinang Battle',
    subtitle: 'Lomba Tiang Licin 17-an',
    description:
      'Jaga keseimbangan di tiang berlumur oli, lempar Jebakan Pisang, aktifkan Lem Aibon & Raja 17-an!',
    emoji: '🌴',
    players: '2–8 Pemain',
    category: 'Arcade Climb',
    banner: '/assets/gameplay/panjat_pinang_battle_banner.jpg',
    status: 'playable',
    hasRules: false,
    objectProp: 'crown',
    accentHex: '#FF8A26',
    tone: 'orange',
    badgeText: 'SIAP MAIN',
    buttonVariant: 'orange',
  },
  {
    id: 'impostor-desa',
    title: "I'amPostor",
    subtitle: 'Tebak Kata Pedesaan',
    description:
      'Semua warga memegang kata rahasia kecuali penyusup! Diskusikan dan voting impostor sebelum terlambat.',
    emoji: '🌾',
    players: '4–6 Pemain',
    category: 'Social Deduction',
    banner: '/assets/gameplay/impostor_desa_banner.jpg',
    status: 'coming-soon',
    hasRules: false,
    objectProp: 'chest',
    accentHex: '#20B981',
    tone: 'green',
    badgeText: '',
    buttonVariant: 'success',
  },
  {
    id: 'hidden-team',
    title: 'Hidden Team',
    subtitle: 'Dewan Peran Rahasia',
    description:
      '6 pemain dalam dewan rahasia penuh manipulasi suara, penukaran peran taktis, dan perang faksi!',
    emoji: '🕵️',
    players: '6 Pemain',
    category: 'Secret Role',
    banner: '/assets/gameplay/hidden_team_banner.jpg',
    status: 'coming-soon',
    hasRules: true,
    objectProp: 'crown',
    accentHex: '#A855F7',
    tone: 'purple',
    badgeText: '',
    buttonVariant: 'purple',
  },
];

const FILTER_OPTIONS: { id: FilterId; label: string; emoji: string }[] = [
  { id: 'all', label: `Semua (${GAMES.length})`, emoji: '🎮' },
  { id: 'monopoli', label: 'Monopoli', emoji: '🎩' },
  { id: 'uno', label: 'UNO Party', emoji: '🃏' },
  { id: 'ludo', label: 'Ludo Party', emoji: '🎲' },
  { id: 'snake-ladder', label: 'Ular Tangga', emoji: '🐍' },
  { id: 'panjat-pinang', label: 'Panjat Pinang', emoji: '🌴' },
  { id: 'impostor-desa', label: "I'amPostor", emoji: '🌾' },
  { id: 'hidden-team', label: 'Hidden Team', emoji: '🕵️' },
];

export const PlayableGamesShowcase: React.FC<PlayableGamesShowcaseProps> = ({
  onSelectGame,
}) => {
  const [selectedFilter, setSelectedFilter] = useState<FilterId>('all');
  const [page, setPage] = useState(0);
  const [rulesModalGame, setRulesModalGame] = useState<GameId | null>(null);

  const filteredGames = useMemo(
    () =>
      selectedFilter === 'all'
        ? GAMES
        : GAMES.filter((game) => game.id === selectedFilter),
    [selectedFilter]
  );

  const totalPages = Math.max(1, Math.ceil(filteredGames.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages - 1);
  const pagedGames = useMemo(
    () => filteredGames.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE),
    [filteredGames, currentPage]
  );

  const handleSelectFilter = (filterId: FilterId) => {
    setSelectedFilter(filterId);
    setPage(0);
  };

  return (
    <section className="space-y-6 sm:space-y-8">
      {/* Section Header & Clean Icon Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2.5 min-w-0">
          <StatusBadge tone="blue" pulse icon={<Sparkles className="w-3.5 h-3.5" />}>
            Koleksi Mini-Game Pilihan
          </StatusBadge>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#26324A] tracking-tight">
            Pilih Arena <span className="text-[#287BFA]">GameHouse</span>
          </h2>
          <p className="text-sm sm:text-base text-[#566582] font-semibold max-w-2xl">
            Mainkan{' '}
            <strong className="text-[#FF8A26]">Monopoli Nusantara</strong>,{' '}
            <strong className="text-[#FF6B9A]">UNO Party</strong>,{' '}
            <strong className="text-[#287BFA]">Ludo Party</strong>, dan{' '}
            <strong className="text-[#20B981]">Ular Tangga 2.5D</strong> langsung di browser!
          </p>
        </div>

        {/* Filter Bar — icons + clean labels (no status clutter) */}
        <div className="w-full lg:w-auto flex flex-wrap items-center gap-1.5 bg-white p-1.5 rounded-2xl border-2 border-[#D5E3FA] shadow-[0_4px_0_0_#D5E3FA]">
          {FILTER_OPTIONS.map((opt) => {
            const active = selectedFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectFilter(opt.id)}
                className={`px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer ${
                  active
                    ? 'bg-[#287BFA] text-white shadow-[0_3px_0_0_#1554BD]'
                    : 'text-[#566582] hover:text-[#26324A] hover:bg-[#EAF3FF]'
                }`}
              >
                <span>{opt.emoji}</span>
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4-Column Compact Toy-Card Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {pagedGames.map((game, idx) => {
          const isMaintenance = game.status === 'maintenance';
          const isComingSoon = game.status === 'coming-soon';
          const isBlocked = isMaintenance || isComingSoon;

          const statusTone: StatusBadgeTone = game.tone;

          return (
            <motion.div
              key={game.id}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.25, delay: idx * 0.04 }}
              className={`group min-w-0 rounded-3xl bg-white border-2 p-4 flex flex-col justify-between transition-all duration-200 ${
                isBlocked
                  ? 'border-[#D5E3FA] opacity-90'
                  : 'border-[#C7D8F4] hover:border-[#287BFA] hover:-translate-y-1 shadow-[0_8px_22px_-6px_rgba(38,50,74,0.10),0_5px_0_0_#D5E3FA]'
              }`}
            >
              <div>
                {/* Rounded Illustration Artwork Header */}
                <div className="relative h-36 rounded-2xl overflow-hidden border-2 border-[#EAF3FF] bg-[#EAF3FF] mb-3.5">
                  <img
                    src={game.banner}
                    alt={game.title}
                    className={`w-full h-full object-cover object-center transition-transform duration-500 ${
                      isBlocked ? 'grayscale-[65%] brightness-75' : 'group-hover:scale-105'
                    }`}
                  />

                  {/* Top Badges — icon-only for blocked cards, crisp pill for playable */}
                  <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1.5 z-10">
                    {isBlocked ? (
                      <span
                        title={isMaintenance ? 'Maintenance' : 'Coming Soon'}
                        className={`w-7 h-7 rounded-full bg-white/95 border flex items-center justify-center shadow-sm ${
                          isMaintenance
                            ? 'border-[#FFD3AC] text-[#D46000]'
                            : 'border-[#DFC4FE] text-[#8B35E0]'
                        }`}
                      >
                        {isMaintenance ? (
                          <Wrench className="w-3.5 h-3.5" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                      </span>
                    ) : (
                      <StatusBadge
                        tone={statusTone}
                        pulse
                        className="text-[10px] py-0.5 px-2 bg-white/95"
                      >
                        {game.badgeText}
                      </StatusBadge>
                    )}

                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/95 border border-[#D5E3FA] text-[#26324A] text-[10px] font-extrabold shadow-sm shrink-0">
                      <Users className="w-3 h-3 text-[#287BFA]" />
                      {game.players}
                    </span>
                  </div>

                  {/* Center Status Overlay for Blocked Games */}
                  {isBlocked && (
                    <div className="absolute inset-0 bg-[#26324A]/35 flex items-center justify-center p-2">
                      <span
                        className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border-2 bg-white shadow-md ${
                          isMaintenance
                            ? 'text-[#D46000] border-[#FFD3AC]'
                            : 'text-[#8B35E0] border-[#DFC4FE]'
                        }`}
                      >
                        {isMaintenance ? 'Dalam Perbaikan' : 'Segera Hadir'}
                      </span>
                    </div>
                  )}

                  {/* Floating Corner 3D Prop */}
                  {!isBlocked && (
                    <div className="absolute -bottom-1 -right-1 bg-white/95 rounded-tl-2xl p-1.5 border-t-2 border-l-2 border-[#EAF3FF] shadow-sm">
                      <GameObjectProp kind={game.objectProp} alt="" size={30} />
                    </div>
                  )}
                </div>

                {/* Title & Category */}
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-lg leading-none shrink-0">{game.emoji}</span>
                      <h3 className="font-display text-base sm:text-lg font-bold text-[#26324A] truncate">
                        {game.title}
                      </h3>
                    </div>
                    <p
                      className="text-[11px] font-extrabold mt-0.5 truncate"
                      style={{ color: isBlocked ? '#7B8AA6' : game.accentHex }}
                    >
                      {game.subtitle}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-[#566582] font-semibold leading-relaxed line-clamp-2 mb-3">
                  {game.description}
                </p>

                {/* Category Chip */}
                <div className="flex items-center gap-1.5 mb-4">
                  <span className="px-2.5 py-1 rounded-xl bg-[#F3F7FE] border border-[#D5E3FA] text-[10px] font-extrabold text-[#566582]">
                    {game.category}
                  </span>
                </div>
              </div>

              {/* Action Footer — Rules icon button (no "Aturan" text) */}
              <div className="flex items-center gap-2 pt-3 border-t-2 border-[#F3F7FE]">
                {isBlocked ? (
                  <>
                    <Button
                      tone="playful"
                      variant="secondary"
                      size="sm"
                      disabled
                      icon={
                        isMaintenance ? (
                          <Wrench className="w-3.5 h-3.5" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )
                      }
                      className="flex-1 opacity-60 cursor-not-allowed"
                    >
                      {isMaintenance ? 'Maintenance' : 'Coming Soon'}
                    </Button>
                    {game.hasRules && (
                      <button
                        type="button"
                        onClick={() => setRulesModalGame(game.id)}
                        title={`Lihat Aturan ${game.title}`}
                        aria-label={`Lihat Aturan ${game.title}`}
                        className="w-9 h-9 rounded-xl bg-[#F5EDFF] hover:bg-[#A855F7] text-[#8B35E0] hover:text-white border-2 border-[#DFC4FE] shadow-[0_3px_0_0_#DFC4FE] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      >
                        <BookOpen className="w-4 h-4" />
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <Button
                      tone="playful"
                      variant={game.buttonVariant}
                      size="sm"
                      onClick={() => onSelectGame(game.id)}
                      icon={<Play className="w-3.5 h-3.5 fill-current" />}
                      className="flex-1"
                    >
                      Main Sekarang
                    </Button>
                    {game.hasRules && (
                      <button
                        type="button"
                        onClick={() => setRulesModalGame(game.id)}
                        title={`Lihat Aturan ${game.title}`}
                        aria-label={`Lihat Aturan ${game.title}`}
                        className="w-9 h-9 rounded-xl bg-[#F3F7FE] hover:bg-[#EAF3FF] text-[#287BFA] border-2 border-[#B6CEF5] shadow-[0_3px_0_0_#C7D8F4] active:translate-y-[2px] flex items-center justify-center transition-all cursor-pointer shrink-0"
                      >
                        <BookOpen className="w-4 h-4" />
                      </button>
                    )}
                  </>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Rightward Pagination Control when > 8 items */}
      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-2 pt-1">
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

      {/* Redesigned Playful Rules Modal for All Playable Games + Hidden Team */}
      <GameRulesModal
        isOpen={Boolean(rulesModalGame)}
        onClose={() => setRulesModalGame(null)}
        initialGameId={rulesModalGame || 'monopoli'}
        onPlayGame={(gid) => onSelectGame(gid)}
      />
    </section>
  );
};
