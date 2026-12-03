'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Dices, Sparkles, Flame, Clock } from 'lucide-react';
import { MonopolyColor } from '@gamehouse/shared';
import { soundManager } from '../../../components/audio/SoundManager';

interface MonopolyDiceProps {
  dice: [number, number] | null;
  moveSeq: number;
  canRoll: boolean;
  isMyTurn: boolean;
  turnColor: MonopolyColor;
  turnTimeRemaining: number;
  isBusy: boolean;
  onRoll: () => void;
  label?: string;
  compact?: boolean;
}

const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [26, 26],
    [50, 50],
    [74, 74],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [26, 26],
    [74, 26],
    [50, 50],
    [26, 74],
    [74, 74],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

const FACE_ANGLES: Record<number, { rx: number; ry: number }> = {
  1: { rx: 0, ry: 0 },
  2: { rx: 0, ry: -90 },
  3: { rx: -90, ry: 0 },
  4: { rx: 90, ry: 0 },
  5: { rx: 0, ry: 90 },
  6: { rx: 0, ry: 180 },
};

const CUBE_FACES: Array<{ num: number; transform: string }> = [
  { num: 1, transform: 'rotateY(0deg) translateZ(26px)' },
  { num: 6, transform: 'rotateY(180deg) translateZ(26px)' },
  { num: 2, transform: 'rotateY(90deg) translateZ(26px)' },
  { num: 5, transform: 'rotateY(-90deg) translateZ(26px)' },
  { num: 3, transform: 'rotateX(90deg) translateZ(26px)' },
  { num: 4, transform: 'rotateX(-90deg) translateZ(26px)' },
];

const CORE_FACES: string[] = [
  'rotateY(0deg) translateZ(24px)',
  'rotateY(180deg) translateZ(24px)',
  'rotateY(90deg) translateZ(24px)',
  'rotateY(-90deg) translateZ(24px)',
  'rotateX(90deg) translateZ(24px)',
  'rotateX(-90deg) translateZ(24px)',
];

const DiceFacePips: React.FC<{ face: number }> = ({ face }) => {
  const coords = PIP_POSITIONS[face] || PIP_POSITIONS[1];
  const isOne = face === 1;
  const isSix = face === 6;

  return (
    <div className="relative w-full h-full">
      {coords.map(([x, y], idx) => (
        <span
          key={idx}
          style={{
            left: `${x}%`,
            top: `${y}%`,
            transform: 'translate(-50%, -50%)',
          }}
          className={
            isOne
              ? 'absolute w-[15px] h-[15px] rounded-full bg-gradient-to-br from-rose-400 via-red-600 to-red-900 border-2 border-amber-300 shadow-[0_0_8px_rgba(239,68,68,0.75)]'
              : isSix
              ? 'absolute w-[9px] h-[9px] rounded-full bg-gradient-to-br from-amber-500 via-amber-700 to-amber-950 border border-amber-300/90'
              : 'absolute w-[9.5px] h-[9.5px] rounded-full bg-gradient-to-br from-slate-700 via-slate-900 to-slate-950 border border-amber-300/60'
          }
        />
      ))}
    </div>
  );
};

interface CubeRot {
  rx: number;
  ry: number;
  rz: number;
}

