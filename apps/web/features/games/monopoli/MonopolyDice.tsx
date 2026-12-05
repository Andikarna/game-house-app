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

interface DiePose {
  x: number;
  y: number;
  scale: number;
  rx: number;
  ry: number;
  rz: number;
}

interface DieDomNodes {
  arc: HTMLDivElement | null;
  cube: HTMLDivElement | null;
  shadow: HTMLDivElement | null;
}

interface LandingTarget {
  startX: number;
  startY: number;
  startScale: number;
  startRx: number;
  startRy: number;
  startRz: number;
  targetRx: number;
  targetRy: number;
  targetRz: number;
  startTimeMs: number;
  durationMs: number;
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);

function nextForwardAngle(current: number, targetDeg: number, extraTurns = 1): number {
  const mod = ((current % 360) + 360) % 360;
  const targetMod = ((targetDeg % 360) + 360) % 360;
  let delta = targetMod - mod;
  if (delta <= 0) delta += 360;
  return current + delta + extraTurns * 360;
}

function applyDieTransform(nodes: DieDomNodes, pose: DiePose) {
  if (nodes.arc) {
    nodes.arc.style.transform = `translate3d(${pose.x.toFixed(2)}px, ${pose.y.toFixed(2)}px, 0px) scale(${pose.scale.toFixed(4)})`;
  }
  if (nodes.cube) {
    nodes.cube.style.transform = `rotateX(${pose.rx.toFixed(2)}deg) rotateY(${pose.ry.toFixed(2)}deg) rotateZ(${pose.rz.toFixed(2)}deg)`;
  }
  if (nodes.shadow) {
    const heightRatio = Math.max(0, Math.min(1, -pose.y / 110));
    const shadowScaleX = 1.05 - heightRatio * 0.62;
    const shadowScaleY = 1.0 - heightRatio * 0.64;
    const shadowOpacity = 0.68 - heightRatio * 0.48;
    nodes.shadow.style.transform = `translate3d(${(pose.x * 0.72).toFixed(2)}px, 0px, 0px) scale(${shadowScaleX.toFixed(3)}, ${shadowScaleY.toFixed(3)})`;
    nodes.shadow.style.opacity = shadowOpacity.toFixed(3);
  }
}

