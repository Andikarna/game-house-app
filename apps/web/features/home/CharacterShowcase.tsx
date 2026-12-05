'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  AVATAR_OPTIONS,
  EMOTE_LIST,
  AvatarId,
  PRIMARY_AVATARS,
  normalizeAvatarId,
} from '@gamehouse/shared';
import { ClimberAvatarIcon } from '../../components/ui/AvatarSelector';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { GameObjectProp } from '../../components/design/DesignAssets';
import { Sparkles, Smile } from 'lucide-react';

type CharacterMood = 'happy' | 'surprised' | 'sad' | 'victory';

const MOOD_PRESETS: {
  id: CharacterMood;
  label: string;
  emoji: string;
  ringColor: string;
  badgeBg: string;
  caption: string;
}[] = [
  {
    id: 'happy',
    label: 'Happy',
    emoji: '😄',
    ringColor: '#20B981',
    badgeBg: 'bg-[#E7F9F2] text-[#0E8F63] border-[#A7EBCE]',
    caption: 'Siap mabar & tebar senyuman di lobby!',
  },
  {
    id: 'surprised',
    label: 'Surprised',
    emoji: '😲',
    ringColor: '#FF8A26',
    badgeBg: 'bg-[#FFF3E6] text-[#D46000] border-[#FFD3AC]',
    caption: 'Kaget kena kartu Wild +4 atau ular panjang!',
  },
  {
    id: 'sad',
    label: 'Sad',
    emoji: '😢',
    ringColor: '#287BFA',
    badgeBg: 'bg-[#EAF3FF] text-[#1D64D8] border-[#B6CEF5]',
    caption: 'Saat bidak tertendang balik ke markas...',
  },
  {
    id: 'victory',
    label: 'Victory',
    emoji: '🏆',
    ringColor: '#A855F7',
    badgeBg: 'bg-[#F5EDFF] text-[#8B35E0] border-[#DFC4FE]',
    caption: 'Selebrasi juara podium GameHouse Nusantara!',
  },
];

