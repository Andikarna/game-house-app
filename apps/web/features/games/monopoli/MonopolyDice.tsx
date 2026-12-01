'use client';

import React, { useEffect, useState } from 'react';
import { MonopolyColor } from '@gamehouse/shared';
import { soundManager } from '../../../components/audio/SoundManager';

interface MonopolyDiceProps {
  dice: [number, number] | null;
  canRoll: boolean;
  isMyTurn: boolean;
  turnColor: MonopolyColor;
  turnTimeRemaining: number;
  isBusy: boolean;
  onRoll: () => void;
  label?: string;
}

const PIP_LAYOUTS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const DieFace: React.FC<{ value: number; isRolling: boolean; accentBorder?: string }> = ({
  value,
  isRolling,
  accentBorder,
}) => {
  const pips = PIP_LAYOUTS[value] || PIP_LAYOUTS[1];
  return (
    <div
      className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-white via-slate-50 to-slate-200 border-2 ${
        accentBorder || 'border-slate-300'
      } shadow-lg grid grid-cols-3 grid-rows-3 p-2 gap-0.5 transition-transform duration-150 ${
        isRolling ? 'animate-bounce scale-105 rotate-6' : ''
      }`}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-center">
          {pips.includes(idx) && (
            <span
              className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full ${
                value === 1 ? 'bg-rose-600' : 'bg-slate-900'
              } shadow-inner`}
            />
          )}
        </div>
      ))}
    </div>
  );
};

export const MonopolyDice: React.FC<MonopolyDiceProps> = ({
  dice,
  canRoll,
  isMyTurn,
  turnTimeRemaining,
  isBusy,
  onRoll,
  label,
}) => {
  const [rolling, setRolling] = useState(false);
  const [previewDice, setPreviewDice] = useState<[number, number]>([1, 6]);

  useEffect(() => {
    if (!dice) return;
    setPreviewDice(dice);
    setRolling(false);
  }, [dice]);

  const handleClick = () => {
    if (!canRoll || !isMyTurn || isBusy || rolling) return;
    soundManager.playDiceRoll?.();
    setRolling(true);
    let ticks = 0;
    const iv = setInterval(() => {
      ticks++;
      setPreviewDice([
        Math.floor(Math.random() * 6) + 1,
        Math.floor(Math.random() * 6) + 1,
      ]);
      if (ticks >= 6) {
        clearInterval(iv);
        setRolling(false);
      }
    }, 65);
    onRoll();
  };

  const displayDice = dice && !rolling ? dice : previewDice;
  const isDouble = Boolean(dice && dice[0] === dice[1]);

  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-2">
        <DieFace
          value={displayDice[0]}
          isRolling={rolling}
          accentBorder={isDouble ? 'border-amber-400 ring-2 ring-amber-400/50' : undefined}
        />
        <DieFace
          value={displayDice[1]}
          isRolling={rolling}
          accentBorder={isDouble ? 'border-amber-400 ring-2 ring-amber-400/50' : undefined}
        />
      </div>

      <div className="flex flex-col gap-1">
        <button
          type="button"
          onClick={handleClick}
          disabled={!canRoll || !isMyTurn || isBusy || rolling}
          className={`px-4 py-2.5 rounded-xl font-black text-xs sm:text-sm transition-all flex items-center gap-2 cursor-pointer ${
            canRoll && isMyTurn && !isBusy
              ? 'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 shadow-lg shadow-amber-500/25 active:scale-95'
              : 'bg-slate-800/80 text-slate-500 border border-slate-700 cursor-not-allowed'
          }`}
        >
          <span>🎲</span>
          <span>{label || (rolling ? 'Mengocok...' : 'Lempar Dadu')}</span>
        </button>
        <div className="flex items-center justify-between text-[10px] font-bold px-1">
          <span className={isDouble ? 'text-amber-400' : 'text-slate-400'}>
            {dice ? `Total: ${dice[0] + dice[1]}${isDouble ? ' • KEMBAR!' : ''}` : '2 Dadu (2d6)'}
          </span>
          <span className={`${turnTimeRemaining <= 10 ? 'text-rose-400 animate-pulse' : 'text-slate-400'}`}>
            ⏱ {turnTimeRemaining}s
          </span>
        </div>
      </div>
    </div>
  );
};
