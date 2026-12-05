'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { UnoColor, UnoPendingWildReveal, UNO_COLOR_META } from '@gamehouse/shared';
import { UnoCard } from './UnoCard';
import { Eye, Palette, Clock, ShieldAlert } from 'lucide-react';

interface UnoPublicRevealModalProps {
  reveal: UnoPendingWildReveal | null;
  actorNickname: string;
  isActor: boolean;
  onChooseColor: (color: UnoColor) => void;
}

const COLOR_ORDER: Record<string, number> = {
  red: 0,
  blue: 1,
  green: 2,
  yellow: 3,
  wild: 4,
};

const COLOR_OPTIONS: Array<{
  color: UnoColor;
  label: string;
  gradient: string;
  border: string;
  shadow: string;
}> = [
  {
    color: 'red',
    label: 'Merah',
    gradient: 'from-[#EF233C] to-[#9B061E]',
    border: 'border-rose-300/60',
    shadow: 'shadow-[0_0_24px_rgba(239,35,60,0.45)]',
  },
  {
    color: 'blue',
    label: 'Biru',
    gradient: 'from-[#3B82F6] to-[#1D4ED8]',
    border: 'border-sky-300/60',
    shadow: 'shadow-[0_0_24px_rgba(59,130,246,0.45)]',
  },
  {
    color: 'green',
    label: 'Hijau',
    gradient: 'from-[#10B981] to-[#047857]',
    border: 'border-emerald-300/60',
    shadow: 'shadow-[0_0_24px_rgba(16,185,129,0.45)]',
  },
  {
    color: 'yellow',
    label: 'Kuning',
    gradient: 'from-[#FACC15] to-[#D97706]',
    border: 'border-yellow-200/70',
    shadow: 'shadow-[0_0_24px_rgba(250,204,21,0.45)]',
  },
];

