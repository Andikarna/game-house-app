'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { GameId } from '@gamehouse/shared';
import { Button } from '../../components/ui/Button';
import {
  Play,
  Users,
  Wrench,
  Clock,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import {
  HiddenTeamRulesModal,
  HiddenTeamRulesTab,
} from '../games/hidden-team/components/HiddenTeamRulesModal';

interface PlayableGamesProps {
  onSelectGame: (gameId: GameId) => void;
}

type FilterTab = 'all' | 'playable' | 'board' | 'party' | 'upcoming';

interface GameCardConfig {
  id: GameId;
  title: string;
  emoji: string;
  subtitle: string;
  description: string;
  banner: string;
  players: string;
  categoryGroup: 'board' | 'party';
  status: 'playable' | 'maintenance' | 'coming-soon';
  accentGradient: string;
  borderClass: string;
  subtitleColor: string;
  chips: string[];
  ctaLabel: string;
  hasRulesModal?: boolean;
}

const PAGE_SIZE = 8;

const GAMES_LIST: GameCardConfig[] = [
  {
    id: 'uno',
    title: 'UNO Party Arena',
    emoji: '🃏',
    subtitle: 'Kartu Foil 3D & Efek VFX',
    description: 'Pertarungan kartu hingga 10 pemain! Wild +4, Turbo Stack, Chaos 7-0, & leaderboard.',
    banner: '/assets/gameplay/uno_party_banner.jpg',
    players: '4-10 Pemain',
    categoryGroup: 'party',
    status: 'playable',
    accentGradient: 'from-rose-500 via-amber-400 to-cyan-400',
    borderClass: 'border-rose-500/40 hover:border-rose-400',
    subtitleColor: 'text-rose-300',
    chips: ['Classic', 'Turbo +2/+4', 'Chaos 7-0'],
    ctaLabel: 'Buat Room UNO',
  },
  {
    id: 'monopoli',
    title: 'Monopoli Nusantara',
    emoji: '🎩',
    subtitle: 'Beli Kota Rupiah & Hotel',
    description: 'Papan 40 petak Nusantara! Lelang properti, bangun hotel, gadai & negosiasi trade.',
    banner: '/assets/gameplay/monopoli_party_banner.jpg',
    players: '4-6 Pemain',
    categoryGroup: 'board',
    status: 'playable',
    accentGradient: 'from-amber-500 via-yellow-400 to-emerald-400',
    borderClass: 'border-amber-500/40 hover:border-amber-400',
    subtitleColor: 'text-amber-300',
    chips: ['Klasik Rp 1,5Jt', 'Mode Cepat', 'Lelang & Trade'],
    ctaLabel: 'Buat Room Monopoli',
  },
  {
    id: 'ludo',
    title: 'Ludo Party',
    emoji: '🎲',
    subtitle: 'Papan Klasik & Dadu 3D',
    description: 'Lempar dadu 6 untuk keluar base, tendang bidak lawan & kejar petak finis!',
    banner: '/assets/gameplay/ludo_party_banner.jpg',
    players: '2-6 Pemain',
    categoryGroup: 'board',
    status: 'playable',
    accentGradient: 'from-blue-500 via-indigo-500 to-purple-500',
    borderClass: 'border-indigo-500/40 hover:border-indigo-400',
    subtitleColor: 'text-indigo-300',
    chips: ['Dadu 3D', 'Classic 4 Bidak', 'Quick 2 Bidak'],
    ctaLabel: 'Buat Room Ludo',
  },
  {
    id: 'snake-ladder',
    title: 'Ular Tangga 2.5D',
    emoji: '🐍',
    subtitle: 'Ular Hidup & Efek Naik Tangga',
    description: 'Balapan seru 1–100 bersama hingga 6 pemain dengan animasi 2.5D & mode evolusi.',
    banner: '/assets/gameplay/snake_ladder_banner.jpg',
    players: '2-6 Pemain',
    categoryGroup: 'board',
    status: 'playable',
    accentGradient: 'from-emerald-500 via-teal-400 to-amber-400',
    borderClass: 'border-emerald-500/40 hover:border-emerald-400',
    subtitleColor: 'text-emerald-300',
    chips: ['Klasik 100', 'Mode Cepat', 'Mode Sulit 🔥'],
    ctaLabel: 'Buat Room Ular Tangga',
  },
  {
    id: 'panjat-pinang',
    title: 'Panjat Pinang Battle',
    emoji: '🌴',
    subtitle: 'Lomba Panjat Tiang 17-an',
    description: 'Jaga keseimbangan di tiang oli licin, pasang jebakan & rebut hadiah puncak!',
    banner: '/assets/gameplay/panjat_pinang_battle_banner.jpg',
    players: '2-8 Pemain',
    categoryGroup: 'party',
    status: 'maintenance',
    accentGradient: 'from-amber-500 via-orange-500 to-amber-600',
    borderClass: 'border-amber-500/35 hover:border-amber-400/60',
    subtitleColor: 'text-amber-300',
    chips: ['6 Skill Taktis', '3 Mode Lomba'],
    ctaLabel: 'Sedang Maintenance',
  },
  {
    id: 'impostor-desa',
    title: "I'amPostor",
    emoji: '🌾',
    subtitle: 'Social Deduction Pedesaan',
    description: 'Satu kata rahasia desa, beri petunjuk bergiliran, & tangkap impostor sebelum menebak!',
    banner: '/assets/gameplay/impostor_desa_banner.jpg',
    players: '4-6 Pemain',
    categoryGroup: 'party',
    status: 'coming-soon',
    accentGradient: 'from-emerald-500 via-teal-400 to-sky-400',
    borderClass: 'border-sky-500/35 hover:border-sky-400/60',
    subtitleColor: 'text-emerald-300',
    chips: ['Kata Rahasia', 'Voting & Revote'],
    ctaLabel: 'Coming Soon',
  },
  {
    id: 'hidden-team',
    title: 'Hidden Team: Secret Role',
    emoji: '🕵️',
    subtitle: 'Dewan Rahasia 3 Faksi',
    description: 'Enam pemain, 3 tim rahasia (Red/Blue/Neutral), 6 role unik & voting dewan.',
    banner: '/assets/gameplay/hidden_team_banner.jpg',
    players: '6 Pemain',
    categoryGroup: 'party',
    status: 'coming-soon',
    accentGradient: 'from-rose-500 via-purple-500 to-indigo-500',
    borderClass: 'border-purple-500/35 hover:border-purple-400/60',
    subtitleColor: 'text-rose-300',
    chips: ['3 Tim', '6 Secret Roles'],
    ctaLabel: 'Coming Soon',
    hasRulesModal: true,
  },
];

export const PlayableGamesShowcase: React.FC<PlayableGamesProps> = ({ onSelectGame }) => {
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [page, setPage] = useState(1);
  const [isHiddenTeamRulesOpen, setIsHiddenTeamRulesOpen] = useState(false);
  const [hiddenTeamRulesTab, setHiddenTeamRulesTab] = useState<HiddenTeamRulesTab>('flow');

  const openHiddenTeamRules = (tab: HiddenTeamRulesTab = 'flow') => {
    setHiddenTeamRulesTab(tab);
    setIsHiddenTeamRulesOpen(true);
  };

  const filteredGames = useMemo(() => {
    switch (activeTab) {
      case 'playable':
        return GAMES_LIST.filter((g) => g.status === 'playable');
      case 'board':
        return GAMES_LIST.filter((g) => g.categoryGroup === 'board');
      case 'party':
        return GAMES_LIST.filter((g) => g.categoryGroup === 'party');
      case 'upcoming':
        return GAMES_LIST.filter((g) => g.status !== 'playable');
      default:
        return GAMES_LIST;
    }
  }, [activeTab]);

  const totalPages = Math.max(1, Math.ceil(filteredGames.length / PAGE_SIZE));
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const visibleGames = useMemo(
    () => filteredGames.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredGames, page]
  );

  const handleTabChange = (tab: FilterTab) => {
    setActiveTab(tab);
    setPage(1);
  };

  const playableCount = GAMES_LIST.filter((g) => g.status === 'playable').length;
  const upcomingCount = GAMES_LIST.filter((g) => g.status !== 'playable').length;

  return (
    <section className="w-full py-10 sm:py-14 px-3 sm:px-8 max-w-7xl mx-auto relative">
      {/* Subtle Ambient Glow */}
      <div className="absolute top-1/4 left-10 w-80 h-80 bg-orange-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-10 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header & Compact Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6 sm:mb-8">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-black uppercase tracking-wider mb-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            🎮 Koleksi Mini-Game GameHouse
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Pilih Game &amp;{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-400 via-pink-400 to-indigo-400">
              Main Bareng
            </span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl mt-1">
            Mainkan <strong className="text-rose-300">UNO Party</strong>, <strong className="text-amber-300">Monopoli</strong>, <strong className="text-indigo-300">Ludo Party</strong>, &amp; <strong className="text-emerald-300">Ular Tangga 2.5D</strong> langsung di browser!
          </p>
        </div>

        {/* Compact Single-Row Filter Pills + Pagination Indicator */}
        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <div className="inline-flex p-1 bg-surface-elevated/85 border border-slate-700/80 rounded-2xl backdrop-blur-md flex-wrap gap-1">
            {[
              { id: 'all' as FilterTab, label: `Semua (${GAMES_LIST.length})` },
              { id: 'playable' as FilterTab, label: `🟢 Siap Main (${playableCount})` },
              { id: 'board' as FilterTab, label: '🎲 Board' },
              { id: 'party' as FilterTab, label: '🃏 Kartu & Party' },
              { id: 'upcoming' as FilterTab, label: `🕒 Maint / Soon (${upcomingCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-indigo-600 text-white shadow-glow-primary'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="inline-flex items-center gap-1 bg-surface-elevated/85 border border-slate-700/80 rounded-xl p-1">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                aria-label="Halaman sebelumnya"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-[11px] font-black text-slate-300 px-1.5">
                {page}/{totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                aria-label="Halaman berikutnya"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Compact 4-Column Grid (Max 8 cards per page) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        {visibleGames.map((game) => {
          const isPlayable = game.status === 'playable';
          const isMaintenance = game.status === 'maintenance';
          const isComingSoon = game.status === 'coming-soon';

          return (
            <div
              key={game.id}
              className={`group relative bg-surface border rounded-2xl overflow-hidden shadow-xl transition-all duration-300 flex flex-col justify-between ${
                game.borderClass
              } ${!isPlayable ? 'opacity-90' : ''}`}
            >
              {/* Top Gradient Accent Bar */}
              <div className={`absolute top-0 inset-x-0 h-1 bg-gradient-to-r ${game.accentGradient} z-20`} />

              <div className="flex flex-col flex-1">
                {/* Compact Visual Banner */}
                <div className="relative w-full h-36 bg-slate-950 overflow-hidden">
                  <img
                    src={game.banner}
                    alt={game.title}
                    className={`w-full h-full object-cover transition-transform duration-500 ${
                      isPlayable
                        ? 'group-hover:scale-105 opacity-95'
                        : 'opacity-60 grayscale-[0.25]'
                    }`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/35 to-transparent z-10" />
                  <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-transparent z-10 pointer-events-none" />

                  {/* Maintenance / Coming Soon Center Pill */}
                  {!isPlayable && (
                    <div className="absolute inset-0 bg-slate-950/35 backdrop-blur-[1px] flex items-center justify-center z-20 pointer-events-none">
                      <span
                        className={`px-3 py-1 rounded-full font-black text-[10px] uppercase tracking-wider shadow-lg flex items-center gap-1 border ${
                          isMaintenance
                            ? 'bg-amber-500 text-slate-950 border-amber-300'
                            : 'bg-slate-900/90 text-sky-200 border-sky-400/50'
                        }`}
                      >
                        {isMaintenance ? (
                          <Wrench className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3 text-sky-400" />
                        )}
                        {isMaintenance ? 'Maintenance' : 'Coming Soon'}
                      </span>
                    </div>
                  )}

                  {/* Top Badges */}
                  <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1.5 z-20">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider backdrop-blur-md shadow flex items-center gap-1 ${
                        isPlayable
                          ? 'bg-emerald-500/90 text-white'
                          : isMaintenance
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-sky-500/90 text-white'
                      }`}
                    >
                      {isPlayable && <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />}
                      {isPlayable ? 'Siap' : isMaintenance ? 'Maint' : 'Soon'}
                    </span>

                    <span className="px-2 py-0.5 rounded-full bg-slate-950/80 text-slate-200 text-[10px] font-bold backdrop-blur-md border border-white/15 flex items-center gap-1">
                      <Users className="w-2.5 h-2.5 text-indigo-300" />
                      {game.players}
                    </span>
                  </div>

                  {/* Bottom Title over Banner */}
                  <div className="absolute bottom-2 left-3 right-3 z-20 flex items-center gap-1.5">
                    <span className="text-xl drop-shadow">{game.emoji}</span>
                    <h3 className="text-base font-black text-white tracking-tight truncate drop-shadow">
                      {game.title}
                    </h3>
                  </div>
                </div>

                {/* Compact Body */}
                <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                  <div>
                    <p className={`text-[11px] font-bold truncate mb-1 ${game.subtitleColor}`}>
                      {game.subtitle}
                    </p>
                    <p className="text-[11px] text-slate-400 leading-relaxed line-clamp-2 min-h-[34px]">
                      {game.description}
                    </p>
                  </div>

                  {/* Compact Feature Chips */}
                  <div className="flex flex-wrap gap-1">
                    {game.chips.map((chip) => (
                      <span
                        key={chip}
                        className="px-2 py-0.5 rounded-md bg-surface-elevated border border-slate-800 text-[10px] font-semibold text-slate-300"
                      >
                        {chip}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Compact Footer Action */}
              <div className="p-3.5 pt-0 flex items-center gap-2">
                {isPlayable ? (
                  <Button
                    variant="orange"
                    size="sm"
                    glow
                    onClick={() => onSelectGame(game.id)}
                    icon={<Play className="w-3.5 h-3.5 fill-white" />}
                    className="w-full font-black text-xs py-2"
                  >
                    {game.ctaLabel}
                  </Button>
                ) : (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled
                      icon={
                        isMaintenance ? (
                          <Wrench className="w-3.5 h-3.5 text-amber-400" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 text-sky-400" />
                        )
                      }
                      className="flex-1 font-bold text-xs py-2 opacity-60 cursor-not-allowed bg-slate-800/80 border-slate-700 text-slate-300"
                    >
                      {game.ctaLabel}
                    </Button>
                    {game.hasRulesModal && (
                      <button
                        type="button"
                        onClick={() => openHiddenTeamRules('flow')}
                        title="Lihat Rules & 6 Role"
                        className="px-2.5 py-2 rounded-xl bg-surface-elevated hover:bg-slate-800 text-amber-300 border border-amber-500/40 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Rules</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Horizontal Rightward Pagination (shown automatically when > 8 games) */}
      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-3 py-1.5 rounded-xl bg-surface-elevated border border-slate-700 text-xs font-bold text-slate-300 enabled:hover:border-indigo-500/60 enabled:hover:text-white disabled:opacity-35 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Prev</span>
          </button>

          <div className="flex items-center gap-1">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPage(p)}
                className={`w-8 h-8 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  p === page
                    ? 'bg-orange-500 text-white shadow-glow-orange'
                    : 'bg-surface-elevated border border-slate-700 text-slate-400 hover:text-white'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="px-3 py-1.5 rounded-xl bg-surface-elevated border border-slate-700 text-xs font-bold text-slate-300 enabled:hover:border-indigo-500/60 enabled:hover:text-white disabled:opacity-35 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Hidden Team Rules & Roles Modal */}
      <HiddenTeamRulesModal
        isOpen={isHiddenTeamRulesOpen}
        onClose={() => setIsHiddenTeamRulesOpen(false)}
        initialTab={hiddenTeamRulesTab}
      />
    </section>
  );
};
