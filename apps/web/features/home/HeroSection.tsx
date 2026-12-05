'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { GameObjectProp, NusantaraSkyBackdrop } from '../../components/design/DesignAssets';
import { GameId } from '@gamehouse/shared';
import { Sparkles, Users, Gamepad2, Zap, KeyRound } from 'lucide-react';

interface HeroSectionProps {
  onCreateRoom: (gameId?: GameId) => void;
  onJoinRoom: () => void;
  onlinePlayers?: number;
  activeRooms?: number;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  onCreateRoom,
  onJoinRoom,
  onlinePlayers = 24,
  activeRooms = 4,
}) => {
  return (
    <section className="relative overflow-hidden pt-6 pb-12 sm:pt-10 sm:pb-16">
      <NusantaraSkyBackdrop className="absolute inset-0" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Column: Playful Headline, Badges & Primary Actions */}
          <div className="lg:col-span-7 min-w-0 text-center lg:text-left">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5 mb-5"
            >
              <StatusBadge tone="green" pulse>
                <Users className="w-3.5 h-3.5 inline mr-1" />
                {onlinePlayers} Pemain Online • {activeRooms} Room Aktif
              </StatusBadge>
              <StatusBadge tone="orange" icon={<Sparkles className="w-3.5 h-3.5" />}>
                Nusantara Fantasy Arena
              </StatusBadge>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.05 }}
              className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#26324A] leading-[1.08]"
            >
              Main Bareng.{' '}
              <span className="block sm:inline text-[#287BFA]">
                Seru-seruan
              </span>{' '}
              <span className="text-[#FF8A26]">Bareng!</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.1 }}
              className="mt-4 sm:mt-5 max-w-xl mx-auto lg:mx-0 text-sm sm:text-base md:text-lg text-[#566582] font-bold leading-relaxed"
            >
              Kumpulkan temanmu di dunia pulau ceria GameHouse! Mainkan Monopoli Nusantara, UNO Party, Ludo, hingga Ular Tangga 2.5D langsung dari browser tanpa instalasi.
            </motion.p>

            {/* Primary & Secondary 3D Tactile Buttons */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.15 }}
              className="mt-7 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3.5"
            >
              <Button
                tone="playful"
                variant="orange"
                size="xl"
                onClick={() => onCreateRoom()}
                icon={<Gamepad2 className="w-5 h-5" />}
                className="w-full sm:w-auto"
              >
                Buat Party Room
              </Button>

              <Button
                tone="playful"
                variant="secondary"
                size="xl"
                onClick={onJoinRoom}
                icon={<KeyRound className="w-5 h-5 text-[#287BFA]" />}
                className="w-full sm:w-auto"
              >
                Masuk Pakai Kode
              </Button>
            </motion.div>

            {/* Friendly Highlight Pills */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.45, delay: 0.25 }}
              className="mt-7 flex flex-wrap items-center justify-center lg:justify-start gap-3"
            >
              {[
                { label: 'Gratis & Tanpa Install', color: 'bg-[#E7F9F2] text-[#0E8F63] border-[#A7EBCE]', icon: '⚡' },
                { label: 'Support Bot AI Pintar', color: 'bg-[#F5EDFF] text-[#8B35E0] border-[#DFC4FE]', icon: '🤖' },
                { label: 'Main di HP & Desktop', color: 'bg-[#FFEAF1] text-[#D63B6F] border-[#FFC0D4]', icon: '📱' },
              ].map((pill) => (
                <span
                  key={pill.label}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border text-xs font-extrabold shadow-sm ${pill.color}`}
                >
                  <span>{pill.icon}</span>
                  {pill.label}
                </span>
              ))}
            </motion.div>
          </div>

          {/* Right Column: Toy-Box Casual Party Showcase Card (Game Objects + Chibi Squad) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.12 }}
            className="lg:col-span-5 min-w-0"
          >
            <div className="relative rounded-3xl bg-white/95 border-2 border-[#C7D8F4] p-5 sm:p-6 shadow-[0_18px_40px_-10px_rgba(38,50,74,0.16),0_6px_0_0_#C7D8F4]">
              {/* Top Floating Ribbon Badge */}
              <div className="flex items-center justify-between gap-2 mb-4">
                <StatusBadge tone="purple" icon={<Zap className="w-3.5 h-3.5" />}>
                  Arena Pesta Real-Time
                </StatusBadge>
                <span className="text-xs font-extrabold text-[#566582]">
                  Hingga 10 Pemain
                </span>
              </div>

              {/* Playful Stage Box with Chibi Mascot + Game Objects */}
              <div className="relative rounded-2xl bg-[#EAF3FF] border-2 border-[#D5E3FA] p-3.5 sm:p-5 overflow-hidden">
                <div className="flex items-center justify-between gap-2 relative z-10">
                  <div className="flex items-center -space-x-2.5 sm:-space-x-3">
                    {['budi', 'rara', 'koko', 'siti'].map((charId, idx) => (
                      <div
                        key={charId}
                        className="w-11 h-11 sm:w-16 sm:h-16 rounded-2xl border-2 border-white bg-white shadow-md overflow-hidden"
                        style={{ zIndex: 10 - idx }}
                      >
                        <img
                          src={`/assets/characters/${charId}/avatar.png`}
                          alt={charId}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ))}
                  </div>

                  <motion.div
                    animate={{ y: [0, -6, 0] }}
                    transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
                    className="shrink-0"
                  >
                    <GameObjectProp kind="starsConfetti" alt="Bintang dan konfeti" size={54} className="sm:w-[68px] sm:h-[68px]" />
                  </motion.div>
                </div>

                {/* Isolated 3D Game Object Tray */}
                <div className="mt-4 pt-3.5 border-t-2 border-white/80 grid grid-cols-4 gap-1.5 sm:gap-2">
                  {[
                    { kind: 'dice' as const, label: 'Dadu', bg: 'bg-white' },
                    { kind: 'coins' as const, label: 'Koin', bg: 'bg-white' },
                    { kind: 'trophy' as const, label: 'Trofi', bg: 'bg-white' },
                    { kind: 'chest' as const, label: 'Harta', bg: 'bg-white' },
                  ].map((obj) => (
                    <div
                      key={obj.kind}
                      className={`${obj.bg} rounded-2xl p-1.5 sm:p-2 border border-[#D5E3FA] flex flex-col items-center justify-center shadow-sm hover:-translate-y-0.5 transition-transform`}
                    >
                      <GameObjectProp kind={obj.kind} alt={obj.label} size={34} className="sm:w-[42px] sm:h-[42px]" />
                      <span className="mt-1 text-[10px] font-extrabold text-[#26324A]">
                        {obj.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Quick Start Shortcut Footer */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 px-1">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <GameObjectProp kind="crown" alt="Juara" size={30} />
                  <div className="min-w-0">
                    <p className="text-xs font-black text-[#26324A] truncate">
                      Langsung Mabar atau Solo AI
                    </p>
                    <p className="text-[11px] font-bold text-[#566582] truncate">
                      Bagikan kode 5 digit atau gabung room
                    </p>
                  </div>
                </div>
                <a
                  href="#room-list"
                  className="shrink-0 px-3 py-1.5 rounded-xl bg-[#EAF3FF] hover:bg-[#DCEBFF] text-[#287BFA] text-xs font-extrabold border border-[#B6CEF5] transition-colors"
                >
                  Lihat Room →
                </a>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