export const UnoPublicRevealModal: React.FC<UnoPublicRevealModalProps> = ({
  reveal,
  actorNickname,
  isActor,
  onChooseColor,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!reveal) return;
    setNowMs(Date.now());
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, 150);
    return () => clearInterval(id);
  }, [reveal?.startedAt, reveal?.targetPlayerId]);

  const sortedCards = useMemo(() => {
    if (!reveal?.revealedHand) return [];
    return [...reveal.revealedHand].sort((a, b) => {
      const ca = COLOR_ORDER[a.color] ?? 5;
      const cb = COLOR_ORDER[b.color] ?? 5;
      if (ca !== cb) return ca - cb;
      return a.value.localeCompare(b.value);
    });
  }, [reveal?.revealedHand]);

  if (!reveal) return null;

  const revealLeftSec = Math.max(0, Math.ceil((reveal.revealEndsAt - nowMs) / 1000));
  const pickLeftSec = Math.max(0, Math.ceil((reveal.colorPickDeadlineAt - nowMs) / 1000));
  const totalRevealSec = Math.max(1, Math.round((reveal.revealEndsAt - reveal.startedAt) / 1000));
  const progressPct = Math.min(
    100,
    Math.max(0, ((nowMs - reveal.startedAt) / Math.max(1, reveal.revealEndsAt - reveal.startedAt)) * 100)
  );
  const canPickColor = nowMs >= reveal.revealEndsAt;
  const isTargetTeamA = reveal.targetTeam === 'A';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
      <motion.div
        initial={{ scale: 0.86, opacity: 0, y: 12 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 26 }}
        className="w-full max-w-2xl bg-[#0B1726]/95 border border-cyan-400/50 rounded-3xl p-4 sm:p-6 shadow-[0_24px_70px_rgba(0,0,0,0.85)] relative overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/40 text-cyan-200 text-[11px] font-black uppercase tracking-wider">
            <Eye className="w-3.5 h-3.5" />
            Publik Tag Tim • Kartu Terbuka
          </div>

          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-black ${
              !canPickColor
                ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            {!canPickColor
              ? `Pengamatan: ${revealLeftSec}d / ${totalRevealSec}d`
              : `Pilih Warna: ${pickLeftSec}d`}
          </div>
        </div>

        {/* Target Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-white/5 border border-white/10 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldAlert className="w-5 h-5 text-cyan-300 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-black text-white flex items-center gap-1.5 flex-wrap">
                <span>Kartu milik {reveal.targetNickname}</span>
                <span
                  className={`text-[9px] font-black px-2 py-0.5 rounded-full border ${
                    isTargetTeamA
                      ? 'bg-rose-500/25 border-rose-400/60 text-rose-200'
                      : 'bg-sky-500/25 border-sky-400/60 text-sky-200'
                  }`}
                >
                  {isTargetTeamA ? 'TIM A (MERAH)' : 'TIM B (BIRU)'}
                </span>
              </div>
              <p className="text-[11px] text-slate-300">
                Dibuka oleh <strong className="text-cyan-200">{actorNickname}</strong> — seluruh pemain dapat melihat semua kartunya!
              </p>
            </div>
          </div>

          <span className="px-2.5 py-1 rounded-xl bg-black/40 border border-white/15 text-xs font-black text-amber-300 shrink-0">
            Total {sortedCards.length} Kartu
          </span>
        </div>

        {/* 10s Progress Bar */}
        <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden mb-4">
          <div
            className="h-full bg-gradient-to-r from-cyan-400 via-sky-400 to-emerald-400 transition-all duration-150"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Public Revealed Cards */}
        <div className="bg-black/35 border border-white/10 rounded-2xl p-3 sm:p-4 mb-4 max-h-56 overflow-y-auto">
          {sortedCards.length === 0 ? (
            <div className="text-center text-xs text-slate-400 py-4">Tidak ada kartu tersisa.</div>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {sortedCards.map((card, i) => (
                <motion.div
                  key={`${card.id}-${i}`}
                  initial={{ opacity: 0, y: 8, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ delay: Math.min(i * 0.03, 0.3) }}
                >
                  <UnoCard card={card} size="sm" playable={false} dimmed={false} />
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* Footer: Waiting or Color Choice */}
        {isActor ? (
          canPickColor ? (
            <div>
              <div className="flex items-center justify-center gap-1.5 text-xs sm:text-sm font-black text-emerald-200 mb-3">
                <Palette className="w-4 h-4 text-emerald-300" />
                Waktu pengamatan selesai! Sekarang pilih warna meja baru:
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {COLOR_OPTIONS.map((opt) => (
                  <motion.button
                    key={opt.color}
                    type="button"
                    whileHover={{ scale: 1.04, y: -2 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => onChooseColor(opt.color)}
                    className={`py-3 px-3 rounded-2xl bg-gradient-to-br ${opt.gradient} border-2 ${opt.border} ${opt.shadow} font-black text-sm text-white flex items-center justify-center gap-1.5 cursor-pointer`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-white/80"
                      style={{ backgroundColor: UNO_COLOR_META[opt.color]?.hex }}
                    />
                    {opt.label}
                  </motion.button>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-center py-2 px-4 rounded-2xl bg-amber-500/10 border border-amber-400/30 text-xs font-bold text-amber-200">
              👀 Perhatikan kartu musuh bersama seluruh pemain... Pilihan warna terbuka dalam{' '}
              <strong className="text-white">{revealLeftSec} detik</strong>.
            </div>
          )
        ) : (
          <div className="text-center py-2 px-4 rounded-2xl bg-white/5 border border-white/10 text-xs font-bold text-slate-300">
            {!canPickColor
              ? `👁️ Semua pemain dapat melihat kartu ${reveal.targetNickname} (${revealLeftSec} detik)...`
              : `⏳ Menunggu ${actorNickname} memilih warna meja baru (${pickLeftSec} detik)...`}
          </div>
        )}
      </motion.div>
    </div>
  );
};