const Tossed3DCube: React.FC<{
  rotation: CubeRot;
  isRolling: boolean;
  isLanding: boolean;
  isClickable: boolean;
  showShockwave: boolean;
  tossOffsetX: number;
  tiltSign?: 1 | -1;
  delayBounce?: number;
}> = ({
  rotation,
  isRolling,
  isLanding,
  isClickable,
  showShockwave,
  tossOffsetX,
  tiltSign = 1,
  delayBounce = 0,
}) => (
  <div className="relative flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 overflow-visible">
    {/* Board Felt Shadow beneath tossed die (shrinks as die flies high above board) */}
    <motion.div
      animate={{
        scaleX: isRolling ? 0.38 : isLanding ? [0.42, 1.38, 0.85, 1.15, 1] : 1,
        scaleY: isRolling ? 0.32 : isLanding ? [0.35, 1.25, 0.78, 1.08, 1] : 1,
        x: isRolling ? [0, tossOffsetX * 0.9, tossOffsetX * 0.65] : 0,
        opacity: isRolling ? 0.2 : isLanding ? [0.22, 0.85, 0.45, 0.75, 0.6] : 0.6,
      }}
      transition={{ duration: isRolling ? 0.45 : 0.62 }}
      className="absolute bottom-0 w-12 h-3 rounded-full bg-[#042F21]/85 blur-sm pointer-events-none"
    />

    <AnimatePresence>
      {showShockwave && (
        <>
          <motion.div
            initial={{ scale: 0.4, opacity: 0.95 }}
            animate={{ scale: 2.35, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.48, ease: 'easeOut' }}
            className="absolute bottom-0 w-14 h-3.5 rounded-full border-2 border-[#FBBF24] pointer-events-none"
          />
          <motion.div
            initial={{ scale: 0.35, opacity: 0.75 }}
            animate={{ scale: 1.75, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.36, delay: 0.08, ease: 'easeOut' }}
            className="absolute bottom-0 w-12 h-3 rounded-full border-2 border-[#FFF4D6] pointer-events-none"
          />
        </>
      )}
    </AnimatePresence>

    {/* Tossed High-Arc Ballistic Throw Upward Above Board & Multi-Bounce Settle */}
    <motion.div
      animate={
        isRolling
          ? {
              x: [0, tossOffsetX * 1.45, -tossOffsetX * 0.45, tossOffsetX * 0.75],
              y: [34, -118, -104, -88],
              scale: [0.86, 1.62, 1.54, 1.44],
            }
          : isLanding
          ? {
              x: [tossOffsetX * 0.55, -tossOffsetX * 0.14, tossOffsetX * 0.06, 0],
              y: [-88, 7, -28, 3, -9, 0],
              scale: [1.44, 0.92, 1.12, 0.96, 1.03, 1],
            }
          : isClickable
          ? {
              x: 0,
              y: [0, -5, 0],
              scale: 1,
              transition: { repeat: Infinity, duration: 1.75, delay: delayBounce, ease: 'easeInOut' },
            }
          : { x: 0, y: 0, scale: 1 }
      }
      transition={
        isRolling
          ? { duration: 0.46, ease: [0.22, 1, 0.36, 1] }
          : isLanding
          ? {
              duration: 0.62,
              delay: delayBounce * 0.35,
              times: [0, 0.36, 0.56, 0.74, 0.88, 1],
              ease: 'easeOut',
            }
          : undefined
      }
      style={{ perspective: 720 }}
      className="relative z-10 w-[52px] h-[52px] flex items-center justify-center"
    >
      <div
        className="w-full h-full flex items-center justify-center transition-transform duration-500 ease-out"
        style={{
          transformStyle: 'preserve-3d',
          transform: isRolling
            ? `rotateX(${-12 * tiltSign}deg) rotateY(${14 * tiltSign}deg)`
            : `rotateX(-16deg) rotateY(${18 * tiltSign}deg)`,
        }}
      >
        <motion.div
          animate={{
            rotateX: rotation.rx,
            rotateY: rotation.ry,
            rotateZ: rotation.rz,
          }}
          transition={
            isRolling
              ? { duration: 0.012, ease: 'linear' }
              : { duration: 0.46, ease: [0.18, 1.15, 0.32, 1] }
          }
          style={{ transformStyle: 'preserve-3d' }}
          className="relative w-[52px] h-[52px]"
        >
          {CORE_FACES.map((t, i) => (
            <div
              key={`core_${i}`}
              style={{ transform: t }}
              className="absolute inset-0 rounded-xl bg-gradient-to-br from-[#B77935] via-[#7C4D1B] to-[#17243D]"
            />
          ))}

          {CUBE_FACES.map(({ num, transform }) => (
            <div
              key={`face_${num}`}
              style={{
                transform,
                backfaceVisibility: 'hidden',
                background: 'linear-gradient(145deg, #FFFDF6 0%, #FFF4D6 70%, #FDE7B0 100%)',
                boxShadow: 'inset 0 0 9px rgba(16,26,53,0.12), inset 0 2px 3px rgba(255,255,255,0.9)',
              }}
              className="absolute inset-0 rounded-[11px] border-2 border-[#B77935] p-1.5"
            >
              <DiceFacePips face={num} />
            </div>
          ))}
        </motion.div>
      </div>
    </motion.div>
  </div>
);

