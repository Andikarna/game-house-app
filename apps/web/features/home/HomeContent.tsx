'use client';

import React, { useEffect, useState } from 'react';
import { GameHouseLogo } from '../../components/branding/GameHouseLogo';
import { Button } from '../../components/ui/Button';
import { MusicControl } from '../../components/audio/MusicControl';
import { HeroSection } from './HeroSection';
import { PlayableGamesShowcase } from './PlayableGamesShowcase';
import { RoomList } from './RoomList';
import { CharacterShowcase } from './CharacterShowcase';
import { ExploreGames } from './ExploreGames';
import { HowToPlay } from './HowToPlay';
import { CreateRoomModal } from './CreateRoomModal';
import { JoinRoomModal } from './JoinRoomModal';
import { ToastContainer } from '../../components/ui/ToastContainer';
import { useSocket } from '../../hooks/useSocket';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { soundManager } from '../../components/audio/SoundManager';
import { GameId, PublicRoomSummary } from '@gamehouse/shared';
import { Plus, LogIn, Heart } from 'lucide-react';
import { GameObjectProp } from '../../components/design/DesignAssets';

export const HomeContent: React.FC = () => {
  useSocket();
  const { isMuted } = useSettingsStore();
  const [createOpen, setCreateOpen] = useState(false);
  const [createInitialGameId, setCreateInitialGameId] = useState<GameId>('uno');
  const [createAutoFillBots, setCreateAutoFillBots] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinInitialCode, setJoinInitialCode] = useState('');
  const [joinRoomPreview, setJoinRoomPreview] = useState<PublicRoomSummary | null>(null);
  const [removedRoomCode, setRemovedRoomCode] = useState<string | null>(null);
  const [stats, setStats] = useState({ onlinePlayers: 18, activeRooms: 4 });

  useEffect(() => {
    if (!isMuted) {
      soundManager.startBGM();
    }
  }, [isMuted]);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await fetch('/api/health');
        if (res.ok) {
          const data = await res.json();
          if (data.stats) {
            setStats({
              onlinePlayers: Math.max(12, data.stats.onlinePlayers),
              activeRooms: Math.max(2, data.stats.activeRooms),
            });
          }
        }
      } catch {
        // Fallback to active demo numbers
      }
    };

    fetchStats();
    const interval = setInterval(fetchStats, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleOpenCreate = (gameId?: GameId, autoFillBots?: boolean) => {
    setCreateInitialGameId(gameId || 'uno');
    setCreateAutoFillBots(Boolean(autoFillBots));
    setCreateOpen(true);
  };

  const handleOpenJoin = (code?: string, room?: PublicRoomSummary) => {
    setJoinInitialCode(code || '');
    setJoinRoomPreview(room || null);
    setJoinOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#EAF3FF] text-[#26324A] flex flex-col relative selection:bg-[#287BFA] selection:text-white">
      <ToastContainer />

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 px-3 sm:px-6 pt-3 pointer-events-none">
        <div className="max-w-7xl mx-auto px-4 sm:px-5 h-16 sm:h-[70px] flex items-center justify-between rounded-3xl bg-white/95 border-2 border-[#D5E3FA] shadow-[0_8px_24px_-8px_rgba(38,50,74,0.12),0_4px_0_0_#D5E3FA] pointer-events-auto">
          <GameHouseLogo size="sm" tone="playful" />

          {/* Desktop Center Anchor Nav */}
          <nav className="hidden lg:flex items-center gap-1.5 text-sm font-extrabold text-[#566582]">
            {[
              { href: '#games-showcase', label: 'Koleksi Game' },
              { href: '#room-list', label: 'Daftar Room' },
              { href: '#characters', label: 'Karakter' },
              { href: '#how-to-play', label: 'Cara Main' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="px-3.5 py-2 rounded-2xl hover:bg-[#EAF3FF] hover:text-[#287BFA] transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <MusicControl variant="playful" compact />
            <Button
              tone="playful"
              variant="secondary"
              size="sm"
              onClick={() => handleOpenJoin()}
              icon={<LogIn className="w-4 h-4 text-[#287BFA]" />}
            >
              <span className="hidden sm:inline">Masuk Room</span>
              <span className="sm:hidden">Masuk</span>
            </Button>
            <Button
              tone="playful"
              variant="orange"
              size="sm"
              onClick={() => handleOpenCreate()}
              icon={<Plus className="w-4 h-4" />}
            >
              <span className="hidden sm:inline">Buat Room</span>
              <span className="sm:hidden">Buat</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-24 sm:pb-12">
        <HeroSection
          onCreateRoom={(id) => handleOpenCreate(id)}
          onJoinRoom={() => handleOpenJoin()}
          onlinePlayers={stats.onlinePlayers}
          activeRooms={stats.activeRooms}
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-20 sm:space-y-24 mt-6">
          {/* Playable Mini-Game Showcase */}
          <section id="games-showcase" className="scroll-mt-24">
            <PlayableGamesShowcase
              onSelectGame={(gameId) => handleOpenCreate(gameId)}
            />
          </section>

          {/* Active Public Rooms */}
          <section id="room-list" className="scroll-mt-24">
            <RoomList
              onCreateRoom={() => handleOpenCreate()}
              onJoinRoom={(room) => handleOpenJoin(room.code, room)}
              removedCode={removedRoomCode}
            />
          </section>

          {/* Character Lineup & Expression Stage */}
          <section id="characters" className="scroll-mt-24">
            <CharacterShowcase />
          </section>

          {/* Other Party Games Catalog */}
          <ExploreGames onSelectGame={(gameId) => handleOpenCreate(gameId)} />

          {/* How To Play & Tips */}
          <HowToPlay />
        </div>
      </main>

      {/* Mobile Sticky Bottom CTA */}
      <div className="sm:hidden fixed bottom-0 left-0 right-0 p-3 bg-white/95 border-t-2 border-[#D5E3FA] z-30 flex items-center gap-2.5 pb-safe shadow-[0_-8px_24px_rgba(38,50,74,0.08)]">
        <Button
          tone="playful"
          variant="secondary"
          size="md"
          onClick={() => handleOpenJoin()}
          icon={<LogIn className="w-4 h-4 text-[#287BFA]" />}
          className="flex-1"
        >
          Masuk Room
        </Button>
        <Button
          tone="playful"
          variant="orange"
          size="md"
          onClick={() => handleOpenCreate()}
          icon={<Plus className="w-4 h-4" />}
          className="flex-1"
        >
          Buat Room
        </Button>
      </div>

      {/* Footer */}
      <footer className="mt-16 border-t-2 border-[#D5E3FA] py-8 px-4 sm:px-6 bg-white">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <GameObjectProp kind="crown" alt="Mahkota GameHouse" size={32} />
            <GameHouseLogo size="sm" tone="playful" />
          </div>
          <p className="text-xs font-bold text-[#566582] flex items-center gap-1.5 text-center">
            Dibuat dengan <Heart className="w-3.5 h-3.5 text-[#FF6B9A] fill-[#FF6B9A]" /> untuk mabar seru GameHouse Nusantara.
          </p>
        </div>
      </footer>

      {/* Modals */}
      <CreateRoomModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        initialGameId={createInitialGameId}
        initialAutoFillBots={createAutoFillBots}
      />

      <JoinRoomModal
        isOpen={joinOpen}
        onClose={() => {
          setJoinOpen(false);
          setJoinRoomPreview(null);
        }}
        initialCode={joinInitialCode}
        roomPreview={joinRoomPreview}
        onRoomUnavailable={(code) => {
          setRemovedRoomCode(code);
          setJoinOpen(false);
          setJoinRoomPreview(null);
        }}
      />
    </div>
  );
};