const Tossed3DCube: React.FC<{
  nodesRef: React.MutableRefObject<DieDomNodes>;
  showShockwave: boolean;
  tiltSign?: 1 | -1;
}> = ({ nodesRef, showShockwave, tiltSign = 1 }) => (
  <div className="relative flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 overflow-visible">
    {/* Board Felt Shadow beneath tossed die (smoothly synced in rAF) */}
    <div
      ref={(el) => {
        nodesRef.current.shadow = el;
      }}
      style={{ willChange: 'transform, opacity' }}
      className="absolute bottom-0 w-12 h-3 rounded-full bg-[#042F21]/85 blur-sm pointer-events-none"
    />

    <AnimatePresence>
      {showShockwave && (
        <>
          <motion.div
            initial={{ scale: 0.4, opacity: 0.95 }}
            animate={{ scale: 2.35, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.44, ease: 'easeOut' }}
            className="absolute bottom-0 w-14 h-3.5 rounded-full border-2 border-[#FBBF24] pointer-events-none"
          />
          <motion.div
            initial={{ scale: 0.35, opacity: 0.75 }}
            animate={{ scale: 1.75, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.34, delay: 0.06, ease: 'easeOut' }}
            className="absolute bottom-0 w-12 h-3 rounded-full border-2 border-[#FFF4D6] pointer-events-none"
          />
        </>
      )}
    </AnimatePresence>

    {/* GPU-Composited Ballistic Throw & Bounce Wrapper */}
    <div
      ref={(el) => {
        nodesRef.current.arc = el;
      }}
      style={{ perspective: 760, willChange: 'transform' }}
      className="relative z-10 w-[52px] h-[52px] flex items-center justify-center"
    >
      <div
        className="w-full h-full flex items-center justify-center"
        style={{
          transformStyle: 'preserve-3d',
          transform: `rotateX(-16deg) rotateY(${18 * tiltSign}deg)`,
        }}
      >
        <div
          ref={(el) => {
            nodesRef.current.cube = el;
          }}
          style={{ transformStyle: 'preserve-3d', willChange: 'transform' }}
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
        </div>
      </div>
    </div>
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
  const [animState, setAnimState] = useState<'idle' | 'rolling' | 'landing'>('idle');
  const [revealedDice, setRevealedDice] = useState<[number, number] | null>(dice);
  const [showBanner, setShowBanner] = useState(false);
  const [showShockwave, setShowShockwave] = useState(false);

  const d1Init = dice && dice[0] >= 1 && dice[0] <= 6 ? dice[0] : 1;
  const d2Init = dice && dice[1] >= 1 && dice[1] <= 6 ? dice[1] : 6;

  const nodes1Ref = useRef<DieDomNodes>({ arc: null, cube: null, shadow: null });
  const nodes2Ref = useRef<DieDomNodes>({ arc: null, cube: null, shadow: null });

  const pose1Ref = useRef<DiePose>({
    x: 0,
    y: 0,
    scale: 1,
    rx: FACE_ANGLES[d1Init].rx,
    ry: FACE_ANGLES[d1Init].ry,
    rz: 0,
  });
  const pose2Ref = useRef<DiePose>({
    x: 0,
    y: 0,
    scale: 1,
    rx: FACE_ANGLES[d2Init].rx,
    ry: FACE_ANGLES[d2Init].ry,
    rz: 0,
  });

  const phaseRef = useRef<'idle' | 'rolling' | 'landing'>('idle');
  const rollStartPerfRef = useRef(0);
  const lastFramePerfRef = useRef(0);
  const land1Ref = useRef<LandingTarget | null>(null);
  const land2Ref = useRef<LandingTarget | null>(null);
  const landingValuesRef = useRef<[number, number]>([d1Init, d2Init]);
  const impactTriggeredRef = useRef(false);
  const settleCompletedRef = useRef(false);
  const isClickableRef = useRef(false);

  const isAwaitingServerRef = useRef(false);
  const rollStartDateRef = useRef(0);
  const prevSeqRef = useRef<number>(moveSeq);
  const landTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const bannerTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const safetyTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const isRolling = animState === 'rolling';
  const isLanding = animState === 'landing';
  const isClickable = canRoll && isMyTurn && animState === 'idle' && !isBusy;
  isClickableRef.current = isClickable;

  // Single unified 60/120fps GPU-composited rAF loop (zero React setState during frames!)
  useEffect(() => {
    let rafId = 0;

    const tick = (now: number) => {
      const prev = lastFramePerfRef.current || now;
      const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
      lastFramePerfRef.current = now;

      const phase = phaseRef.current;

      if (phase === 'idle') {
        if (isClickableRef.current) {
          const t = now / 1000;
          pose1Ref.current.x = 0;
          pose1Ref.current.y = -3 + Math.sin(t * 3.4) * 3.2;
          pose1Ref.current.scale = 1 + Math.sin(t * 3.4) * 0.015;

          pose2Ref.current.x = 0;
          pose2Ref.current.y = -3 + Math.sin(t * 3.4 + 0.7) * 3.2;
          pose2Ref.current.scale = 1 + Math.sin(t * 3.4 + 0.7) * 0.015;
        } else {
          pose1Ref.current.x = 0;
          pose1Ref.current.y = 0;
          pose1Ref.current.scale = 1;
          pose2Ref.current.x = 0;
          pose2Ref.current.y = 0;
          pose2Ref.current.scale = 1;
        }
        applyDieTransform(nodes1Ref.current, pose1Ref.current);
        applyDieTransform(nodes2Ref.current, pose2Ref.current);
      } else if (phase === 'rolling') {
        const elapsedSec = (now - rollStartPerfRef.current) / 1000;
        // Parabolic upward launch peaking around -102px cleanly over 0.42s
        const riseP = Math.min(1, elapsedSec / 0.36);
        const hoverWave = elapsedSec > 0.36 ? Math.sin((elapsedSec - 0.36) * 11) * 5 : 0;
        const arcY = -102 * easeOutCubic(riseP) + hoverWave;
        const arcScale = 1 + 0.46 * easeOutCubic(riseP);
        const spreadP = easeOutCubic(Math.min(1, elapsedSec / 0.32));

        pose1Ref.current.x = -26 * spreadP + Math.sin(elapsedSec * 9) * 3;
        pose1Ref.current.y = arcY;
        pose1Ref.current.scale = arcScale;
        pose1Ref.current.rx += 560 * dt;
        pose1Ref.current.ry += 690 * dt;
        pose1Ref.current.rz += 310 * dt;

        pose2Ref.current.x = 26 * spreadP - Math.sin(elapsedSec * 9.5) * 3;
        pose2Ref.current.y = arcY - 4;
        pose2Ref.current.scale = arcScale;
        pose2Ref.current.rx += 640 * dt;
        pose2Ref.current.ry -= 590 * dt;
        pose2Ref.current.rz += 360 * dt;

        applyDieTransform(nodes1Ref.current, pose1Ref.current);
        applyDieTransform(nodes2Ref.current, pose2Ref.current);
      } else if (phase === 'landing' && land1Ref.current && land2Ref.current) {
        const l1 = land1Ref.current;
        const l2 = land2Ref.current;
        const rawU = (now - l1.startTimeMs) / l1.durationMs;
        const u = Math.max(0, Math.min(1, rawU));

        // First impact happens smoothly at u = 0.40
        const rotU = easeOutQuart(Math.min(1, u / 0.86));
        const glideU = easeOutCubic(Math.min(1, u / 0.85));

        const computeVerticalAndScale = (startY: number, startScale: number, phaseLag: number) => {
          const pu = Math.max(0, Math.min(1, (u - phaseLag) / (1 - phaseLag)));
          if (pu <= 0.42) {
            // Smooth accelerated drop to felt
            const d = pu / 0.42;
            const grav = d * d;
            return {
              y: startY * (1 - grav),
              scale: startScale + (1 - startScale) * grav,
            };
          }
          if (pu <= 0.72) {
            // Bounce #1
            const b = (pu - 0.42) / 0.3;
            const bounce = Math.sin(b * Math.PI);
            const squash = b < 0.14 ? 0.94 : 1 + bounce * 0.06;
            return { y: -22 * bounce, scale: squash };
          }
          if (pu <= 0.92) {
            // Micro Bounce #2
            const b = (pu - 0.72) / 0.2;
            const bounce = Math.sin(b * Math.PI);
            return { y: -6.5 * bounce, scale: 1 + bounce * 0.02 };
          }
          return { y: 0, scale: 1 };
        };

        const v1Pos = computeVerticalAndScale(l1.startY, l1.startScale, 0);
        const v2Pos = computeVerticalAndScale(l2.startY, l2.startScale, 0.05);

        pose1Ref.current = {
          x: l1.startX * (1 - glideU),
          y: v1Pos.y,
          scale: v1Pos.scale,
          rx: l1.startRx + (l1.targetRx - l1.startRx) * rotU,
          ry: l1.startRy + (l1.targetRy - l1.startRy) * rotU,
          rz: l1.startRz + (l1.targetRz - l1.startRz) * rotU,
        };

        pose2Ref.current = {
          x: l2.startX * (1 - glideU),
          y: v2Pos.y,
          scale: v2Pos.scale,
          rx: l2.startRx + (l2.targetRx - l2.startRx) * rotU,
          ry: l2.startRy + (l2.targetRy - l2.startRy) * rotU,
          rz: l2.startRz + (l2.targetRz - l2.startRz) * rotU,
        };

        applyDieTransform(nodes1Ref.current, pose1Ref.current);
        applyDieTransform(nodes2Ref.current, pose2Ref.current);

        if (!impactTriggeredRef.current && u >= 0.4) {
          impactTriggeredRef.current = true;
          const [v1, v2] = landingValuesRef.current;
          setShowShockwave(true);
          setShowBanner(true);
          soundManager.playDiceImpact();
          soundManager.playNumberReveal(Math.min(6, Math.max(1, v1 === v2 ? 6 : Math.round((v1 + v2) / 2))));
        }

        if (!settleCompletedRef.current && u >= 1) {
          settleCompletedRef.current = true;
          pose1Ref.current = {
            x: 0,
            y: 0,
            scale: 1,
            rx: l1.targetRx,
            ry: l1.targetRy,
            rz: l1.targetRz,
          };
          pose2Ref.current = {
            x: 0,
            y: 0,
            scale: 1,
            rx: l2.targetRx,
            ry: l2.targetRy,
            rz: l2.targetRz,
          };
          applyDieTransform(nodes1Ref.current, pose1Ref.current);
          applyDieTransform(nodes2Ref.current, pose2Ref.current);
          phaseRef.current = 'idle';
          setAnimState('idle');
          setShowShockwave(false);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const startTumbling = () => {
    phaseRef.current = 'rolling';
    rollStartPerfRef.current = performance.now();
    impactTriggeredRef.current = false;
    settleCompletedRef.current = false;
    setAnimState('rolling');
    setShowBanner(false);
    setShowShockwave(false);
    soundManager.playDiceRoll();
  };

  const landOnValues = (vals: [number, number]) => {
    if (landTimeoutRef.current) clearTimeout(landTimeoutRef.current);
    if (safetyTimeoutRef.current) clearTimeout(safetyTimeoutRef.current);

    const v1 = Math.max(1, Math.min(6, Math.floor(vals[0] || 1)));
    const v2 = Math.max(1, Math.min(6, Math.floor(vals[1] || 1)));
    const t1 = FACE_ANGLES[v1] || FACE_ANGLES[1];
    const t2 = FACE_ANGLES[v2] || FACE_ANGLES[1];

    landingValuesRef.current = [v1, v2];
    const now = performance.now();

    const p1 = pose1Ref.current;
    const p2 = pose2Ref.current;

    land1Ref.current = {
      startX: p1.x,
      startY: p1.y,
      startScale: p1.scale,
      startRx: p1.rx,
      startRy: p1.ry,
      startRz: p1.rz,
      targetRx: nextForwardAngle(p1.rx, t1.rx, 1),
      targetRy: nextForwardAngle(p1.ry, t1.ry, 1),
      targetRz: nextForwardAngle(p1.rz, 0, 0),
      startTimeMs: now,
      durationMs: 560,
    };

    land2Ref.current = {
      startX: p2.x,
      startY: p2.y,
      startScale: p2.scale,
      startRx: p2.rx,
      startRy: p2.ry,
      startRz: p2.rz,
      targetRx: nextForwardAngle(p2.rx, t2.rx, 1),
      targetRy: nextForwardAngle(p2.ry, t2.ry, 1),
      targetRz: nextForwardAngle(p2.rz, 0, 0),
      startTimeMs: now,
      durationMs: 560,
    };

    impactTriggeredRef.current = false;
    settleCompletedRef.current = false;
    phaseRef.current = 'landing';
    setRevealedDice([v1, v2]);
    setAnimState('landing');

    if (bannerTimeoutRef.current) clearTimeout(bannerTimeoutRef.current);
    bannerTimeoutRef.current = setTimeout(() => {
      setShowBanner(false);
    }, 2400);
  };

  useEffect(() => {
    if (moveSeq < prevSeqRef.current) {
      prevSeqRef.current = moveSeq;
    }
    if (moveSeq > prevSeqRef.current && dice && dice[0] > 0 && dice[1] > 0) {
      prevSeqRef.current = moveSeq;
      if (safetyTimeoutRef.current) {
        clearTimeout(safetyTimeoutRef.current);
        safetyTimeoutRef.current = null;
      }

      if (isAwaitingServerRef.current) {
        isAwaitingServerRef.current = false;
        const elapsed = Date.now() - rollStartDateRef.current;
        const remaining = Math.max(0, 420 - elapsed);
        if (landTimeoutRef.current) clearTimeout(landTimeoutRef.current);
        landTimeoutRef.current = setTimeout(() => landOnValues(dice), remaining);
      } else {
        startTumbling();
        if (landTimeoutRef.current) clearTimeout(landTimeoutRef.current);
        landTimeoutRef.current = setTimeout(() => landOnValues(dice), 420);
      }
    }
  }, [moveSeq, dice]);

  const handleRoll = () => {
    if (!isClickable) return;
    isAwaitingServerRef.current = true;
    rollStartDateRef.current = Date.now();
    startTumbling();
    onRoll();

    if (safetyTimeoutRef.current) clearTimeout(safetyTimeoutRef.current);
    safetyTimeoutRef.current = setTimeout(() => {
      isAwaitingServerRef.current = false;
      phaseRef.current = 'idle';
      setAnimState('idle');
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

      {/* Center Felt Toss Mat (non-clickable — strictly roll via the button!) */}
      <div
        className="relative flex items-center justify-center gap-3 px-4 py-2 rounded-3xl border border-[#20B982]/50 bg-[#087B58]/80 backdrop-blur-sm shadow-[inset_0_2px_18px_rgba(16,26,53,0.45),0_8px_24px_rgba(8,123,88,0.35)]"
      >
        {isClickable && (
          <motion.div
            animate={{ scale: [0.95, 1.08, 0.95], opacity: [0.35, 0.75, 0.35] }}
            transition={{ repeat: Infinity, duration: 1.7, ease: 'easeInOut' }}
            className="absolute inset-0 rounded-3xl bg-amber-400/15 blur-md border border-amber-400/40 pointer-events-none"
          />
        )}

        <Tossed3DCube nodesRef={nodes1Ref} showShockwave={showShockwave} tiltSign={1} />
        <Tossed3DCube nodesRef={nodes2Ref} showShockwave={showShockwave} tiltSign={-1} />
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
