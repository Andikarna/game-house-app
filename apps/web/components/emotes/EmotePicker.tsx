'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Smile, X, Sparkles } from 'lucide-react';
import { EMOTE_LIST, EMOTE_CATEGORIES, EmoteCategory, EmoteId } from '@gamehouse/shared';
import { useEmoteStore } from '../../stores/useEmoteStore';
import { useGameStore } from '../../stores/useGameStore';

interface EmotePickerProps {
  className?: string;
  buttonPosition?: 'bottom-left' | 'bottom-right' | 'top-right' | 'social-dock' | 'inline';
  compact?: boolean;
}

export const EmotePicker: React.FC<EmotePickerProps> = ({
  className = '',
  buttonPosition = 'social-dock',
  compact = false,
}) => {
  const { isPickerOpen, setPickerOpen, cooldownUntil, startCooldown } = useEmoteStore();
  const { socket, room } = useGameStore();
  const [selectedCategory, setSelectedCategory] = useState<EmoteCategory>('all');
  const [cooldownPercent, setCooldownPercent] = useState(0);

  // Keyboard shortcut: Press 'T' to toggle emote picker
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;
      if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        setPickerOpen(!isPickerOpen);
      } else if (e.key === 'Escape' && isPickerOpen) {
        setPickerOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPickerOpen, setPickerOpen]);

  // Cooldown countdown loop
  useEffect(() => {
    if (cooldownUntil <= Date.now()) {
      setCooldownPercent(0);
      return;
    }

    const interval = setInterval(() => {
      const remaining = cooldownUntil - Date.now();
      if (remaining <= 0) {
        setCooldownPercent(0);
        clearInterval(interval);
      } else {
        setCooldownPercent(Math.min(100, Math.round((remaining / 3000) * 100)));
      }
    }, 50);

    return () => clearInterval(interval);
  }, [cooldownUntil]);

  const handleSendEmote = (emoteId: EmoteId) => {
    if (Date.now() < cooldownUntil) return;
    if (!socket || !room) return;

    socket.emit('game:emote', { emoteId });
    startCooldown(3000);
    setPickerOpen(false);
  };

  const filteredEmotes =
    selectedCategory === 'all'
      ? EMOTE_LIST
      : EMOTE_LIST.filter((e) => e.category === selectedCategory);

  const isCoolingDown = cooldownUntil > Date.now();

  const buttonPositionClasses = {
    'bottom-right': 'fixed bottom-3 right-2.5 sm:bottom-5 sm:right-5 z-40',
    'bottom-left': 'fixed bottom-3 left-2.5 sm:bottom-5 sm:left-5 z-40',
    'social-dock': 'fixed bottom-3 left-[52px] sm:bottom-5 sm:left-[70px] z-40',
    'top-right': 'fixed top-16 right-2.5 sm:right-5 z-40',
    inline: 'relative z-10 shrink-0',
  }[buttonPosition];

  const isInlinePill = buttonPosition === 'inline';

  return (
    <>
      {/* Trigger Emote Button */}
      <div className={`${buttonPositionClasses} ${className}`}>
        <button
          type="button"
          onClick={() => setPickerOpen(!isPickerOpen)}
          disabled={isCoolingDown}
          title="Kirim Emot Karakter (Shortcut: T)"
          className={`relative group flex items-center justify-center overflow-hidden border transition-all duration-200 select-none cursor-pointer active:scale-95 ${
            isInlinePill
              ? `${compact ? 'h-8 px-2.5 rounded-xl text-[11px]' : 'h-9 px-3 rounded-xl text-xs'} gap-1.5 font-black shadow-md`
              : 'w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl shadow-[0_8px_22px_rgba(16,26,53,0.65)] md:backdrop-blur-md'
          } ${
            isPickerOpen
              ? 'bg-gradient-to-br from-amber-400 to-orange-500 border-amber-200 text-slate-950 shadow-amber-500/40 ring-2 ring-amber-300/40'
              : 'bg-gradient-to-br from-[#203250]/95 to-[#17243D]/95 hover:from-[#284066] hover:to-[#1E2E4E] border-[#FBBF24]/55 hover:border-[#FBBF24] text-[#FBBF24]'
          } ${isCoolingDown ? 'opacity-70 cursor-not-allowed' : ''}`}
        >
          {isPickerOpen ? (
            <X className={`${isInlinePill ? 'w-3.5 h-3.5' : 'w-4 h-4 sm:w-5 sm:h-5'} stroke-[2.5]`} />
          ) : (
            <Smile
              className={`${
                isInlinePill ? 'w-3.5 h-3.5' : 'w-4 h-4 sm:w-5 sm:h-5'
              } stroke-[2.2] group-hover:scale-110 transition-transform`}
            />
          )}

          {isInlinePill && (
            <span className="tracking-wide">{isPickerOpen ? 'Tutup' : 'Emot'}</span>
          )}

          {/* Cooldown Fill Overlay */}
          {isCoolingDown && (
            <div className="absolute inset-0 bg-slate-950/65 flex items-center justify-center pointer-events-none">
              <div
                className="w-full h-full bg-amber-400/25"
                style={{ clipPath: `inset(${100 - cooldownPercent}% 0 0 0)` }}
              />
            </div>
          )}
        </button>
      </div>

      {/* Redesigned Emote Drawer / Modal */}
      <AnimatePresence>
        {isPickerOpen && (
          <div className="fixed inset-0 z-50 pointer-events-none flex items-end sm:items-center justify-center p-3 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPickerOpen(false)}
              className="absolute inset-0 bg-[#080E1E]/75 backdrop-blur-sm pointer-events-auto"
            />

            <motion.div
              initial={{ opacity: 0, y: 26, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.94 }}
              transition={{ type: 'spring', damping: 24, stiffness: 360 }}
              className="relative w-full max-w-md bg-gradient-to-b from-[#182745] to-[#101A35] border-2 border-[#385276] rounded-3xl p-3.5 sm:p-4 shadow-[0_24px_64px_rgba(0,0,0,0.85)] md:backdrop-blur-xl pointer-events-auto flex flex-col gap-3 max-h-[78vh]"
            >
              {/* Header */}
              <div className="flex items-center justify-between pb-2.5 border-b border-[#385276]/60">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-amber-400/25 to-orange-500/25 border border-amber-400/50 flex items-center justify-center text-amber-300 shadow-inner">
                    <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-black text-white tracking-wide leading-tight">
                      Emot Ekspresi Karakter
                    </h3>
                    <p className="text-[11px] text-[#AFC0D8]">
                      Emot tampil langsung di karaktermu agar dilihat semua pemain
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setPickerOpen(false)}
                  className="p-1.5 rounded-xl bg-[#203250] hover:bg-[#2B4268] text-slate-300 hover:text-white transition-colors cursor-pointer"
                  aria-label="Tutup Emot"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Category Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                {EMOTE_CATEGORIES.map((cat) => {
                  const isActive = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                        isActive
                          ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 shadow-md shadow-amber-500/25 font-black'
                          : 'bg-[#1D2D4D] text-[#AFC0D8] hover:text-white hover:bg-[#253A61] border border-[#385276]/60'
                      }`}
                    >
                      <span>{cat.badge}</span>
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Emote Sticker Grid */}
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 overflow-y-auto max-h-[42vh] p-0.5 scrollbar-thin">
                {filteredEmotes.map((emote) => (
                  <button
                    key={emote.id}
                    type="button"
                    onClick={() => handleSendEmote(emote.id)}
                    title={`${emote.label} - ${emote.description}`}
                    className="group relative flex flex-col items-center justify-center p-2 rounded-2xl bg-[#16233E]/90 hover:bg-[#23375E] border border-[#385276]/70 hover:border-amber-400/90 transition-all duration-150 cursor-pointer shadow-sm hover:-translate-y-0.5 active:scale-95"
                  >
                    <div className="w-11 h-11 sm:w-12 sm:h-12 flex items-center justify-center">
                      <img
                        src={emote.image}
                        alt={emote.label}
                        className="w-full h-full object-contain filter drop-shadow-md transition-transform duration-200 group-hover:scale-115 group-active:scale-90"
                        loading="lazy"
                      />
                    </div>
                    <span className="mt-1 text-[10px] font-black text-slate-200 group-hover:text-amber-300 truncate w-full text-center">
                      {emote.label}
                    </span>
                  </button>
                ))}
              </div>

              {/* Clean Footer */}
              <div className="pt-2 border-t border-[#385276]/50 flex items-center justify-between text-[11px] text-[#AFC0D8] px-1">
                <span>
                  Shortcut cepat:{' '}
                  <kbd className="px-1.5 py-0.5 rounded-md bg-[#203250] border border-[#385276] text-amber-300 font-mono text-[10px] font-black">
                    T
                  </kbd>
                </span>
                <span className="text-amber-300 font-black">{filteredEmotes.length} Emot</span>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