export const CharacterShowcase: React.FC = () => {
  const [activeId, setActiveId] = useState<AvatarId>('budi');
  const [activeMood, setActiveMood] = useState<CharacterMood>('happy');
  const primaryOptions = PRIMARY_AVATARS.map(
    (id) => AVATAR_OPTIONS.find((opt) => opt.id === id) || AVATAR_OPTIONS[0]
  );
  const normActiveId = normalizeAvatarId(activeId);
  const activeMeta =
    AVATAR_OPTIONS.find((a) => a.id === normActiveId) || AVATAR_OPTIONS[0];
  const moodMeta =
    MOOD_PRESETS.find((m) => m.id === activeMood) || MOOD_PRESETS[0];

  return (
    <section className="space-y-7">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto space-y-2.5">
        <StatusBadge tone="pink" icon={<Smile className="w-3.5 h-3.5" />}>
          {primaryOptions.length} Chibi Nusantara • 4 Ekspresi & {EMOTE_LIST.length} Emote
        </StatusBadge>
        <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#26324A] tracking-tight">
          Pilih Jagoan &{' '}
          <span className="text-[#FF6B9A]">Ekspresikan Dirimu</span>
        </h2>
        <p className="text-sm sm:text-base text-[#566582] font-semibold">
          Karakter chibi lokal dengan kostum khas Indonesia yang ekspresif, ceria, dan siap meramaikan arena pesta!
        </p>
      </div>

      {/* Main White Stage Container */}
      <div className="rounded-3xl bg-white border-2 border-[#C7D8F4] p-4 sm:p-7 shadow-[0_12px_30px_-8px_rgba(38,50,74,0.10),0_6px_0_0_#D5E3FA]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left: 8-Character Chibi Grid */}
          <div className="lg:col-span-7 grid grid-cols-4 gap-2 sm:gap-4">
            {primaryOptions.map((char) => {
              const isSelected = normActiveId === char.id;
              return (
                <button
                  key={char.id}
                  type="button"
                  onClick={() => setActiveId(char.id)}
                  className={`group relative rounded-2xl p-1.5 sm:p-3 border-2 flex flex-col items-center transition-all duration-150 cursor-pointer min-w-0 ${
                    isSelected
                      ? 'bg-[#EAF3FF] border-[#287BFA] -translate-y-1 shadow-[0_5px_0_0_#287BFA]'
                      : 'bg-[#F3F7FE] border-[#D5E3FA] hover:border-[#287BFA] hover:bg-white shadow-[0_3px_0_0_#D5E3FA]'
                  }`}
                >
                  <ClimberAvatarIcon avatar={char.id} size={46} className="sm:!w-[60px] sm:!h-[60px]" />
                  <span
                    className={`mt-1.5 sm:mt-2 text-[11px] sm:text-sm font-black truncate w-full text-center ${
                      isSelected ? 'text-[#1D64D8]' : 'text-[#26324A]'
                    }`}
                  >
                    {char.name}
                  </span>
                  <span className="text-[9px] sm:text-[10px] font-extrabold text-[#7B8AA6] truncate w-full text-center">
                    {char.subtitle}
                  </span>

                  {isSelected && (
                    <span className="absolute -top-1.5 -right-1.5 w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#FF8A26] text-white border-2 border-white flex items-center justify-center text-[10px] sm:text-[11px] shadow-md">
                      ★
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right: Interactive Spotlight & Mood Expressions */}
          <div className="lg:col-span-5">
            <motion.div
              key={`${activeMeta.id}-${activeMood}`}
              initial={{ opacity: 0.7, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.2 }}
              className="rounded-3xl bg-[#F4F8FF] border-2 border-[#B6CEF5] p-5 flex flex-col items-center text-center relative overflow-hidden"
            >
              <div className="w-full flex items-center justify-between gap-2 mb-3">
                <span
                  className="px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider border"
                  style={{
                    backgroundColor: `${activeMeta.color}1A`,
                    color: activeMeta.color,
                    borderColor: `${activeMeta.color}55`,
                  }}
                >
                  {activeMeta.subtitle}
                </span>
                <GameObjectProp kind="starsConfetti" alt="" size={36} />
              </div>

              {/* Portrait with Mood Reaction Badge */}
              <div className="relative my-2">
                <div
                  className="p-2 rounded-3xl bg-white border-4 shadow-md"
                  style={{ borderColor: moodMeta.ringColor }}
                >
                  <ClimberAvatarIcon avatar={activeMeta.id} size={108} showBadge />
                </div>
                <span
                  className={`absolute -top-3 -right-4 px-2.5 py-1 rounded-full border-2 text-xs font-black shadow-md flex items-center gap-1 ${moodMeta.badgeBg}`}
                >
                  <span className="text-base leading-none">{moodMeta.emoji}</span>
                  <span>{moodMeta.label}</span>
                </span>
              </div>

              <h3 className="font-display text-2xl font-bold text-[#26324A] mt-2">
                {activeMeta.name}
              </h3>
              <p className="text-xs sm:text-sm font-bold text-[#566582] mt-1 max-w-xs">
                {activeMeta.tagline}
              </p>

              {/* Expression Switcher Pills */}
              <div className="mt-4 w-full">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#7B8AA6] block mb-2">
                  Cek Ekspresi Karakter
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {MOOD_PRESETS.map((m) => {
                    const active = activeMood === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setActiveMood(m.id)}
                        className={`py-1.5 px-1 rounded-xl border-2 text-[11px] font-extrabold transition-all flex flex-col items-center gap-0.5 cursor-pointer ${
                          active
                            ? 'bg-white border-[#287BFA] text-[#26324A] shadow-[0_2px_0_0_#287BFA]'
                            : 'bg-white/70 border-[#D5E3FA] text-[#566582] hover:bg-white'
                        }`}
                      >
                        <span className="text-base leading-none">{m.emoji}</span>
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] font-bold text-[#566582] mt-2">
                  {moodMeta.caption}
                </p>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Emotes Showcase Strip */}
        <div className="mt-6 pt-5 border-t-2 border-[#EAF3FF] flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#26324A] shrink-0">
            <Sparkles className="w-4 h-4 text-[#FF8A26]" />
            <span>Emote Pesta Cepat:</span>
          </div>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2">
            {EMOTE_LIST.slice(0, 8).map((em) => (
              <span
                key={em.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#F3F7FE] border border-[#D5E3FA] text-xs font-extrabold text-[#26324A] hover:scale-105 transition-transform"
                title={em.label}
              >
                <img src={em.image} alt={em.label} className="w-5 h-5 object-contain shrink-0" />
                <span className="hidden md:inline text-[11px] text-[#566582]">{em.label}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