export const MonopolyDice: React.FC<MonopolyDiceProps> = ({
  dice,
  moveSeq,
  canRoll,
  isMyTurn,
  turnTimeRemaining,
  isBusy,
  onRoll,
  label,
}) => {
  const [isRolling, setIsRolling] = useState(false);
  const [isLanding, setIsLanding] = useState(false);
  const [revealedDice, setRevealedDice] = useState<[number, number] | null>(dice);
  const [showBanner, setShowBanner] = useState(false);
  const [showShockwave, setShowShockwave] = useState(false);

  const d1Init = dice && dice[0] >= 1 && dice[0] <= 6 ? dice[0] : 1;
  const d2Init = dice && dice[1] >= 1 && dice[1] <= 6 ? dice[1] : 6;
  const [rot1, setRot1] = useState<CubeRot>({
    rx: FACE_ANGLES[d1Init].rx,
    ry: FACE_ANGLES[d1Init].ry,
    rz: 0,
  });
  const [rot2, setRot2] = useState<CubeRot>({
    rx: FACE_ANGLES[d2Init].rx,
    ry: FACE_ANGLES[d2Init].ry,
    rz: 0,
  });

  const rot1Ref = useRef(rot1);
  rot1Ref.current = rot1;
  const rot2Ref = useRef(rot2);
  rot2Ref.current = rot2;

  const isAwaitingServerRef = useRef(false);
  const rollStartTimeRef = useRef(0);
  const prevSeqRef = useRef<number>(moveSeq);
  const landTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const bannerTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const safetyTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const rollingRafRef = useRef<number | null>(null);
  const isRollingRef = useRef(false);

  const nextForwardAngle = (current: number, targetDeg: number, extraTurns = 1) => {
    const mod = ((current % 360) + 360) % 360;
    const targetMod = ((targetDeg % 360) + 360) % 360;
    let delta = targetMod - mod;
    if (delta <= 0) delta += 360;
    return current + delta + extraTurns * 360;
  };

  const stopRafSpin = () => {
    if (rollingRafRef.current !== null) {
      cancelAnimationFrame(rollingRafRef.current);
      rollingRafRef.current = null;
    }
  };

  const startTumbling = () => {
    isRollingRef.current = true;
    setIsRolling(true);
    setIsLanding(false);
    setShowBanner(false);
    setShowShockwave(false);
    soundManager.playDiceRoll();

    const spin = () => {
      if (!isRollingRef.current) return;
      const c1 = rot1Ref.current;
      const c2 = rot2Ref.current;
      const n1 = { rx: c1.rx + 6.4, ry: c1.ry + 8.1, rz: c1.rz + 3.8 };
      const n2 = { rx: c2.rx + 7.5, ry: c2.ry - 6.8, rz: c2.rz + 4.4 };
      rot1Ref.current = n1;
      rot2Ref.current = n2;
      setRot1(n1);
      setRot2(n2);
      rollingRafRef.current = requestAnimationFrame(spin);
    };
    stopRafSpin();
    rollingRafRef.current = requestAnimationFrame(spin);
  };

  const landOnValues = (vals: [number, number]) => {
    isRollingRef.current = false;
    stopRafSpin();
    if (landTimeoutRef.current) clearTimeout(landTimeoutRef.current);
    if (safetyTimeoutRef.current) clearTimeout(safetyTimeoutRef.current);

    const v1 = Math.max(1, Math.min(6, Math.floor(vals[0] || 1)));
    const v2 = Math.max(1, Math.min(6, Math.floor(vals[1] || 1)));
    const t1 = FACE_ANGLES[v1] || FACE_ANGLES[1];
    const t2 = FACE_ANGLES[v2] || FACE_ANGLES[1];

    setRot1({
      rx: nextForwardAngle(rot1Ref.current.rx, t1.rx, 1),
      ry: nextForwardAngle(rot1Ref.current.ry, t1.ry, 1),
      rz: nextForwardAngle(rot1Ref.current.rz, 0, 0),
    });
    setRot2({
      rx: nextForwardAngle(rot2Ref.current.rx, t2.rx, 1),
      ry: nextForwardAngle(rot2Ref.current.ry, t2.ry, 1),
      rz: nextForwardAngle(rot2Ref.current.rz, 0, 0),
    });

    setRevealedDice([v1, v2]);
    setIsRolling(false);
    setIsLanding(true);

    setTimeout(() => {
      setShowShockwave(true);
      setShowBanner(true);
      soundManager.playDiceImpact();
      soundManager.playNumberReveal(Math.min(6, Math.max(1, v1 === v2 ? 6 : Math.round((v1 + v2) / 2))));
      setTimeout(() => {
        setIsLanding(false);
        setShowShockwave(false);
      }, 480);
    }, 240);

    if (bannerTimeoutRef.current) clearTimeout(bannerTimeoutRef.current);
    bannerTimeoutRef.current = setTimeout(() => {
      setShowBanner(false);
    }, 2400);
  };

  useEffect(() => {
    if (moveSeq > prevSeqRef.current && dice && dice[0] > 0 && dice[1] > 0) {
      prevSeqRef.current = moveSeq;
      if (safetyTimeoutRef.current) {
        clearTimeout(safetyTimeoutRef.current);
        safetyTimeoutRef.current = null;
      }

      if (isAwaitingServerRef.current) {
        isAwaitingServerRef.current = false;
        const elapsed = Date.now() - rollStartTimeRef.current;
        const remaining = Math.max(0, 480 - elapsed);
        if (landTimeoutRef.current) clearTimeout(landTimeoutRef.current);
        landTimeoutRef.current = setTimeout(() => landOnValues(dice), remaining);
      } else {
        startTumbling();
        if (landTimeoutRef.current) clearTimeout(landTimeoutRef.current);
        landTimeoutRef.current = setTimeout(() => landOnValues(dice), 480);
      }
    }
  }, [moveSeq, dice]);

  const isClickable = canRoll && isMyTurn && !isRolling && !isLanding && !isBusy;

  const handleRoll = () => {
    if (!isClickable) return;
    isAwaitingServerRef.current = true;
    rollStartTimeRef.current = Date.now();
    startTumbling();
    onRoll();

    if (safetyTimeoutRef.current) clearTimeout(safetyTimeoutRef.current);
    safetyTimeoutRef.current = setTimeout(() => {
      isAwaitingServerRef.current = false;
      isRollingRef.current = false;
      stopRafSpin();
      setIsRolling(false);
      setIsLanding(false);
    }, 4500);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (isClickable) {
        e.preventDefault();
        handleRoll();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  useEffect(() => {
    return () => {
      isRollingRef.current = false;
      stopRafSpin();
      if (landTimeoutRef.current) clearTimeout(landTimeoutRef.current);
      if (bannerTimeoutRef.current) clearTimeout(bannerTimeoutRef.current);
      if (safetyTimeoutRef.current) clearTimeout(safetyTimeoutRef.current);
    };
  }, []);

  const isDouble = Boolean(revealedDice && revealedDice[0] === revealedDice[1]);
  const total = revealedDice ? revealedDice[0] + revealedDice[1] : null;

  return (
    <div className="relative flex flex-col items-center justify-center select-none w-full max-w-[270px] mx-auto overflow-visible">
      {/* Floating Result Announcement right over board felt */}
      <AnimatePresence>
        {showBanner && revealedDice && total !== null && (
          <motion.div
            key={`mono-dice-banner-${moveSeq}`}
            initial={{ scale: 0.72, y: 14, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.85, y: -8, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 450, damping: 24 }}
            className="mb-1.5 z-40 pointer-events-none whitespace-nowrap"
          >
            <div
              className={`flex items-center gap-1.5 px-3 py-1 rounded-2xl border shadow-2xl backdrop-blur-md ${
                isDouble
                  ? 'bg-gradient-to-r from-[#FB923C] via-[#FBBF24] to-[#F472B6] border-[#FFF4D6]'
                  : 'bg-[#17243D]/95 border-[#385276]'
              }`}
            >
              <span className="px-2 py-0.5 rounded-lg bg-[#FBBF24] text-[#101A35] font-black text-xs font-mono">
                {revealedDice[0]} + {revealedDice[1]} = {total}
              </span>
              <span className="text-[10px] sm:text-[11px] font-black text-[#F8FAFC] uppercase tracking-wide font-mono">
                {isDouble ? 'KEMBAR! 🎉' : `MAJU ${total} PETAK`}
              </span>
              {isDouble ? (
                <Flame className="w-3.5 h-3.5 text-[#FFF4D6] animate-bounce" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-[#FBBF24]" />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Center Felt Toss Mat */}
      <div
        onClick={isClickable ? handleRoll : undefined}
        className={`relative flex items-center justify-center gap-3 px-4 py-2 rounded-3xl border border-[#20B982]/50 bg-[#087B58]/80 backdrop-blur-sm shadow-[inset_0_2px_18px_rgba(16,26,53,0.45),0_8px_24px_rgba(8,123,88,0.35)] ${
          isClickable ? 'cursor-pointer hover:border-[#FBBF24]/75' : ''
        }`}
        title={isClickable ? 'Klik atau tekan Spasi untuk Melempar 2 Dadu!' : undefined}
      >
        {isClickable && (
          <motion.div
            animate={{ scale: [0.95, 1.08, 0.95], opacity: [0.35, 0.75, 0.35] }}
            transition={{ repeat: Infinity, duration: 1.7, ease: 'easeInOut' }}
            className="absolute inset-0 rounded-3xl bg-amber-400/15 blur-md border border-amber-400/40 pointer-events-none"
          />
        )}

        <Tossed3DCube
          rotation={rot1}
          isRolling={isRolling}
          isLanding={isLanding}
          isClickable={isClickable}
          showShockwave={showShockwave}
          tossOffsetX={-24}
          tiltSign={1}
        />
        <Tossed3DCube
          rotation={rot2}
          isRolling={isRolling}
          isLanding={isLanding}
          isClickable={isClickable}
          showShockwave={showShockwave}
          tossOffsetX={24}
          tiltSign={-1}
          delayBounce={0.22}
        />
      </div>

      {/* Action CTA + Timer */}
      <div className="mt-2 w-full flex flex-col items-center gap-1">
        {isClickable ? (
          <motion.button
            type="button"
            onClick={handleRoll}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.95, y: 2 }}
            className="w-full group relative px-5 py-2 rounded-2xl bg-gradient-to-b from-[#FDE68A] via-[#FBBF24] to-[#FB923C] border-t-2 border-[#FFFDF6] border-b-[4px] border-[#7C4D1B] shadow-[0_8px_22px_rgba(251,191,36,0.45)] active:border-b-[2px] transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Dices className="w-4 h-4 sm:w-5 sm:h-5 text-[#101A35] group-hover:rotate-45 transition-transform duration-300" />
            <span className="text-xs sm:text-sm font-black text-[#101A35] uppercase tracking-wider font-mono">
              {label || 'LEMPAR DADU!'}
            </span>
            <span className="hidden sm:inline text-[9px] font-black px-1.5 py-0.5 rounded bg-[#101A35]/15 text-[#101A35]">
              SPACE
            </span>
          </motion.button>
        ) : isRolling || isLanding ? (
          <div className="flex items-center gap-1.5 px-3.5 py-1 rounded-xl bg-[#FBBF24]/25 border border-[#FBBF24] text-[11px] font-black text-[#FDE68A] backdrop-blur-sm">
            <Dices className="w-3.5 h-3.5 animate-spin" />
            <span>Melempar ke Board...</span>
          </div>
        ) : isBusy ? (
          <div className="flex items-center gap-1.5 px-3.5 py-1 rounded-xl bg-[#16B981]/25 border border-[#20B982] text-[11px] font-black text-[#F8FAFC] backdrop-blur-sm animate-pulse">
            <span>
              {revealedDice
                ? `🎯 ${revealedDice[0]} + ${revealedDice[1]} = ${revealedDice[0] + revealedDice[1]} • Berjalan...`
                : '✨ Karakter Berjalan...'}
            </span>
          </div>
        ) : (
          <div className="px-3 py-1 rounded-full bg-[#17243D]/90 border border-[#385276] text-[10px] font-bold text-[#AFC0D8] backdrop-blur-sm">
            {isMyTurn ? 'Selesaikan aksi di papan' : 'Menunggu giliran lawan...'}
          </div>
        )}

        <div className="flex items-center justify-between w-full px-2 text-[10px] font-bold bg-[#17243D]/85 rounded-full py-0.5 border border-[#385276]">
          <span className={isDouble ? 'text-[#FBBF24]' : 'text-[#AFC0D8]'}>
            {dice && dice[0] > 0
              ? `Dadu: ${dice[0]} + ${dice[1]} = ${dice[0] + dice[1]}${dice[0] === dice[1] ? ' (KEMBAR!)' : ''}`
              : 'Siap Lempar 2 Dadu'}
          </span>
          <span
            className={`inline-flex items-center gap-1 ${
              turnTimeRemaining <= 10 ? 'text-[#FB7185] animate-pulse' : 'text-[#F8FAFC]'
            }`}
          >
            <Clock className="w-3 h-3" /> {turnTimeRemaining}s
          </span>
        </div>
      </div>
    </div>
  );
};
