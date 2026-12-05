'use client';

import React, { useState } from 'react';
import { GameId } from '@gamehouse/shared';
import { Button } from '../../components/ui/Button';
import { 
  Play, 
  Users, 
  Sparkles, 
  Flame, 
  Trophy, 
  Zap, 
  Dices, 
  Swords, 
  Star,
  Layers,
  ArrowRight,
  Wrench,
  ShieldCheck,
  BookOpen,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Shuffle,
  Dice5,
  Crown,
  Eye,
  Repeat,
  Lock,
  Clock
} from 'lucide-react';
import {
  HiddenTeamRulesModal,
  HiddenTeamRulesTab,
} from '../games/hidden-team/components/HiddenTeamRulesModal';

interface PlayableGamesProps {
  onSelectGame: (gameId: GameId) => void;
}

export const PlayableGamesShowcase: React.FC<PlayableGamesProps> = ({ onSelectGame }) => {
  const [activeTab, setActiveTab] = useState<'all' | 'uno' | 'monopoli' | 'panjat-pinang' | 'ludo' | 'snake-ladder' | 'impostor-desa' | 'hidden-team'>('all');
  const [isHiddenTeamRulesOpen, setIsHiddenTeamRulesOpen] = useState(false);
  const [hiddenTeamRulesTab, setHiddenTeamRulesTab] = useState<HiddenTeamRulesTab>('flow');
  const [showInlineRoles, setShowInlineRoles] = useState(false);

  const openHiddenTeamRules = (tab: HiddenTeamRulesTab = 'flow') => {
    setHiddenTeamRulesTab(tab);
    setIsHiddenTeamRulesOpen(true);
  };

  return (
    <section className="w-full py-12 sm:py-20 px-3 sm:px-8 max-w-7xl mx-auto relative">
      {/* Background ambient lighting */}
      <div className="absolute top-1/4 left-10 w-96 h-96 bg-orange-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-10 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-12">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-black uppercase tracking-wider mb-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            🎮 Game Siap Dimainkan Sekarang
          </div>
          <h2 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
            Pilihan Mini-Game <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-400 via-pink-400 to-indigo-400">GameHouse</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl mt-1">
            Mainkan <strong className="text-amber-300">Monopoli Nusantara (4–6 Pemain)</strong>, <strong className="text-rose-300">UNO Party (4–10 Pemain)</strong>, <strong className="text-indigo-300">Ludo Party</strong>, dan <strong className="text-emerald-300">Ular Tangga 2.5D</strong> langsung di browser!
          </p>
        </div>

        {/* Tab Filter */}
        <div className="inline-flex p-1 bg-surface-elevated/80 border border-slate-700/80 rounded-2xl backdrop-blur-md self-start sm:self-auto flex-wrap gap-1">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-3 sm:px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'all'
                ? 'bg-indigo-600 text-white shadow-glow-primary'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Semua (7)
          </button>
          <button
            onClick={() => setActiveTab('monopoli')}
            className={`px-3 sm:px-4 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'monopoli'
                ? 'bg-amber-600 text-white shadow-glow-orange'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>🎩</span> Monopoli
          </button>
          <button
            onClick={() => setActiveTab('uno')}
            className={`px-3 sm:px-4 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'uno'
                ? 'bg-rose-600 text-white shadow-glow-orange'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>🃏</span> UNO Party
          </button>
          <button
            onClick={() => setActiveTab('panjat-pinang')}
            className={`px-3 sm:px-4 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'panjat-pinang'
                ? 'bg-amber-600 text-white shadow-glow-orange'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>🌴</span> Panjat Pinang
            <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
              Maint
            </span>
          </button>
          <button
            onClick={() => setActiveTab('ludo')}
            className={`px-3 sm:px-4 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'ludo'
                ? 'bg-indigo-600 text-white shadow-glow-primary'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>🎲</span> Ludo Party
          </button>
          <button
            onClick={() => setActiveTab('snake-ladder')}
            className={`px-3 sm:px-4 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'snake-ladder'
                ? 'bg-emerald-600 text-white shadow-glow-primary'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>🐍</span> Ular Tangga 2.5D
          </button>
          <button
            onClick={() => setActiveTab('impostor-desa')}
            className={`px-3 sm:px-4 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'impostor-desa'
                ? 'bg-emerald-600 text-white shadow-glow-primary'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>🌾</span> I'amPostor
            <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/40">
              Soon
            </span>
          </button>
          <button
            onClick={() => setActiveTab('hidden-team')}
            className={`px-3 sm:px-4 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'hidden-team'
                ? 'bg-rose-600 text-white shadow-glow-orange'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>🕵️</span> Hidden Team
            <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/40">
              Soon
            </span>
          </button>
        </div>
      </div>

      {/* Grid of Playable Games (2x2 balanced grid on desktop) */}
      <div className={`grid gap-6 sm:gap-8 items-stretch ${
        activeTab === 'all'
          ? 'grid-cols-1 lg:grid-cols-2 max-w-6xl mx-auto'
          : 'grid-cols-1 max-w-2xl mx-auto'
      }`}>
        
        {/* ========================================================= */}
        {/* GAME 0: UNO PARTY (4 - 10 PLAYERS, SUPABASE REALTIME) */}
        {/* ========================================================= */}
        {(activeTab === 'all' || activeTab === 'uno') && (
          <div className="group relative bg-surface border border-rose-500/45 rounded-3xl overflow-hidden shadow-2xl hover:border-rose-400 transition-all duration-300 flex flex-col justify-between">
            <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-rose-500 via-amber-400 to-cyan-400 z-20" />

            <div className="flex flex-col flex-1">
              <div className="relative w-full aspect-[16/9] sm:h-64 bg-slate-950 overflow-hidden">
                <img
                  src="/assets/gameplay/uno_party_banner.jpg"
                  alt="UNO Party 4-10 Pemain"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out opacity-95"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/35 to-transparent z-10" />
                <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-transparent z-10 pointer-events-none" />

                <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex flex-wrap gap-1.5 sm:gap-2 z-20">
                  <span className="px-3 py-1 rounded-full bg-emerald-500/90 text-white text-[11px] font-black uppercase tracking-wider backdrop-blur-md shadow-md flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                    Siap Dimainkan
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-cyan-600/90 text-white text-[11px] font-black tracking-wider backdrop-blur-md border border-white/20">
                    ⚡ MySQL Low-Latency
                  </span>
                </div>

                <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20">
                  <span className="px-3 py-1 rounded-full bg-surface-elevated/90 text-amber-300 text-xs font-black backdrop-blur-md border border-amber-500/40 shadow-lg flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> 4 - 10 Pemain
                  </span>
                </div>

                <div className="absolute bottom-3 left-4 sm:bottom-4 sm:left-6 z-20">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-2xl sm:text-3xl">🃏</span>
                    <h3 className="text-xl sm:text-2xl lg:text-3xl font-black text-white tracking-tight drop-shadow-md">
                      UNO Party Arena
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-rose-300 drop-shadow">
                    Kartu Holografik, Efek VFX Partikel &amp; 12 Karakter Memukau!
                  </p>
                </div>
              </div>

              <div className="p-5 sm:p-7 space-y-4 sm:space-y-5 flex-1 flex flex-col justify-between">
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed min-h-[48px]">
                  Pertarungan kartu UNO hingga 10 pemain! Nikmati kartu foil 3D berkilau, ledakan efek <span className="text-rose-400 font-bold">Wild +4</span> &amp; <span className="text-cyan-400 font-bold">Reverse</span>, tombol teriak &amp; tangkap UNO, serta leaderboard global MySQL berlatensi rendah!
                </p>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="p-2.5 rounded-2xl bg-surface-elevated border border-slate-700/80 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-rose-400 shrink-0" />
                    <div>
                      <div className="font-bold text-white text-[11px] sm:text-xs">Efek VFX</div>
                      <div className="text-[10px] text-slate-400">Partikel &amp; Foil</div>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-surface-elevated border border-slate-700/80 flex items-center gap-2">
                    <Zap className="w-4 h-4 text-emerald-400 shrink-0" />
                    <div>
                      <div className="font-bold text-white text-[11px] sm:text-xs">Ultra Cepat</div>
                      <div className="text-[10px] text-slate-400">MySQL Sync</div>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-surface-elevated border border-slate-700/80 flex items-center gap-2">
                    <Users className="w-4 h-4 text-amber-400 shrink-0" />
                    <div>
                      <div className="font-bold text-white text-[11px] sm:text-xs">4 - 10 Pemain</div>
                      <div className="text-[10px] text-slate-400">12 Karakter &amp; Bot</div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] font-bold text-slate-400 mr-1">Mode:</span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-[11px] font-bold">
                    Classic
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[11px] font-bold">
                    Turbo Stack (+2/+4)
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-purple-500/15 border border-purple-500/30 text-purple-300 text-[11px] font-bold">
                    Chaos 7-0
                  </span>
                </div>
              </div>
            </div>

            <div className="p-5 sm:p-7 pt-0 border-t border-slate-800/80 flex flex-col sm:flex-row items-center gap-3 mt-4">
              <Button
                variant="orange"
                size="lg"
                glow
                onClick={() => onSelectGame('uno')}
                icon={<Play className="w-4 h-4 fill-white" />}
                className="w-full font-black text-sm sm:text-base py-3"
              >
                Buat Room UNO Party (4-10 Pemain)
              </Button>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* GAME 1: PANJAT PINANG BATTLE (MAINTENANCE) */}
        {/* ========================================================= */}
        {(activeTab === 'all' || activeTab === 'panjat-pinang') && (
          <div className="group relative bg-surface border border-amber-500/40 rounded-3xl overflow-hidden shadow-2xl hover:border-amber-400/70 transition-all duration-300 flex flex-col justify-between opacity-95">
            {/* Top decorative gradient glow */}
            <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 z-20" />
            
            <div className="flex flex-col flex-1">
              {/* Visual Banner Area */}
              <div className="relative w-full aspect-[16/9] sm:h-64 bg-slate-950 overflow-hidden">
                <img
                  src="/assets/gameplay/panjat_pinang_battle_banner.jpg"
                  alt="Panjat Pinang Battle"
                  className="w-full h-full object-cover transition-transform duration-700 ease-out opacity-60 grayscale-[0.25]"
                />
                {/* Vignette Gradients */}
                <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/40 to-transparent z-10" />
                <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-transparent z-10 pointer-events-none" />
                
                {/* Central Maintenance Notice Overlay */}
                <div className="absolute inset-0 bg-slate-950/45 backdrop-blur-[1px] flex flex-col items-center justify-center z-20 pointer-events-none">
                  <div className="px-3.5 py-1.5 rounded-full bg-amber-500 text-slate-950 font-black text-xs uppercase tracking-wider shadow-2xl flex items-center gap-1.5 border border-amber-300 animate-pulse">
                    <Wrench className="w-3.5 h-3.5 text-slate-950" /> Dalam Pemeliharaan
                  </div>
                  <p className="text-[11px] font-bold text-amber-200 mt-1.5 drop-shadow">
                    Sementara tidak dapat dimainkan
                  </p>
                </div>

                {/* Badges on banner */}
                <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex flex-wrap gap-1.5 sm:gap-2 z-20">
                  <span className="px-3 py-1 rounded-full bg-amber-500 text-slate-950 text-[11px] font-black uppercase tracking-wider backdrop-blur-md shadow-md flex items-center gap-1.5 border border-amber-300">
                    <Wrench className="w-3 h-3 text-slate-950" />
                    Maintenance
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-red-600/80 text-white text-[11px] font-black tracking-wider backdrop-blur-md border border-white/20">
                    🇮🇩 Festival 17-an
                  </span>
                </div>

                <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20">
                  <span className="px-3 py-1 rounded-full bg-surface-elevated/90 text-amber-300 text-xs font-black backdrop-blur-md border border-amber-500/40 shadow-lg flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> 2 - 8 Pemain
                  </span>
                </div>

                {/* Bottom title over banner */}
                <div className="absolute bottom-3 left-4 sm:bottom-4 sm:left-6 z-20">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-2xl sm:text-3xl">🌴</span>
                    <h3 className="text-xl sm:text-2xl lg:text-3xl font-black text-white tracking-tight drop-shadow-md">
                      Panjat Pinang Battle
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-amber-300 drop-shadow">
                    Lomba Panjat Tiang Licin Tradisional Real-Time
                  </p>
                </div>
              </div>

              {/* Game Body Details */}
              <div className="p-5 sm:p-7 space-y-4 sm:space-y-5 flex-1 flex flex-col justify-between">
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed min-h-[48px]">
                  Rasakan keseruan lomba 17-an legendaris secara online! Jaga keseimbangan di atas tiang berlumur oli licin, pasang jebakan kulit pisang untuk menjatuhkan lawan, gunakan skill <span className="text-orange-400 font-bold">Iron Grip</span>, dan rebut hadiah sepeda di puncak tiang!
                </p>

                {/* Feature Chips */}
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="p-2.5 rounded-2xl bg-surface-elevated border border-slate-700/80 flex items-center gap-2">
                    <Zap className="w-4 h-4 text-orange-400 shrink-0" />
                    <div>
                      <div className="font-bold text-white text-[11px] sm:text-xs">6 Skill Taktis</div>
                      <div className="text-[10px] text-slate-400">Iron Grip & Traps</div>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-surface-elevated border border-slate-700/80 flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                    <div>
                      <div className="font-bold text-white text-[11px] sm:text-xs">3 Mode Lomba</div>
                      <div className="text-[10px] text-slate-400">Classic & Survival</div>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-surface-elevated border border-slate-700/80 flex items-center gap-2">
                    <Users className="w-4 h-4 text-indigo-400 shrink-0" />
                    <div>
                      <div className="font-bold text-white text-[11px] sm:text-xs">8 Karakter</div>
                      <div className="text-[10px] text-slate-400">Chibi Tradisional</div>
                    </div>
                  </div>
                </div>

                {/* Mini Mode Badges */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] font-bold text-slate-400 mr-1">Mode:</span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-red-500/15 border border-red-500/30 text-red-300 text-[11px] font-bold">
                    Classic Race (Balapan Cepat)
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-orange-500/15 border border-orange-500/30 text-orange-300 text-[11px] font-bold">
                    Survival Climb (Oli Ekstrem)
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-purple-500/15 border border-purple-500/30 text-purple-300 text-[11px] font-bold">
                    Skill Battle
                  </span>
                </div>
              </div>
            </div>

            {/* Action Footer */}
            <div className="p-5 sm:p-7 pt-0 border-t border-slate-800/80 flex flex-col sm:flex-row items-center gap-3 mt-4">
              <Button
                variant="secondary"
                size="lg"
                disabled
                icon={<Wrench className="w-4 h-4 text-amber-400" />}
                className="w-full font-black text-sm sm:text-base py-3 opacity-60 cursor-not-allowed bg-slate-800/80 border-slate-700 text-slate-400"
              >
                🛠️ Sedang Maintenance (Segera Kembali)
              </Button>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* GAME 2: LUDO PARTY */}
        {/* ========================================================= */}
        {(activeTab === 'all' || activeTab === 'ludo') && (
          <div className="group relative bg-surface border border-indigo-500/40 rounded-3xl overflow-hidden shadow-2xl hover:border-indigo-400 transition-all duration-300 flex flex-col justify-between">
            {/* Top decorative gradient glow */}
            <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 z-20" />
            
            <div className="flex flex-col flex-1">
              {/* Visual Banner Area */}
              <div className="relative w-full aspect-[16/9] sm:h-64 bg-slate-950 overflow-hidden">
                <img
                  src="/assets/gameplay/ludo_party_banner.jpg"
                  alt="Ludo Party"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out opacity-90"
                />
                {/* Vignette Gradients */}
                <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/40 to-transparent z-10" />
                <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-transparent z-10 pointer-events-none" />
                
                {/* Badges on banner */}
                <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex flex-wrap gap-1.5 sm:gap-2 z-20">
                  <span className="px-3 py-1 rounded-full bg-emerald-500/90 text-white text-[11px] font-black uppercase tracking-wider backdrop-blur-md shadow-md flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                    Siap Dimainkan
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-indigo-600/90 text-white text-[11px] font-black tracking-wider backdrop-blur-md border border-white/20">
                    🎲 Board Game Favorit
                  </span>
                </div>

                <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20">
                  <span className="px-3 py-1 rounded-full bg-surface-elevated/90 text-indigo-300 text-xs font-black backdrop-blur-md border border-indigo-500/40 shadow-lg flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> 2 - 4 Pemain
                  </span>
                </div>

                {/* Bottom title */}
                <div className="absolute bottom-3 left-4 sm:bottom-4 sm:left-6 z-20">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-2xl sm:text-3xl">🎲</span>
                    <h3 className="text-xl sm:text-2xl lg:text-3xl font-black text-white tracking-tight drop-shadow-md">
                      Ludo Party
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-indigo-300 drop-shadow">
                    Papan Permainan Klasik dengan Animasi Bidak & Dadu 3D
                  </p>
                </div>
              </div>

              {/* Game Body Details */}
              <div className="p-5 sm:p-7 space-y-4 sm:space-y-5 flex-1 flex flex-col justify-between">
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed min-h-[48px]">
                  Bawa keseruan game papan klasik ke layar browsermu! Lempar dadu angka 6 untuk keluar dari markas, serang dan tendang bidak lawan kembali ke base, berlindung di petak bintang aman, dan balapan sampai garis finish!
                </p>

                {/* Feature Chips */}
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="p-2.5 rounded-2xl bg-surface-elevated border border-slate-700/80 flex items-center gap-2">
                    <Dices className="w-4 h-4 text-indigo-400 shrink-0" />
                    <div>
                      <div className="font-bold text-white text-[11px] sm:text-xs">Dadu 3D Fisik</div>
                      <div className="text-[10px] text-slate-400">Lempar & Animasi Roll</div>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-surface-elevated border border-slate-700/80 flex items-center gap-2">
                    <Swords className="w-4 h-4 text-rose-400 shrink-0" />
                    <div>
                      <div className="font-bold text-white text-[11px] sm:text-xs">Makan Bidak</div>
                      <div className="text-[10px] text-slate-400">Tendang Lawan ke Base</div>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-surface-elevated border border-slate-700/80 flex items-center gap-2">
                    <Star className="w-4 h-4 text-amber-400 shrink-0" />
                    <div>
                      <div className="font-bold text-white text-[11px] sm:text-xs">Zona Bintang</div>
                      <div className="text-[10px] text-slate-400">Petak Aman Musuh</div>
                    </div>
                  </div>
                </div>

                {/* Mini Mode Badges */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] font-bold text-slate-400 mr-1">Mode:</span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-[11px] font-bold">
                    Classic Mode (4 Bidak Finis)
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold">
                    Quick Mode (2 Bidak Menang)
                  </span>
                </div>
              </div>
            </div>

            {/* Action Footer */}
            <div className="p-5 sm:p-7 pt-0 border-t border-slate-800/80 flex flex-col sm:flex-row items-center gap-3 mt-4">
              <Button
                variant="primary"
                size="lg"
                glow
                onClick={() => onSelectGame('ludo')}
                icon={<Play className="w-4 h-4 fill-white" />}
                className="w-full font-black text-sm sm:text-base py-3 bg-indigo-600 hover:bg-indigo-500 shadow-glow-primary"
              >
                Buat Room Ludo Party
              </Button>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* GAME 2B: ULAR TANGGA 2.5D (SIAP DIMAINKAN) */}
        {/* ========================================================= */}
        {(activeTab === 'all' || activeTab === 'snake-ladder') && (
          <div className="group relative bg-surface border border-emerald-500/45 rounded-3xl overflow-hidden shadow-2xl hover:border-emerald-400 transition-all duration-300 flex flex-col justify-between">
            <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 z-20" />

            <div className="flex flex-col flex-1">
              {/* Visual Banner Area */}
              <div className="relative w-full aspect-[16/9] sm:h-64 bg-slate-950 overflow-hidden">
                <img
                  src="/assets/gameplay/snake_ladder_banner.jpg"
                  alt="Ular Tangga 2.5D"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out opacity-95"
                />
                {/* Vignette Gradients */}
                <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/35 to-transparent z-10" />
                <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-transparent z-10 pointer-events-none" />

                <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex flex-wrap gap-1.5 sm:gap-2 z-20">
                  <span className="px-3 py-1 rounded-full bg-emerald-500/90 text-white text-[11px] font-black uppercase tracking-wider backdrop-blur-md shadow-md flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                    Siap Dimainkan
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-amber-500/90 text-slate-950 text-[11px] font-black tracking-wider backdrop-blur-md border border-white/20">
                    ✨ 2.5D Animasi Hidup
                  </span>
                </div>

                <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20">
                  <span className="px-3 py-1 rounded-full bg-surface-elevated/90 text-emerald-300 text-xs font-black backdrop-blur-md border border-emerald-500/40 shadow-lg flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> 2 - 6 Pemain
                  </span>
                </div>

                <div className="absolute bottom-3 left-4 sm:bottom-4 sm:left-6 z-20">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-2xl sm:text-3xl">🐍</span>
                    <h3 className="text-xl sm:text-2xl lg:text-3xl font-black text-white tracking-tight drop-shadow-md">
                      Ular Tangga 2.5D
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-emerald-300 drop-shadow">
                    Ular 2.5D Bergerak, Efek Naik Tangga & Meluncur Seru!
                  </p>
                </div>
              </div>

              <div className="p-5 sm:p-7 space-y-4 sm:space-y-5 flex-1 flex flex-col justify-between">
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed min-h-[48px]">
                  Permainan Ular Tangga klasik 1–100 untuk 2 hingga 6 pemain dengan papan 2.5D, ular bergerak interaktif, efek cahaya saat memanjat tangga, serta luncuran dramatis saat digigit ular menuju petak 100!
                </p>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="p-2.5 rounded-2xl bg-surface-elevated border border-slate-700/80 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                    <div>
                      <div className="font-bold text-white text-[11px] sm:text-xs">Ular 2.5D Hidup</div>
                      <div className="text-[10px] text-slate-400">Bergerak & Lidah</div>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-surface-elevated border border-slate-700/80 flex items-center gap-2">
                    <Zap className="w-4 h-4 text-amber-400 shrink-0" />
                    <div>
                      <div className="font-bold text-white text-[11px] sm:text-xs">Efek Naik/Turun</div>
                      <div className="text-[10px] text-slate-400">Partikel & Suara</div>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-surface-elevated border border-slate-700/80 flex items-center gap-2">
                    <Users className="w-4 h-4 text-cyan-400 shrink-0" />
                    <div>
                      <div className="font-bold text-white text-[11px] sm:text-xs">2 - 6 Pemain</div>
                      <div className="text-[10px] text-slate-400">Multiplayer & Bot</div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] font-bold text-slate-400 mr-1">Mode:</span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold">
                    Klasik (Pantul 100)
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] font-bold">
                    Cepat (Santai)
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[11px] font-bold">
                    Sulit (Ular Evolusi 🔥)
                  </span>
                </div>
              </div>
            </div>

            <div className="p-5 sm:p-7 pt-0 border-t border-slate-800/80 flex flex-col sm:flex-row items-center gap-3 mt-4">
              <Button
                variant="orange"
                size="lg"
                glow
                onClick={() => onSelectGame('snake-ladder')}
                icon={<Play className="w-4 h-4 fill-white" />}
                className="w-full font-black text-sm sm:text-base py-3"
              >
                Buat Room Ular Tangga 2.5D
              </Button>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* GAME 2C: MONOPOLI NUSANTARA (SIAP DIMAINKAN) */}
        {/* ========================================================= */}
        {(activeTab === 'all' || activeTab === 'monopoli') && (
          <div className="group relative bg-surface border border-amber-500/45 rounded-3xl overflow-hidden shadow-2xl hover:border-amber-400 transition-all duration-300 flex flex-col justify-between">
            <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-400 z-20" />

            <div className="flex flex-col flex-1">
              {/* Visual Banner Area */}
              <div className="relative w-full aspect-[16/9] sm:h-64 bg-slate-950 overflow-hidden">
                <img
                  src="/assets/gameplay/monopoli_party_banner.jpg"
                  alt="Monopoli Nusantara"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out opacity-95"
                />
                {/* Vignette Gradients */}
                <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/35 to-transparent z-10" />
                <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-transparent z-10 pointer-events-none" />

                <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex flex-wrap gap-1.5 sm:gap-2 z-20">
                  <span className="px-3 py-1 rounded-full bg-emerald-500/90 text-white text-[11px] font-black uppercase tracking-wider backdrop-blur-md shadow-md flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                    Baru &amp; Siap
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-amber-500/90 text-slate-950 text-[11px] font-black tracking-wider backdrop-blur-md border border-white/20">
                    ✨ Papan 2.5D &amp; Karakter 3D
                  </span>
                </div>

                <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20">
                  <span className="px-3 py-1 rounded-full bg-surface-elevated/90 text-amber-300 text-xs font-black backdrop-blur-md border border-amber-500/40 shadow-lg flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> 4 - 6 Pemain
                  </span>
                </div>

                <div className="absolute bottom-3 left-4 sm:bottom-4 sm:left-6 z-20">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-2xl sm:text-3xl">🎩</span>
                    <h3 className="text-xl sm:text-2xl lg:text-3xl font-black text-white tracking-tight drop-shadow-md">
                      Monopoli Nusantara
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-amber-300 drop-shadow">
                    Beli Kota Rupiah, Lelang, Bangun Hotel &amp; Negosiasi Trade!
                  </p>
                </div>
              </div>

              <div className="p-5 sm:p-7 space-y-4 sm:space-y-5 flex-1 flex flex-col justify-between">
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed min-h-[48px]">
                  Permainan Monopoli klasik 40 petak kota Nusantara lengkap untuk 4–6 pemain dengan mata uang Rupiah! Karakter 3D berjalan keliling papan 2.5D, 2 Dadu 3D, Lelang, Rumah &amp; Hotel, Gadai, Penjara, dan Trade!
                </p>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="p-2.5 rounded-2xl bg-surface-elevated border border-slate-700/80 flex items-center gap-2">
                    <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                    <div>
                      <div className="font-bold text-white text-[11px] sm:text-xs">Rumah &amp; Hotel</div>
                      <div className="text-[10px] text-slate-400">Bangun Merata</div>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-surface-elevated border border-slate-700/80 flex items-center gap-2">
                    <Repeat className="w-4 h-4 text-emerald-400 shrink-0" />
                    <div>
                      <div className="font-bold text-white text-[11px] sm:text-xs">Lelang &amp; Trade</div>
                      <div className="text-[10px] text-slate-400">Ekonomi Rupiah</div>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-surface-elevated border border-slate-700/80 flex items-center gap-2">
                    <Users className="w-4 h-4 text-cyan-400 shrink-0" />
                    <div>
                      <div className="font-bold text-white text-[11px] sm:text-xs">4 - 6 Pemain</div>
                      <div className="text-[10px] text-slate-400">Multiplayer &amp; Bot</div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] font-bold text-slate-400 mr-1">Mode:</span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] font-bold">
                    Klasik (Rp 1,5 Jt)
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold">
                    Mode Cepat (Jackpot Parkir ⚡)
                  </span>
                </div>
              </div>
            </div>

            <div className="p-5 sm:p-7 pt-0 border-t border-slate-800/80 flex flex-col sm:flex-row items-center gap-3 mt-4">
              <Button
                variant="orange"
                size="lg"
                glow
                onClick={() => onSelectGame('monopoli')}
                icon={<Play className="w-4 h-4 fill-white" />}
                className="w-full font-black text-sm sm:text-base py-3"
              >
                Buat Room Monopoli
              </Button>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* GAME 3: I'AMPOSTOR (COMING SOON) */}
        {/* ========================================================= */}
        {(activeTab === 'all' || activeTab === 'impostor-desa') && (
          <div className="group relative bg-surface border border-emerald-500/35 rounded-3xl overflow-hidden shadow-2xl hover:border-emerald-400/60 transition-all duration-300 flex flex-col justify-between opacity-95">
            {/* Top decorative gradient glow */}
            <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-emerald-500 via-teal-400 to-sky-400 z-20" />
            
            <div className="flex flex-col flex-1">
              {/* Visual Banner Area */}
              <div className="relative w-full aspect-[16/9] sm:h-64 bg-slate-950 overflow-hidden">
                <img
                  src="/assets/gameplay/impostor_desa_banner.jpg"
                  alt="I'amPostor"
                  className="w-full h-full object-cover transition-transform duration-700 ease-out opacity-65 grayscale-[0.2]"
                />
                {/* Vignette Gradients */}
                <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/40 to-transparent z-10" />
                <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-transparent z-10 pointer-events-none" />

                {/* Central Coming Soon Overlay */}
                <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-[1px] flex flex-col items-center justify-center z-20 pointer-events-none">
                  <div className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-sky-500 to-emerald-500 text-white font-black text-xs uppercase tracking-wider shadow-2xl flex items-center gap-1.5 border border-white/30">
                    <Clock className="w-3.5 h-3.5 text-white" /> Coming Soon
                  </div>
                  <p className="text-[11px] font-bold text-emerald-200 mt-1.5 drop-shadow">
                    Segera hadir di GameHouse
                  </p>
                </div>
                
                {/* Badges on banner */}
                <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex flex-wrap gap-1.5 sm:gap-2 z-20">
                  <span className="px-3 py-1 rounded-full bg-sky-500/90 text-white text-[11px] font-black uppercase tracking-wider backdrop-blur-md shadow-md flex items-center gap-1.5 border border-sky-300/40">
                    <Clock className="w-3 h-3 text-white" />
                    Coming Soon
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-amber-500/90 text-white text-[11px] font-black tracking-wider backdrop-blur-md border border-white/20">
                    🌾 Social Deduction Desa
                  </span>
                </div>

                <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20">
                  <span className="px-3 py-1 rounded-full bg-surface-elevated/90 text-emerald-300 text-xs font-black backdrop-blur-md border border-emerald-500/40 shadow-lg flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> 4 - 6 Pemain
                  </span>
                </div>

                {/* Bottom title */}
                <div className="absolute bottom-3 left-4 sm:bottom-4 sm:left-6 z-20">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-2xl sm:text-3xl">🌾</span>
                    <h3 className="text-xl sm:text-2xl lg:text-3xl font-black text-white tracking-tight drop-shadow-md">
                      I'amPostor
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-emerald-300 drop-shadow">
                    Satu kata rahasia, banyak kecurigaan. Siapa impostornya?
                  </p>
                </div>
              </div>

              {/* Game Body Details */}
              <div className="p-5 sm:p-7 space-y-4 sm:space-y-5 flex-1 flex flex-col justify-between">
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed min-h-[48px]">
                  Warga desa menerima kata rahasia yang sama (Sawah, Padi, Cangkul, dll), kecuali satu pemain yang menjadi impostor. Berikan petunjuk satu per satu secara bergiliran, diskusikan, lalu lakukan voting rahasia untuk menangkap impostor sebelum ia menebak kata rahasianya!
                </p>

                {/* Feature Chips */}
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="p-2.5 rounded-2xl bg-surface-elevated border border-slate-700/80 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                    <div>
                      <div className="font-bold text-white text-[11px] sm:text-xs">Kata Rahasia</div>
                      <div className="text-[10px] text-slate-400">5 Kategori Desa</div>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-surface-elevated border border-slate-700/80 flex items-center gap-2">
                    <Users className="w-4 h-4 text-amber-400 shrink-0" />
                    <div>
                      <div className="font-bold text-white text-[11px] sm:text-xs">Giliran Petunjuk</div>
                      <div className="text-[10px] text-slate-400">Maksimal 40 Karakter</div>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-surface-elevated border border-slate-700/80 flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-rose-400 shrink-0" />
                    <div>
                      <div className="font-bold text-white text-[11px] sm:text-xs">Tebakan Terakhir</div>
                      <div className="text-[10px] text-slate-400">Impostor Curi Kemenangan</div>
                    </div>
                  </div>
                </div>

                {/* Mini Mode Badges */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] font-bold text-slate-400 mr-1">Fitur:</span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold">
                    Voting Rahasia & Revote
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] font-bold">
                    4 - 6 Pemain Multiplayer
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-teal-500/15 border border-teal-500/30 text-teal-300 text-[11px] font-bold">
                    Avatar Chibi Pedesaan
                  </span>
                </div>
              </div>
            </div>

            {/* Action Footer */}
            <div className="p-5 sm:p-7 pt-0 border-t border-slate-800/80 flex flex-col sm:flex-row items-center gap-3 mt-4">
              <Button
                variant="secondary"
                size="lg"
                disabled
                icon={<Clock className="w-4 h-4 text-sky-400" />}
                className="w-full font-black text-sm sm:text-base py-3 opacity-65 cursor-not-allowed bg-slate-800/80 border-slate-700 text-slate-300"
              >
                🕒 Coming Soon (Segera Hadir)
              </Button>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* GAME 4: HIDDEN TEAM: SECRET ROLE (COMING SOON) */}
        {/* ========================================================= */}
        {(activeTab === 'all' || activeTab === 'hidden-team') && (
          <div className="group relative bg-surface border border-rose-500/35 rounded-3xl overflow-hidden shadow-2xl hover:border-rose-400/60 transition-all duration-300 flex flex-col justify-between opacity-95">
            {/* Top decorative gradient glow */}
            <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-rose-500 via-purple-500 to-indigo-500 z-20" />
            
            <div className="flex flex-col flex-1">
              {/* Visual Banner Area */}
              <div className="relative w-full aspect-[16/9] sm:h-64 bg-slate-950 overflow-hidden">
                <img
                  src="/assets/gameplay/hidden_team_banner.jpg"
                  alt="Hidden Team: Secret Role"
                  className="w-full h-full object-cover transition-transform duration-700 ease-out opacity-65 grayscale-[0.2]"
                />
                {/* Vignette Gradients */}
                <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/40 to-transparent z-10" />
                <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-transparent z-10 pointer-events-none" />

                {/* Central Coming Soon Overlay */}
                <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-[1px] flex flex-col items-center justify-center z-20 pointer-events-none">
                  <div className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-purple-600 to-rose-600 text-white font-black text-xs uppercase tracking-wider shadow-2xl flex items-center gap-1.5 border border-white/30">
                    <Clock className="w-3.5 h-3.5 text-white" /> Coming Soon
                  </div>
                  <p className="text-[11px] font-bold text-purple-200 mt-1.5 drop-shadow">
                    Segera hadir di GameHouse
                  </p>
                </div>
                
                {/* Badges on banner */}
                <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex flex-wrap gap-1.5 sm:gap-2 z-20">
                  <span className="px-3 py-1 rounded-full bg-purple-600/95 text-white text-[11px] font-black uppercase tracking-wider backdrop-blur-md shadow-md flex items-center gap-1.5 border border-purple-300/40">
                    <Clock className="w-3 h-3 text-white" />
                    Coming Soon
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-rose-600/90 text-white text-[11px] font-black tracking-wider backdrop-blur-md border border-white/20">
                    ✨ Game Baru Eksklusif
                  </span>
                </div>

                <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20 flex items-center gap-1.5 sm:gap-2">
                  <span className="px-2.5 sm:px-3 py-1 rounded-full bg-surface-elevated/90 text-rose-300 text-[11px] sm:text-xs font-black backdrop-blur-md border border-rose-500/40 shadow-lg flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> Tepat 6 Pemain
                  </span>
                  {/* Icon Baca Rules & Role */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openHiddenTeamRules('flow');
                    }}
                    className="px-2.5 sm:px-3 py-1 rounded-full bg-purple-950/95 hover:bg-purple-900 text-amber-300 hover:text-white text-[11px] sm:text-xs font-black backdrop-blur-md border border-amber-500/50 hover:border-amber-400 shadow-lg flex items-center gap-1.5 transition-all hover:scale-105 cursor-pointer"
                    title="Buka Panduan Rules & 6 Role"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-amber-400" />
                    <span>Rules & Role</span>
                  </button>
                </div>

                {/* Bottom title */}
                <div className="absolute bottom-3 left-4 sm:bottom-4 sm:left-6 z-20">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-2xl sm:text-3xl">🕵️</span>
                    <h3 className="text-xl sm:text-2xl lg:text-3xl font-black text-white tracking-tight drop-shadow-md">
                      Hidden Team: Secret Role
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-rose-300 drop-shadow">
                    Game Kartu Faksi Tersembunyi & Manuver Dewan Rahasia
                  </p>
                </div>
              </div>

              {/* Game Body Details */}
              <div className="p-5 sm:p-7 space-y-4 sm:space-y-5 flex-1 flex flex-col justify-between">
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed min-h-[48px]">
                  Enam pemain di dewan rahasia terbagi menjadi 3 faksi tersembunyi: <span className="text-rose-400 font-bold">RED</span>, <span className="text-sky-400 font-bold">BLUE</span>, dan <span className="text-purple-300 font-bold">NEUTRAL</span>. Amati aksi giliran, manfaatkan 6 role unik, tukar peran rahasia, dan manipulasi kotak suara untuk mendominasi Kartu Utama!
                </p>

                {/* Feature Chips (Interactive triggers to rules) */}
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div
                    onClick={() => openHiddenTeamRules('flow')}
                    className="p-2.5 rounded-2xl bg-surface-elevated border border-slate-700/80 hover:border-rose-500/60 transition-all cursor-pointer flex items-center gap-2 group shadow-sm"
                    title="Klik untuk mempelajari 3 Tim Rahasia"
                  >
                    <Layers className="w-4 h-4 text-rose-400 shrink-0 group-hover:scale-110 transition-transform" />
                    <div className="min-w-0">
                      <div className="font-bold text-white text-[11px] sm:text-xs flex items-center gap-1">
                        <span className="truncate">3 Tim Rahasia</span>
                        <HelpCircle className="w-3 h-3 text-rose-400 shrink-0" />
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">Red, Blue, & Neutral</div>
                    </div>
                  </div>

                  <div
                    onClick={() => openHiddenTeamRules('roles')}
                    className="p-2.5 rounded-2xl bg-surface-elevated border border-purple-500/40 hover:border-purple-400 transition-all cursor-pointer flex items-center gap-2 group shadow-sm"
                    title="Klik untuk melihat daftar 6 Role Unik"
                  >
                    <Sparkles className="w-4 h-4 text-purple-400 shrink-0 group-hover:scale-110 transition-transform" />
                    <div className="min-w-0">
                      <div className="font-bold text-white text-[11px] sm:text-xs flex items-center gap-1">
                        <span className="truncate">6 Unique Role</span>
                        <HelpCircle className="w-3 h-3 text-purple-400 shrink-0" />
                      </div>
                      <div className="text-[10px] text-purple-300 font-semibold truncate">Klik lihat detail</div>
                    </div>
                  </div>

                  <div
                    onClick={() => openHiddenTeamRules('flow')}
                    className="p-2.5 rounded-2xl bg-surface-elevated border border-slate-700/80 hover:border-indigo-400 transition-all cursor-pointer flex items-center gap-2 group shadow-sm"
                    title="Klik untuk mempelajari alur 8 fase ronde"
                  >
                    <Swords className="w-4 h-4 text-indigo-400 shrink-0 group-hover:scale-110 transition-transform" />
                    <div className="min-w-0">
                      <div className="font-bold text-white text-[11px] sm:text-xs flex items-center gap-1">
                        <span className="truncate">Alur & Voting</span>
                        <HelpCircle className="w-3 h-3 text-indigo-400 shrink-0" />
                      </div>
                      <div className="text-[10px] text-indigo-300 font-semibold truncate">8 Fase Dewan</div>
                    </div>
                  </div>
                </div>

                {/* Quick Inline Role & Game Flow Preview Toggle */}
                <div className="pt-0.5">
                  <button
                    type="button"
                    onClick={() => setShowInlineRoles(!showInlineRoles)}
                    className="w-full py-2 px-3 rounded-xl bg-purple-950/40 hover:bg-purple-950/60 border border-purple-500/40 hover:border-purple-400 text-purple-200 text-xs font-bold flex items-center justify-between transition-all cursor-pointer shadow-sm group"
                  >
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400 group-hover:rotate-12 transition-transform" />
                      <span className="font-extrabold text-amber-300">
                        {showInlineRoles
                          ? 'Sembunyikan Ringkasan 6 Role & Alur'
                          : 'Lihat Ringkasan 6 Role & Alur Permainan (Preview Langsung)'}
                      </span>
                    </div>
                    {showInlineRoles ? (
                      <ChevronUp className="w-4 h-4 text-purple-300" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-purple-300" />
                    )}
                  </button>

                  {/* Inline Expanded Details */}
                  {showInlineRoles && (
                    <div className="mt-3 p-3.5 sm:p-4 rounded-2xl bg-[#0e0c1a] border border-purple-900/60 space-y-3.5 text-xs animate-fade-in shadow-inner">
                      {/* 6 Roles Grid */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-black text-amber-400 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Daftar 6 Role Ability Unik
                          </span>
                          <span className="text-[10px] text-slate-400">
                            1 role per pemain (acak)
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                          <div className="p-2.5 rounded-xl bg-slate-900/80 border border-purple-500/30">
                            <div className="flex items-center justify-between font-bold text-white mb-0.5">
                              <span className="flex items-center gap-1.5">
                                <Shuffle className="w-3.5 h-3.5 text-purple-400" />
                                <span>Role 1 — Ability Swapper</span>
                              </span>
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-purple-950 text-purple-300 border border-purple-500/40">
                                🎴 Ability Swap
                              </span>
                            </div>
                            <p className="text-slate-400 text-[10px] leading-tight">
                              Menukar ability peran antara 2 pemain mana pun secara rahasia (slot kursi giliran tetap).
                            </p>
                          </div>

                          <div className="p-2.5 rounded-xl bg-slate-900/80 border border-emerald-500/30">
                            <div className="flex items-center justify-between font-bold text-white mb-0.5">
                              <span className="flex items-center gap-1.5">
                                <Dice5 className="w-3.5 h-3.5 text-emerald-400" />
                                <span>Role 2 — Voting Roller</span>
                              </span>
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/40">
                                🎲 Voting Roller
                              </span>
                            </div>
                            <p className="text-slate-400 text-[10px] leading-tight">
                              Server mengundi secara rahasia: BISA VOTE atau TIDAK BISA VOTE (peluang 50:50).
                            </p>
                          </div>

                          <div className="p-2.5 rounded-xl bg-slate-900/80 border border-amber-500/30">
                            <div className="flex items-center justify-between font-bold text-white mb-0.5">
                              <span className="flex items-center gap-1.5">
                                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                                <span>Role 3 — Vote Multiplier</span>
                              </span>
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-950 text-amber-300 border border-amber-500/40">
                                ✨ Vote Multiplier
                              </span>
                            </div>
                            <p className="text-slate-400 text-[10px] leading-tight">
                              Memberikan bonus +1 bobot suara untuk setiap kartu milik pemain target yang dipilih.
                            </p>
                          </div>

                          <div className="p-2.5 rounded-xl bg-slate-900/80 border border-pink-500/30">
                            <div className="flex items-center justify-between font-bold text-white mb-0.5">
                              <span className="flex items-center gap-1.5">
                                <Eye className="w-3.5 h-3.5 text-pink-400" />
                                <span>Role 4 — Vote Inspector</span>
                              </span>
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-pink-950 text-pink-300 border border-pink-500/40">
                                👁️ Vote Inspector
                              </span>
                            </div>
                            <p className="text-slate-400 text-[10px] leading-tight">
                              Mengambil 1 kartu acak yang telah diserahkan, lalu menentukan KEEP atau DISCARD.
                            </p>
                          </div>

                          <div className="p-2.5 rounded-xl bg-slate-900/80 border border-yellow-500/30">
                            <div className="flex items-center justify-between font-bold text-white mb-0.5">
                              <span className="flex items-center gap-1.5">
                                <Crown className="w-3.5 h-3.5 text-yellow-400" />
                                <span>Role 5 — Card Selector</span>
                              </span>
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-yellow-950 text-yellow-300 border border-yellow-500/40">
                                👑 Card Selector
                              </span>
                            </div>
                            <p className="text-slate-400 text-[10px] leading-tight">
                              Memilih 1 dari 2 Kartu Takdir Ronde (panji sasaran dirahasiakan hingga akhir ronde).
                            </p>
                          </div>

                          <div className="p-2.5 rounded-xl bg-slate-900/80 border border-rose-500/30">
                            <div className="flex items-center justify-between font-bold text-white mb-0.5">
                              <span className="flex items-center gap-1.5">
                                <Repeat className="w-3.5 h-3.5 text-rose-400" />
                                <span>Role 6 — Card Swapper</span>
                              </span>
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-rose-950 text-rose-300 border border-rose-500/40">
                                🔄 Card Swap
                              </span>
                            </div>
                            <p className="text-slate-400 text-[10px] leading-tight">
                              Menukar SELURUH 3 kartu mandat antara 2 pemain mana pun sebelum pemungutan suara.
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Game Flow Summary */}
                      <div className="pt-2 border-t border-slate-800">
                        <span className="font-black text-white uppercase tracking-wider text-[11px] block mb-1.5">
                          🔄 Cara Permainan Berjalan (8 Fase Tiap Ronde):
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-300">
                          <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700">1. Bagi 3 Mandat</span>
                          <span className="text-slate-600">→</span>
                          <span className="px-2 py-0.5 rounded bg-yellow-950/60 text-yellow-300 border border-yellow-500/30">2. Takdir (Role 5)</span>
                          <span className="text-slate-600">→</span>
                          <span className="px-2 py-0.5 rounded bg-indigo-950/60 text-indigo-300 border border-indigo-500/30">3. Aksi Slot 1-6</span>
                          <span className="text-slate-600">→</span>
                          <span className="px-2 py-0.5 rounded bg-emerald-950/60 text-emerald-300 border border-emerald-500/30">4. Voting Tertutup</span>
                          <span className="text-slate-600">→</span>
                          <span className="px-2 py-0.5 rounded bg-pink-950/60 text-pink-300 border border-pink-500/30">5. Manipulasi Kotak Suara</span>
                          <span className="text-slate-600">→</span>
                          <span className="px-2 py-0.5 rounded bg-purple-950/60 text-purple-300 border border-purple-500/30">6. Hitung Suara</span>
                          <span className="text-slate-600">→</span>
                          <span className="px-2 py-0.5 rounded bg-rose-950/60 text-rose-300 border border-rose-500/30">7. Buka Panji & Pemenang Ronde</span>
                        </div>
                      </div>

                      {/* Deep dive link */}
                      <div className="pt-2 flex justify-end">
                        <button
                          type="button"
                          onClick={() => openHiddenTeamRules('roles')}
                          className="text-amber-400 hover:text-amber-300 font-extrabold text-[11px] flex items-center gap-1 underline underline-offset-2 cursor-pointer"
                        >
                          <span>Buka Panduan Lengkap & Strategi Dewan (Pop-up Modal)</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Mini Mode Badges */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] font-bold text-slate-400 mr-1">Fitur:</span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-purple-500/15 border border-purple-500/30 text-purple-300 text-[11px] font-bold">
                    🤖 Mode Solo (AI Bot)
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[11px] font-bold">
                    3 Faksi Tersembunyi
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-[11px] font-bold">
                    Role & Card Swapping
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-slate-700/50 border border-slate-600/50 text-slate-300 text-[11px] font-bold">
                    Authoritative Voting
                  </span>
                </div>
              </div>
            </div>

            {/* Action Footer */}
            <div className="p-5 sm:p-7 pt-0 border-t border-slate-800/80 flex flex-col sm:flex-row items-center gap-3 mt-4">
              <Button
                variant="secondary"
                size="lg"
                disabled
                icon={<Clock className="w-4 h-4 text-purple-400" />}
                className="flex-1 w-full font-black text-sm sm:text-base py-3 opacity-65 cursor-not-allowed bg-slate-800/80 border-slate-700 text-slate-300"
              >
                🕒 Coming Soon (Segera Hadir)
              </Button>

              <button
                type="button"
                onClick={() => openHiddenTeamRules('flow')}
                className="w-full sm:w-auto px-4 py-3 rounded-2xl bg-surface-elevated/90 hover:bg-slate-800 text-amber-300 hover:text-white border border-amber-500/40 hover:border-amber-400 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer shrink-0"
                title="Buka Buku Aturan & Daftar 6 Role"
              >
                <BookOpen className="w-4 h-4 text-amber-400" />
                <span>Baca Rules & Role</span>
              </button>
            </div>
          </div>
        )}

      </div>

      {/* Feature Highlights Banner */}
      <div className="mt-10 sm:mt-14 p-5 sm:p-7 rounded-3xl bg-surface/60 border border-slate-800 backdrop-blur-md grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 text-center max-w-6xl mx-auto">
        <div className="space-y-1">
          <div className="text-2xl sm:text-3xl font-black text-amber-400">100%</div>
          <div className="text-xs sm:text-sm font-bold text-white">Browser Multiplayer</div>
          <div className="text-[11px] text-slate-400">Tanpa download/install</div>
        </div>
        <div className="space-y-1">
          <div className="text-2xl sm:text-3xl font-black text-emerald-400">&lt; 3 Detik</div>
          <div className="text-xs sm:text-sm font-bold text-white">Buat Room Instan</div>
          <div className="text-[11px] text-slate-400">Bagi link / kode 5 huruf</div>
        </div>
        <div className="space-y-1">
          <div className="text-2xl sm:text-3xl font-black text-indigo-400">24 Emote</div>
          <div className="text-xs sm:text-sm font-bold text-white">Reaksi & Taunt Animasi</div>
          <div className="text-[11px] text-slate-400">Ekspresikan gameplay-mu</div>
        </div>
        <div className="space-y-1">
          <div className="text-2xl sm:text-3xl font-black text-rose-400">Sinkron Realtime</div>
          <div className="text-xs sm:text-sm font-bold text-white">Node.js & Socket.IO</div>
          <div className="text-[11px] text-slate-400">Fisika & giliran presisi</div>
        </div>
      </div>

      {/* Hidden Team Rules & Roles Modal */}
      <HiddenTeamRulesModal
        isOpen={isHiddenTeamRulesOpen}
        onClose={() => setIsHiddenTeamRulesOpen(false)}
        initialTab={hiddenTeamRulesTab}
      />
    </section>
  );
};