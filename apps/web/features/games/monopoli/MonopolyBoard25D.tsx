'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  MonopolyGameState,
  MonopolyMoveEvent,
  MonopolySkillEffectEvent,
  MONOPOLY_BOARD_TILES,
  MONOPOLY_GROUP_META,
  EMOTE_LIST,
  formatRupiah,
  normalizeAvatarId,
} from '@gamehouse/shared';
import { soundManager } from '../../../components/audio/SoundManager';
import { useGameStore } from '../../../stores/useGameStore';
import { useEmoteStore } from '../../../stores/useEmoteStore';
import { MONOPOLY_THEME, getMonopolyPlayerPalette } from './monopolyTheme';
import { draw3DHotelModel, draw3DOwnerHouses } from './monopoly3DBuildings';
import {
  PAWN_COLORS,
  PawnColorKey,
  DrawnPawnData,
  draw3DCharacterPawn,
  drawActiveStepPill,
  drawYouArrow,
  drawPawnChatBubble,
  drawPawnEmoteBubble,
  drawStar,
  roundRect,
} from '../shared/Character3DPawnRenderer';

function getBoardPlayerPalette(color: string | undefined) {
  const pal = getMonopolyPlayerPalette(color);
  return { main: pal.hex, dark: pal.dark, light: pal.light, glow: pal.glow };
}

interface MonopolyBoard25DProps {
  gameState: MonopolyGameState;
  myPlayerId: string;
  is25D?: boolean;
  selectedTileIndex: number | null;
  onSelectTile: (tileIndex: number) => void;
  skillTargetMode?: 'black_hole' | 'wall' | 'relocate_player' | null;
  onSkillTargetSelect?: (tileIndex: number) => void;
  onClickDeck?: (deck: 'chance' | 'community') => void;
  onAnimationBusyChange?: (busy: boolean) => void;
  centerOverlay?: React.ReactNode;
}

interface Point2D {
  x: number;
  y: number;
}

interface TileRect {
  x: number;
  y: number;
  w: number;
  h: number;
  side: 'bottom' | 'left' | 'top' | 'right' | 'corner';
}

interface ParticleFX {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'circle' | 'star' | 'ring';
}

interface FloatingBannerFX {
  x: number;
  y: number;
  text: string;
  color: string;
  bgColor: string;
  life: number;
  maxLife: number;
}

interface ActivePawnAnim {
  move: MonopolyMoveEvent;
  startTime: number;
  stepDuration: number;
  lastHopIndex: number;
  goBannerShown: boolean;
  isJailArc?: boolean;
}

interface MoneyThrowBill {
  delay: number;
  duration: number;
  arcHeight: number;
  spreadX: number;
  spreadY: number;
  spinRate: number;
  initialAngle: number;
  color: string;
  isCoin: boolean;
}

interface MoneyThrowAnim {
  fromPlayerId: string;
  toPlayerId: string | null;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  amount: number;
  startTime: number;
  totalDuration: number;
  impactSpawned: boolean;
  bills: MoneyThrowBill[];
}

interface SkillGlidePawn {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  toTile: number;
  label: string;
}

interface ActiveSkillAnim {
  effect: MonopolySkillEffectEvent;
  startTimeMs: number;
  durationMs: number;
  holdUntilMs: number;
  glides: Record<string, SkillGlidePawn>;
  committedGlides: boolean;
}

const BOARD_SIZE = 1000;
const CORNER_SIZE = 136;
const SIDE_LEN = BOARD_SIZE - CORNER_SIZE * 2; // 728
const TILE_W = SIDE_LEN / 9;
const CACHE_SCALE = 2; // crisp 2000x2000 cached board blit
const STEP_DURATION_MS = 230;
const PAWN_START_DELAY_MS = 1800; // ~1100ms 2-dice upward throw & multi-bounce settle + read pause before zooming
const CARD_MOVE_DELAY_MS = 1050; // Brief notification read pause before pawn moves from Chance/Community card (no dice roll!)

export function getMonopolyTileRect(index: number): TileRect {
  const idx = ((index % 40) + 40) % 40;
  if (idx === 0) {
    return { x: BOARD_SIZE - CORNER_SIZE, y: BOARD_SIZE - CORNER_SIZE, w: CORNER_SIZE, h: CORNER_SIZE, side: 'corner' };
  }
  if (idx > 0 && idx < 10) {
    return {
      x: BOARD_SIZE - CORNER_SIZE - idx * TILE_W,
      y: BOARD_SIZE - CORNER_SIZE,
      w: TILE_W,
      h: CORNER_SIZE,
      side: 'bottom',
    };
  }
  if (idx === 10) {
    return { x: 0, y: BOARD_SIZE - CORNER_SIZE, w: CORNER_SIZE, h: CORNER_SIZE, side: 'corner' };
  }
  if (idx > 10 && idx < 20) {
    const step = idx - 10;
    return {
      x: 0,
      y: BOARD_SIZE - CORNER_SIZE - step * TILE_W,
      w: CORNER_SIZE,
      h: TILE_W,
      side: 'left',
    };
  }
  if (idx === 20) {
    return { x: 0, y: 0, w: CORNER_SIZE, h: CORNER_SIZE, side: 'corner' };
  }
  if (idx > 20 && idx < 30) {
    const step = idx - 21;
    return {
      x: CORNER_SIZE + step * TILE_W,
      y: 0,
      w: TILE_W,
      h: CORNER_SIZE,
      side: 'top',
    };
  }
  if (idx === 30) {
    return { x: BOARD_SIZE - CORNER_SIZE, y: 0, w: CORNER_SIZE, h: CORNER_SIZE, side: 'corner' };
  }
  const step = idx - 31;
  return {
    x: BOARD_SIZE - CORNER_SIZE,
    y: CORNER_SIZE + step * TILE_W,
    w: CORNER_SIZE,
    h: TILE_W,
    side: 'right',
  };
}

export function getMonopolyTileCenter(index: number): Point2D {
  const r = getMonopolyTileRect(index);
  return {
    x: r.x + r.w / 2,
    y: r.y + r.h / 2,
  };
}

function getTileIndexFromPoint(x: number, y: number): number | null {
  for (let i = 0; i < 40; i++) {
    const r = getMonopolyTileRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
      return i;
    }
  }
  return null;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const MonopolyBoard25D: React.FC<MonopolyBoard25DProps> = ({
  gameState,
  myPlayerId,
  selectedTileIndex,
  onSelectTile,
  skillTargetMode = null,
  onSkillTargetSelect,
  onClickDeck,
  onAnimationBusyChange,
  centerOverlay,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  const selectedTileRef = useRef(selectedTileIndex);
  selectedTileRef.current = selectedTileIndex;

  const onAnimationBusyChangeRef = useRef(onAnimationBusyChange);
  onAnimationBusyChangeRef.current = onAnimationBusyChange;

  const moveQueueRef = useRef<Array<{ move: MonopolyMoveEvent; readyAt: number }>>([]);
  const activeAnimRef = useRef<ActivePawnAnim | null>(null);
  const lastQueuedSeqRef = useRef<number>(gameState.lastMove?.seq || 0);
  const visualPositionsRef = useRef<Record<string, number>>({});
  const settledCashRef = useRef<Record<string, number>>({});
  const prevFreeParkingPotRef = useRef<number>(gameState.freeParkingPot || 0);
  const pendingGoAdjustedPlayerRef = useRef<string | null>(null);
  const particlesRef = useRef<ParticleFX[]>([]);
  const bannersRef = useRef<FloatingBannerFX[]>([]);
  const moneyThrowsRef = useRef<MoneyThrowAnim[]>([]);
  const seenSkillKeyRef = useRef<string>(
    gameState.lastSkillEffect
      ? `${gameState.lastSkillEffect.triggeredAt}:${gameState.lastSkillEffect.skill}:${gameState.lastSkillEffect.tileIndex}`
      : ''
  );
  const pendingSkillEffectRef = useRef<MonopolySkillEffectEvent | null>(null);
  const activeSkillEffectRef = useRef<ActiveSkillAnim | null>(null);
  const wasBusyRef = useRef(false);

  // Offscreen static board cache for zero-stutter 60fps zoom & pan
  const boardCacheCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const boardCacheKeyRef = useRef<string>('');

  // Camera zoom tracking state for smooth walking zoom-in
  const camRef = useRef({ zoom: 1, x: BOARD_SIZE / 2, y: BOARD_SIZE / 2, focusX: BOARD_SIZE / 2, focusY: BOARD_SIZE / 2 });
  const landZoomHoldUntilRef = useRef(0);
  const lastFocusPtRef = useRef<Point2D>({ x: BOARD_SIZE / 2, y: BOARD_SIZE / 2 });
  const [isCameraZoomed, setIsCameraZoomed] = useState(false);
  const isCameraZoomedRef = useRef(false);

  // Sync / reset visual positions on match start
  useEffect(() => {
    if (!gameState.lastMove) {
      lastQueuedSeqRef.current = 0;
      moveQueueRef.current = [];
      activeAnimRef.current = null;
      moneyThrowsRef.current = [];
      pendingSkillEffectRef.current = null;
      activeSkillEffectRef.current = null;
      seenSkillKeyRef.current = '';
      wasBusyRef.current = false;
      pendingGoAdjustedPlayerRef.current = null;
      landZoomHoldUntilRef.current = 0;
      prevFreeParkingPotRef.current = gameState.freeParkingPot || 0;
      Object.values(gameState.players).forEach((p) => {
        visualPositionsRef.current[p.playerId] = p.position;
        settledCashRef.current[p.playerId] = p.cash;
      });
      onAnimationBusyChangeRef.current?.(false);
      return;
    }
    Object.values(gameState.players).forEach((p) => {
      if (visualPositionsRef.current[p.playerId] === undefined) {
        visualPositionsRef.current[p.playerId] = p.position;
      }
      if (settledCashRef.current[p.playerId] === undefined) {
        settledCashRef.current[p.playerId] = p.cash;
      }
    });
  }, [gameState.players, gameState.lastMove]);

  // Queue incoming skill effects cleanly WITHOUT snapping positions before the active pawn arrives
  useEffect(() => {
    const eff = gameState.lastSkillEffect;
    if (!eff) return;
    const key = `${eff.triggeredAt}:${eff.skill}:${eff.tileIndex}`;
    if (key === seenSkillKeyRef.current) return;
    seenSkillKeyRef.current = key;
    pendingSkillEffectRef.current = eff;
    if (!wasBusyRef.current) {
      wasBusyRef.current = true;
      onAnimationBusyChangeRef.current?.(true);
    }
  }, [gameState.lastSkillEffect]);

  // Queue incoming moves with dice-reveal pause before camera zooms & pawn walks
  useEffect(() => {
    const move = gameState.lastMove;
    if (!move || move.seq <= lastQueuedSeqRef.current) return;
    lastQueuedSeqRef.current = move.seq;

    const nowPerf = performance.now();
    const delayMs = move.cardDrawn ? CARD_MOVE_DELAY_MS : PAWN_START_DELAY_MS;
    moveQueueRef.current.push({
      move,
      readyAt: nowPerf + delayMs,
    });
    if (!wasBusyRef.current) {
      wasBusyRef.current = true;
      onAnimationBusyChangeRef.current?.(true);
    }
  }, [gameState.lastMove]);

  // Main 60fps 2D HD supersampled animation & dynamic camera zoom loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastFrameMs = performance.now();

    const spawnBurst = (
      x: number,
      y: number,
      colors: string[],
      count: number,
      kind: 'circle' | 'star' | 'ring' = 'circle',
      speedScale = 1
    ) => {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = (40 + Math.random() * 110) * speedScale;
        particlesRef.current.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 15,
          size: kind === 'star' ? 5 + Math.random() * 4 : 3 + Math.random() * 3,
          color: colors[i % colors.length],
          alpha: 1,
          life: 0,
          maxLife: 0.65 + Math.random() * 0.35,
          kind,
        });
      }
    };

    const spawnBanner = (x: number, y: number, text: string, color: string, bgColor: string) => {
      bannersRef.current.push({ x, y, text, color, bgColor, life: 0, maxLife: 2.15 });
    };

    const render = (nowMs: number) => {
      const dt = Math.min(0.033, Math.max(0.004, (nowMs - lastFrameMs) / 1000));
      lastFrameMs = nowMs;
      const timeSec = nowMs / 1000;
      const state = gameStateRef.current;

      // Lightweight crisp backing buffer matched to actual CSS display width (max 1800px instead of 3000px!)
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cssW = canvas.clientWidth || 720;
      const renderScale = Math.max(1.0, Math.min(1.8, (cssW * dpr) / BOARD_SIZE));
      const targetSize = Math.round(BOARD_SIZE * renderScale);
      if (canvas.width !== targetSize || canvas.height !== targetSize) {
        canvas.width = targetSize;
        canvas.height = targetSize;
      }

      // Advance walking animation queue (starts smoothly right after dice settle or card notification beat)
      while (!activeAnimRef.current && moveQueueRef.current.length > 0 && nowMs >= moveQueueRef.current[0].readyAt) {
        const nextItem = moveQueueRef.current.shift()!;
        const nextMove = nextItem.move;
        if (nextMove.sentToJail) {
          if (nextMove.fromTile !== 10) {
            visualPositionsRef.current[nextMove.playerId] = nextMove.fromTile;
            activeAnimRef.current = {
              move: nextMove,
              startTime: nowMs,
              stepDuration: 560,
              lastHopIndex: -1,
              goBannerShown: false,
              isJailArc: true,
            };
            continue;
          }
          visualPositionsRef.current[nextMove.playerId] = 10;
          const jailPt = getMonopolyTileCenter(10);
          lastFocusPtRef.current = jailPt;
          landZoomHoldUntilRef.current = nowMs + 700;
          soundManager.playJailAlarm();
          spawnBanner(jailPt.x + 35, jailPt.y - 45, '🔒 MASUK PENJARA!', '#fef2f2', '#dc2626');
          continue;
        }
        if (nextMove.walkPath.length === 0) {
          visualPositionsRef.current[nextMove.playerId] = nextMove.toTile;
          continue;
        }
        visualPositionsRef.current[nextMove.playerId] = nextMove.fromTile;
        activeAnimRef.current = {
          move: nextMove,
          startTime: nowMs,
          stepDuration: STEP_DURATION_MS,
          lastHopIndex: -1,
          goBannerShown: false,
        };
      }

      const overridePawnPos: Record<
        string,
        {
          x: number;
          y: number;
          z: number;
          facing: 1 | -1;
          walkCycle: number;
          isWalking: boolean;
          stepBadge?: string;
        }
      > = {};

      let activeZoomTarget: Point2D | null = null;

      if (activeAnimRef.current) {
        const anim = activeAnimRef.current;
        const { move } = anim;
        const elapsed = nowMs - anim.startTime;

        if (anim.isJailArc) {
          const t = Math.min(1, elapsed / anim.stepDuration);
          if (t < 1) {
            const easeT = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
            const pA = getMonopolyTileCenter(move.fromTile);
            const pB = getMonopolyTileCenter(10);
            const px = pA.x + (pB.x - pA.x) * easeT;
            const py = pA.y + (pB.y - pA.y) * easeT;
            overridePawnPos[move.playerId] = {
              x: px,
              y: py,
              z: Math.sin(t * Math.PI) * 34,
              facing: pB.x >= pA.x ? 1 : -1,
              walkCycle: elapsed * 0.015,
              isWalking: true,
              stepBadge: '🚓 Penjara',
            };
            activeZoomTarget = { x: px, y: py };
            lastFocusPtRef.current = { x: px, y: py };
            landZoomHoldUntilRef.current = nowMs + 500;
          } else {
            visualPositionsRef.current[move.playerId] = 10;
            const jailPt = getMonopolyTileCenter(10);
            lastFocusPtRef.current = jailPt;
            landZoomHoldUntilRef.current = nowMs + 700;
            soundManager.playJailAlarm();
            spawnBurst(jailPt.x, jailPt.y, ['#fca5a5', '#ef4444', '#ffffff'], 14, 'star', 1.1);
            spawnBanner(jailPt.x + 35, jailPt.y - 45, '🔒 MASUK PENJARA!', '#fef2f2', '#dc2626');
            activeAnimRef.current = null;
          }
        } else {
        const totalWalkTime = move.walkPath.length * anim.stepDuration;

        if (elapsed < totalWalkTime) {
          const stepIdx = Math.floor(elapsed / anim.stepDuration);
          const localT = (elapsed % anim.stepDuration) / anim.stepDuration;
          const prevTile = stepIdx === 0 ? move.fromTile : move.walkPath[stepIdx - 1];
          const nextTile = move.walkPath[stepIdx];

          if (stepIdx !== anim.lastHopIndex) {
            anim.lastHopIndex = stepIdx;
            soundManager.playPawnHop(stepIdx);
            const pt = getMonopolyTileCenter(nextTile);
            spawnBurst(pt.x, pt.y, ['#fde68a', '#ffffff'], 4, 'circle', 0.4);
            if (nextTile === 0 && !anim.goBannerShown) {
              anim.goBannerShown = true;
              pendingGoAdjustedPlayerRef.current = move.playerId;
              soundManager.playCashGain();
              spawnBurst(pt.x, pt.y, ['#34d399', '#facc15', '#ffffff'], 18, 'star', 1.3);
              spawnBanner(pt.x - 45, pt.y - 52, '🏁 +Rp 200rb START!', '#ecfdf5', '#059669');
            }
          }

          const pA = getMonopolyTileCenter(prevTile);
          const pB = getMonopolyTileCenter(nextTile);
          const px = pA.x + (pB.x - pA.x) * localT;
          const py = pA.y + (pB.y - pA.y) * localT;
          const facing: 1 | -1 = Math.abs(pB.x - pA.x) > 1 ? (pB.x >= pA.x ? 1 : -1) : nextTile <= 20 ? -1 : 1;

          overridePawnPos[move.playerId] = {
            x: px,
            y: py,
            z: Math.sin(localT * Math.PI) * 5,
            facing,
            walkCycle: (elapsed / anim.stepDuration) * 1.45,
            isWalking: true,
            stepBadge: `${stepIdx + 1}/${move.walkPath.length}`,
          };
          visualPositionsRef.current[move.playerId] = nextTile;
          activeZoomTarget = { x: px, y: py };
          lastFocusPtRef.current = { x: px, y: py };
          landZoomHoldUntilRef.current = nowMs + 360;
        } else {
          const finalWalkTile = move.walkPath[move.walkPath.length - 1] ?? move.toTile;
          const warpedByPortal = finalWalkTile !== move.toTile && Boolean(pendingSkillEffectRef.current);
          visualPositionsRef.current[move.playerId] = warpedByPortal ? finalWalkTile : move.toTile;
          const landPt = getMonopolyTileCenter(visualPositionsRef.current[move.playerId]);
          lastFocusPtRef.current = landPt;
          landZoomHoldUntilRef.current = nowMs + 360;
          spawnBurst(landPt.x, landPt.y, ['#ffffff', '#fde68a'], 8, 'circle', 0.65);
          activeAnimRef.current = null;
        }
        }
      }

      // Detect cash transfers, fines, taxes, and jail bails to trigger physical Character Money Throw animations
      // AND start queued skill card 3D VFX ONLY AFTER the active pawn has landed on its destination tile!
      const pawnHasLanded =
        !activeAnimRef.current &&
        moveQueueRef.current.length === 0 &&
        lastQueuedSeqRef.current === (state.lastMove?.seq || 0);

      if (pawnHasLanded && pendingSkillEffectRef.current) {
        const eff = pendingSkillEffectRef.current;
        pendingSkillEffectRef.current = null;
        const glides: Record<string, SkillGlidePawn> = {};
        Object.values(state.players).forEach((pl) => {
          if (pl.isBankrupt) return;
          const prevVis = visualPositionsRef.current[pl.playerId];
          if (prevVis !== undefined && prevVis !== pl.position) {
            const fromPt = getMonopolyTileCenter(prevVis);
            const toPt = getMonopolyTileCenter(pl.position);
            glides[pl.playerId] = {
              fromX: fromPt.x,
              fromY: fromPt.y,
              toX: toPt.x,
              toY: toPt.y,
              toTile: pl.position,
              label: eff.skill === 'magnet' ? '🧲 Tarik' : eff.skill === 'black_hole' ? '🌀 Warp' : '✨ Pindah',
            };
          }
        });

        const focusPt = getMonopolyTileCenter(eff.targetTileIndex ?? eff.tileIndex);
        const srcPt = getMonopolyTileCenter(eff.tileIndex);
        lastFocusPtRef.current = focusPt;
        landZoomHoldUntilRef.current = Math.max(landZoomHoldUntilRef.current, nowMs + 1500);

        const skillPalette: Record<string, string[]> = {
          free_toll: ['#6EE7B7', '#10B981', '#FDE68A'],
          instant_hotel: ['#FEF08A', '#FBBF24', '#FB923C'],
          black_hole: ['#E9D5FF', '#A855F7', '#22D3EE'],
          magnet: ['#BAE6FD', '#38BDF8', '#FFFFFF'],
          wall: ['#FED7AA', '#FB923C', '#EF4444'],
          relocate_player: ['#FBCFE8', '#EC4899', '#A855F7'],
        };
        const pal = skillPalette[eff.skill] || ['#FDE68A', '#FBBF24', '#FFFFFF'];
        spawnBurst(srcPt.x, srcPt.y, pal, 20, 'star', 1.25);
        if (eff.targetTileIndex !== undefined && eff.targetTileIndex !== eff.tileIndex) {
          spawnBurst(focusPt.x, focusPt.y, pal, 20, 'star', 1.25);
        }
        if (eff.skill === 'instant_hotel') {
          soundManager.playBuildHouse();
        } else if (eff.skill === 'free_toll') {
          soundManager.playCashGain();
        } else {
          soundManager.playSkill(eff.skill);
        }

        activeSkillEffectRef.current = {
          effect: eff,
          startTimeMs: nowMs,
          durationMs: 3200,
          holdUntilMs: nowMs + 1150,
          glides,
          committedGlides: Object.keys(glides).length === 0,
        };
      }

      if (activeSkillEffectRef.current) {
        const skillAnim = activeSkillEffectRef.current;
        const skillElapsed = nowMs - skillAnim.startTimeMs;
        if (skillElapsed >= skillAnim.durationMs) {
          activeSkillEffectRef.current = null;
        } else {
          const glideDuration = 620;
          const entries = Object.entries(skillAnim.glides);
          if (entries.length > 0 && skillElapsed < glideDuration) {
            const rawT = skillElapsed / glideDuration;
            const easeT = 1 - Math.pow(1 - rawT, 3);
            entries.forEach(([pId, g]) => {
              const gx = g.fromX + (g.toX - g.fromX) * easeT;
              const gy = g.fromY + (g.toY - g.fromY) * easeT;
              overridePawnPos[pId] = {
                x: gx,
                y: gy,
                z: Math.sin(rawT * Math.PI) * 34,
                facing: g.toX >= g.fromX ? 1 : -1,
                walkCycle: rawT * 6,
                isWalking: true,
                stepBadge: g.label,
              };
            });
          } else if (!skillAnim.committedGlides) {
            skillAnim.committedGlides = true;
            entries.forEach(([pId, g]) => {
              visualPositionsRef.current[pId] = g.toTile;
            });
          }
        }
      }

      if (pawnHasLanded) {
        const cashDeltas: Array<{ playerId: string; delta: number }> = [];
        Object.values(state.players).forEach((p) => {
          const prevCash = settledCashRef.current[p.playerId];
          if (prevCash === undefined) {
            settledCashRef.current[p.playerId] = p.cash;
            return;
          }
          if (p.cash !== prevCash) {
            const rawDelta = p.cash - prevCash;
            settledCashRef.current[p.playerId] = p.cash;
            let delta = rawDelta;
            if (pendingGoAdjustedPlayerRef.current === p.playerId) {
              pendingGoAdjustedPlayerRef.current = null;
              delta -= 200_000;
            }
            if (delta !== 0) {
              cashDeltas.push({ playerId: p.playerId, delta });
            }
          }
        });

        const freeParkingGrew = (state.freeParkingPot || 0) > prevFreeParkingPotRef.current;
        prevFreeParkingPotRef.current = state.freeParkingPot || 0;

        if (cashDeltas.length > 0) {
          const payers = cashDeltas.filter((d) => d.delta < 0).sort((a, b) => a.delta - b.delta);
          const receivers = cashDeltas.filter((d) => d.delta > 0).sort((a, b) => b.delta - a.delta);
          const newestLog = state.logs[0];
          const isFineOrTaxOrBail = Boolean(
            newestLog &&
              (newestLog.type === 'jail' ||
                newestLog.type === 'card' ||
                newestLog.type === 'rent' ||
                /pajak|denda|jaminan|penjara|akuisisi|bayar/i.test(newestLog.text))
          );

          const buildBills = (count: number) => {
            const billPalette = ['#16B981', '#16B8A6', '#38BDF8', '#F472B6', '#FBBF24'];
            return Array.from({ length: count }, (_, idx) => {
              const isCoin = idx % 3 === 2;
              return {
                delay: (idx / count) * 0.28,
                duration: 0.62 + (idx % 3) * 0.08,
                arcHeight: 85 + (idx % 4) * 26,
                spreadX: ((idx % 5) - 2) * 14,
                spreadY: ((idx % 3) - 1) * 10,
                spinRate: (idx % 2 === 0 ? 1 : -1) * (6 + (idx % 4) * 2.2),
                initialAngle: idx * 0.7,
                color: isCoin ? '#FBBF24' : billPalette[idx % billPalette.length],
                isCoin,
              };
            });
          };

          if (payers.length > 0 && receivers.length > 0) {
            // Player-to-player rent or property acquisition payment!
            const payerId = payers[0].playerId;
            const receiverId = receivers[0].playerId;
            const transferAmt = Math.min(Math.abs(payers[0].delta), receivers[0].delta) || Math.abs(payers[0].delta);
            const fromPt = getMonopolyTileCenter(visualPositionsRef.current[payerId] ?? state.players[payerId]?.position ?? 0);
            const toPt = getMonopolyTileCenter(visualPositionsRef.current[receiverId] ?? state.players[receiverId]?.position ?? 0);
            landZoomHoldUntilRef.current = nowMs + 80; // Zoom smoothly out so both pawns are visible across the board
            soundManager.playCashPay();
            moneyThrowsRef.current.push({
              fromPlayerId: payerId,
              toPlayerId: receiverId,
              fromX: fromPt.x,
              fromY: fromPt.y - 12,
              toX: toPt.x,
              toY: toPt.y - 12,
              amount: transferAmt,
              startTime: nowMs,
              totalDuration: 1050,
              impactSpawned: false,
              bills: buildBills(11),
            });
            spawnBanner(fromPt.x, fromPt.y - 44, `💸 -${formatRupiah(transferAmt, true)}`, '#FFF1F2', '#E11D48');
          } else if (payers.length > 0 && isFineOrTaxOrBail) {
            // Fine, Tax, Jail Bail, or Card Penalty thrown to Bank / Free Parking Pot!
            const payerId = payers[0].playerId;
            const payAmt = Math.abs(payers[0].delta);
            const fromPt = getMonopolyTileCenter(visualPositionsRef.current[payerId] ?? state.players[payerId]?.position ?? 0);
            const targetX = freeParkingGrew ? 706 : 500;
            const targetY = freeParkingGrew ? 185 : 465;
            landZoomHoldUntilRef.current = nowMs + 80;
            soundManager.playCashPay();
            moneyThrowsRef.current.push({
              fromPlayerId: payerId,
              toPlayerId: null,
              fromX: fromPt.x,
              fromY: fromPt.y - 12,
              toX: targetX,
              toY: targetY,
              amount: payAmt,
              startTime: nowMs,
              totalDuration: 980,
              impactSpawned: false,
              bills: buildBills(9),
            });
            spawnBanner(fromPt.x, fromPt.y - 44, `💸 -${formatRupiah(payAmt, true)}`, '#FFF1F2', '#E11D48');
          } else {
            // Standard cash gain / property buy bursts
            cashDeltas.forEach(({ playerId, delta }) => {
              const pos = visualPositionsRef.current[playerId] ?? state.players[playerId]?.position ?? 0;
              const pt = getMonopolyTileCenter(pos);
              if (delta > 0) {
                spawnBurst(pt.x, pt.y - 16, ['#34d399', '#fde047', '#ffffff'], 16, 'star', 1.15);
                spawnBanner(pt.x, pt.y - 44, `💰 +${formatRupiah(delta, true)}`, '#ecfdf5', '#059669');
              } else {
                spawnBurst(pt.x, pt.y - 16, ['#fb7185', '#f59e0b'], 10, 'circle', 0.8);
                spawnBanner(pt.x, pt.y - 44, `💸 -${formatRupiah(Math.abs(delta), true)}`, '#fff1f2', '#e11d48');
              }
            });
          }
        }
      }

      // Advance active money-throw animations & animate thrower / catcher pawns
      moneyThrowsRef.current = moneyThrowsRef.current.filter((mt) => {
        const elapsed = nowMs - mt.startTime;
        const progress = Math.min(1, elapsed / mt.totalDuration);

        if (progress < 0.42 && !overridePawnPos[mt.fromPlayerId]) {
          const throwT = progress / 0.42;
          overridePawnPos[mt.fromPlayerId] = {
            x: mt.fromX,
            y: mt.fromY + 12,
            z: Math.sin(throwT * Math.PI * 2) * 8,
            facing: mt.toX >= mt.fromX ? 1 : -1,
            walkCycle: throwT * 3.8,
            isWalking: true,
          };
        }

        if (mt.toPlayerId && progress >= 0.7 && !overridePawnPos[mt.toPlayerId]) {
          const catchT = (progress - 0.7) / 0.3;
          overridePawnPos[mt.toPlayerId] = {
            x: mt.toX,
            y: mt.toY + 12,
            z: Math.sin(catchT * Math.PI) * 10,
            facing: mt.fromX >= mt.toX ? 1 : -1,
            walkCycle: 0,
            isWalking: false,
          };
        }

        if (!mt.impactSpawned && progress >= 0.78) {
          mt.impactSpawned = true;
          soundManager.playCashGain();
          spawnBurst(mt.toX, mt.toY - 8, ['#16B981', '#FBBF24', '#FFF4D6'], 16, 'star', 1.15);
          if (mt.toPlayerId) {
            spawnBanner(mt.toX, mt.toY - 36, `💰 +${formatRupiah(mt.amount, true)}`, '#ECFDF5', '#087B58');
          } else {
            spawnBanner(mt.toX, mt.toY - 26, `🏦 +${formatRupiah(mt.amount, true)}`, '#17243D', '#FBBF24');
          }
        }

        return elapsed < mt.totalDuration;
      });

      // Butter-smooth 2D camera zoom & focus damping
      const shouldZoomIn =
        (Boolean(activeZoomTarget) || nowMs < landZoomHoldUntilRef.current) && moneyThrowsRef.current.length === 0;
      const targetZoom = shouldZoomIn ? 1.66 : 1.0;
      const rawFocus = activeZoomTarget || (shouldZoomIn ? lastFocusPtRef.current : { x: BOARD_SIZE / 2, y: BOARD_SIZE / 2 });
      const cam = camRef.current;

      const focusLerp = 1 - Math.exp(-8.5 * dt);
      cam.focusX += (rawFocus.x - cam.focusX) * focusLerp;
      cam.focusY += (rawFocus.y - cam.focusY) * focusLerp;

      const zoomSpeed = shouldZoomIn ? 5.6 : 4.8;
      const zoomLerp = 1 - Math.exp(-zoomSpeed * dt);
      cam.zoom += (targetZoom - cam.zoom) * zoomLerp;
      if (Math.abs(targetZoom - cam.zoom) < 0.002) cam.zoom = targetZoom;

      const halfSpan = BOARD_SIZE / (2 * Math.max(1, cam.zoom));
      const clampedX = Math.max(halfSpan, Math.min(BOARD_SIZE - halfSpan, cam.focusX));
      const clampedY = Math.max(halfSpan, Math.min(BOARD_SIZE - halfSpan, cam.focusY));
      const panBlend = Math.min(1, Math.max(0, (cam.zoom - 1) / 0.66));
      cam.x = (BOARD_SIZE / 2) * (1 - panBlend) + clampedX * panBlend;
      cam.y = (BOARD_SIZE / 2) * (1 - panBlend) + clampedY * panBlend;

      const zoomedNow = cam.zoom > 1.06 || shouldZoomIn;
      if (zoomedNow !== isCameraZoomedRef.current) {
        isCameraZoomedRef.current = zoomedNow;
        setIsCameraZoomed(zoomedNow);
      }

      const isSkillBurstBusy = Boolean(
        pendingSkillEffectRef.current ||
          (activeSkillEffectRef.current && nowMs < activeSkillEffectRef.current.holdUntilMs)
      );
      const isBusyNow =
        Boolean(activeAnimRef.current) ||
        moveQueueRef.current.length > 0 ||
        moneyThrowsRef.current.length > 0 ||
        isSkillBurstBusy;
      if (isBusyNow !== wasBusyRef.current) {
        wasBusyRef.current = isBusyNow;
        onAnimationBusyChangeRef.current?.(isBusyNow);
      }

      // Rebuild offscreen static board cache ONLY when board state / sprites change
      const deferInstantHotel = pendingSkillEffectRef.current?.skill === 'instant_hotel' ? pendingSkillEffectRef.current.tileIndex : -1;
      const propSig = Object.entries(state.properties)
        .map(([idx, pr]) => {
          const effectiveHouses = Number(idx) === deferInstantHotel && pr.houses === 5 ? 4 : pr.houses;
          return `${idx}:${pr.ownerId || ''}:${effectiveHouses}:${pr.isMortgaged ? 1 : 0}`;
        })
        .join(';');
      const cacheKey = `${propSig}|${state.availableHouses}|${state.availableHotels}|${state.freeParkingPot}|${state.gameMode}|${deferInstantHotel}`;

      if (!boardCacheCanvasRef.current) {
        const off = document.createElement('canvas');
        off.width = BOARD_SIZE * CACHE_SCALE;
        off.height = BOARD_SIZE * CACHE_SCALE;
        boardCacheCanvasRef.current = off;
      }
      if (boardCacheKeyRef.current !== cacheKey) {
        boardCacheKeyRef.current = cacheKey;
        const cctx = boardCacheCanvasRef.current.getContext('2d');
        if (cctx) {
          cctx.save();
          cctx.setTransform(CACHE_SCALE, 0, 0, CACHE_SCALE, 0, 0);
          cctx.clearRect(0, 0, BOARD_SIZE, BOARD_SIZE);
          drawMonopolyBoardSurface2D(cctx, state, deferInstantHotel);
          cctx.restore();
        }
      }

      ctx.save();
      ctx.scale(renderScale, renderScale);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'medium';
      ctx.clearRect(0, 0, BOARD_SIZE, BOARD_SIZE);

      // Apply Smooth Camera Transform
      ctx.save();
      ctx.translate(BOARD_SIZE / 2, BOARD_SIZE / 2);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);

      // 1. ULTRA-FAST BLIT OF CACHED 2D BOARD + LIGHTWEIGHT DYNAMIC TILE PULSE + LIVE 60FPS 3D STRUCTURES
      ctx.drawImage(boardCacheCanvasRef.current, 0, 0, BOARD_SIZE, BOARD_SIZE);
      const myVisualTile = visualPositionsRef.current[myPlayerId];
      const isBoardMoving = Boolean(
        activeAnimRef.current ||
          moveQueueRef.current.length > 0 ||
          (state.lastMove && state.lastMove.seq > lastQueuedSeqRef.current)
      );
      drawDynamicTileHighlights(ctx, state, selectedTileRef.current, timeSec, myPlayerId, isBoardMoving, myVisualTile);
      drawLiveSkillStructures3D(ctx, state, timeSec);

      // 2. DRAW CHARACTER PAWNS
      const activePlayers = state.playerOrder
        .map((id) => state.players[id])
        .filter((p) => Boolean(p && !p.isBankrupt));

      const tileOccupants: Record<number, string[]> = {};
      activePlayers.forEach((p) => {
        if (overridePawnPos[p.playerId]) return;
        const pos = visualPositionsRef.current[p.playerId] ?? p.position;
        if (!tileOccupants[pos]) tileOccupants[pos] = [];
        tileOccupants[pos].push(p.playerId);
      });

      const drawQueue: Array<{ pawn: DrawnPawnData; sortY: number }> = [];
      activePlayers.forEach((p) => {
        const over = overridePawnPos[p.playerId];
        let x: number;
        let y: number;
        let z = 0;
        let facing: 1 | -1 = 1;
        let walkCycle = 0;
        let isWalking = false;
        let stepBadge: string | undefined;

        if (over) {
          x = over.x;
          y = over.y;
          z = over.z;
          facing = over.facing;
          walkCycle = over.walkCycle;
          isWalking = over.isWalking;
          stepBadge = over.stepBadge;
        } else {
          const pos = visualPositionsRef.current[p.playerId] ?? p.position;
          const center = getMonopolyTileCenter(pos);
          const group = tileOccupants[pos] || [p.playerId];
          const slotIdx = Math.max(0, group.indexOf(p.playerId));
          const count = group.length;
          const spreadR = count === 1 ? 0 : pos % 10 === 0 ? 28 : 18;
          const angle = (slotIdx / Math.max(1, count)) * Math.PI * 2 - Math.PI / 4;
          x = center.x + (count > 1 ? Math.cos(angle) * spreadR : 0);
          y = center.y + (count > 1 ? Math.sin(angle) * spreadR * 0.72 : 4) + (p.inJail ? -4 : 0);
          facing = pos >= 10 && pos < 30 ? 1 : -1;
        }

        const isWinner = state.winnerId === p.playerId;
        const scale = isWinner ? 1.05 : activePlayers.length > 4 ? 0.72 : 0.78;

        drawQueue.push({
          sortY: y + (p.playerId === state.currentTurnPlayerId ? 2 : 0),
          pawn: {
            playerId: p.playerId,
            x,
            y,
            z,
            spin: 0,
            scale,
            facing,
            walkCycle,
            isWalking,
            isClimbing: false,
            isCelebrating: isWinner,
            stepBadge,
            isTurn: state.currentTurnPlayerId === p.playerId && !state.winnerId,
            isMe: p.playerId === myPlayerId,
            color: p.color,
            avatarId: normalizeAvatarId(p.avatar),
            nickname: p.nickname,
          },
        });
      });

      drawQueue.sort((a, b) => a.sortY - b.sortY);
      drawQueue.forEach(({ pawn }) => {
        draw3DCharacterPawn(ctx, pawn, timeSec);
        const playerObj = state.players[pawn.playerId];
        if (playerObj?.inJail && !pawn.isWalking) {
          ctx.save();
          ctx.fillStyle = 'rgba(220, 38, 38, 0.94)';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6;
          roundRect(ctx, pawn.x - 22, pawn.y + 8, 44, 16, 8);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 9.5px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('TAHANAN', pawn.x, pawn.y + 16);
          ctx.restore();
        }
        if (pawn.stepBadge) {
          drawActiveStepPill(ctx, pawn);
        }
        if (pawn.isMe) {
          drawYouArrow(ctx, pawn, timeSec);
        }
      });

      // Draw live Emote & Chat bubbles directly above character pawns on the board
      const activeEmotes = useEmoteStore.getState().activeEmotes;
      const emoteByPlayer: Record<string, (typeof activeEmotes)[number]> = {};
      for (const em of activeEmotes) {
        emoteByPlayer[em.playerId] = em;
      }

      const chatMsgs = useGameStore.getState().chatMessages;
      const latestChatByPlayer: Record<string, (typeof chatMsgs)[number]> = {};
      if (chatMsgs && chatMsgs.length > 0) {
        const wallNow = Date.now();
        for (let ci = chatMsgs.length - 1; ci >= 0; ci--) {
          const m = chatMsgs[ci];
          if (wallNow - m.timestamp > 4500) break;
          if (!latestChatByPlayer[m.playerId]) latestChatByPlayer[m.playerId] = m;
        }
      }

      drawQueue.forEach(({ pawn }) => {
        const pEmote = emoteByPlayer[pawn.playerId];
        const msg = latestChatByPlayer[pawn.playerId];
        const accentHex = getBoardPlayerPalette(pawn.color).main;
        const baseAnchorY = pawn.y - 46 * pawn.scale - pawn.z;

        if (pEmote) {
          const emoteMeta = EMOTE_LIST.find((e) => e.id === pEmote.emoteId) || EMOTE_LIST[0];
          drawPawnEmoteBubble(
            ctx,
            pawn.x,
            baseAnchorY,
            pEmote.emoteId,
            emoteMeta.label,
            accentHex,
            timeSec,
            BOARD_SIZE
          );
        }

        if (msg) {
          drawPawnChatBubble(
            ctx,
            pawn.x,
            pEmote ? baseAnchorY - 76 : baseAnchorY,
            msg.message,
            pawn.nickname,
            accentHex,
            timeSec,
            BOARD_SIZE
          );
        }
      });

      // 3. DRAW FLYING BANKNOTES & GOLD COINS (CHARACTER THROWING MONEY ANIMATION)
      moneyThrowsRef.current.forEach((mt) => {
        const elapsedSec = (nowMs - mt.startTime) / 1000;
        mt.bills.forEach((bill) => {
          const localSec = elapsedSec - bill.delay;
          if (localSec < 0 || localSec > bill.duration) return;
          const t = localSec / bill.duration;
          const easeT = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          const arcLift = Math.sin(t * Math.PI) * bill.arcHeight;
          const groundX = mt.fromX + (mt.toX + bill.spreadX - mt.fromX) * easeT;
          const groundY = mt.fromY + (mt.toY + bill.spreadY - mt.fromY) * easeT;
          const drawY = groundY - arcLift;
          const alpha = t < 0.12 ? t / 0.12 : t > 0.86 ? (1 - t) / 0.14 : 1;

          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
          // Ground shadow under flying bill/coin
          ctx.fillStyle = 'rgba(16, 26, 53, 0.28)';
          ctx.beginPath();
          ctx.ellipse(groundX, groundY + 6, bill.isCoin ? 6 : 9, 3.5, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.translate(groundX, drawY);
          const rot = bill.initialAngle + localSec * bill.spinRate;
          const scalePulse = 0.92 + Math.sin(t * Math.PI) * 0.35;
          ctx.scale(scalePulse, scalePulse);
          ctx.rotate(rot);

          if (bill.isCoin) {
            const coinSpinX = Math.max(0.28, Math.abs(Math.cos(localSec * 10)));
            ctx.scale(coinSpinX, 1);
            ctx.fillStyle = '#FBBF24';
            ctx.strokeStyle = '#7C4D1B';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#FFFDF6';
            ctx.font = '900 7.5px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('Rp', 0, 0.5);
          } else {
            ctx.fillStyle = bill.color;
            ctx.strokeStyle = '#FFFDF6';
            ctx.lineWidth = 1.4;
            roundRect(ctx, -11, -6, 22, 12, 2.5);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = 'rgba(255, 253, 246, 0.9)';
            ctx.font = '900 7px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('Rp', 0, 0.5);
          }
          ctx.restore();
        });
      });

      // 3B. ARRIVAL-GATED 3D SKILL ACTIVATION SHOWCASE (FLOATING 3D HOLOGRAPHIC CARD + SHOCKWAVES + BEAMS)
      if (activeSkillEffectRef.current) {
        drawSkillShowcase3D(ctx, activeSkillEffectRef.current, timeSec, nowMs);
      }

      // 4. PARTICLES & FLOATING RUPIAH BANNERS
      particlesRef.current = particlesRef.current.filter((pt) => {
        pt.life += dt;
        if (pt.life >= pt.maxLife) return false;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 120 * dt;
        const alpha = 1 - pt.life / pt.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        if (pt.kind === 'star') {
          drawStar(ctx, pt.x, pt.y, 4, pt.size, pt.size * 0.45);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        return true;
      });

      bannersRef.current = bannersRef.current.filter((b) => {
        b.life += dt;
        if (b.life >= b.maxLife) return false;
        const progress = b.life / b.maxLife;
        const rise = progress * 28;
        const alpha = progress < 0.7 ? 1 : (1 - progress) / 0.3;
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.font = '900 15px system-ui, sans-serif';
        const tw = ctx.measureText(b.text).width + 22;
        const bx = Math.max(tw / 2 + 12, Math.min(BOARD_SIZE - tw / 2 - 12, b.x));
        const by = Math.max(26, b.y - rise);
        ctx.fillStyle = b.bgColor;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        roundRect(ctx, bx - tw / 2, by - 15, tw, 30, 15);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = b.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.text, bx, by + 0.5);
        ctx.restore();
        return true;
      });

      ctx.restore(); // camera
      ctx.restore(); // scale
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [myPlayerId]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const screenX = ((e.clientX - rect.left) / rect.width) * BOARD_SIZE;
    const screenY = ((e.clientY - rect.top) / rect.height) * BOARD_SIZE;
    const cam = camRef.current;
    const boardX = (screenX - BOARD_SIZE / 2) / cam.zoom + cam.x;
    const boardY = (screenY - BOARD_SIZE / 2) / cam.zoom + cam.y;

    // Allow clicking directly on the Kesempatan / Dana Umum deck stack ONLY after pawn has finished moving & landed!
    const st = gameStateRef.current;
    const mySt = st.players[myPlayerId];
    const isBoardMoving = Boolean(
      activeAnimRef.current ||
        moveQueueRef.current.length > 0 ||
        (st.lastMove && st.lastMove.seq > lastQueuedSeqRef.current)
    );
    const hasMyPawnLanded = Boolean(mySt && visualPositionsRef.current[myPlayerId] === mySt.position);
    if (
      !isBoardMoving &&
      hasMyPawnLanded &&
      st.currentTurnPlayerId === myPlayerId &&
      st.phase === 'draw_card_decision' &&
      st.pendingCardDeck &&
      mySt &&
      MONOPOLY_BOARD_TILES[mySt.position]?.type === st.pendingCardDeck &&
      onClickDeck
    ) {
      const deckPt = st.pendingCardDeck === 'chance' ? { x: 235, y: 225 } : { x: 765, y: 775 };
      if (Math.hypot(boardX - deckPt.x, boardY - deckPt.y) <= 95) {
        onClickDeck(st.pendingCardDeck);
        return;
      }
    }

    const idx = getTileIndexFromPoint(boardX, boardY);
    if (idx !== null) {
      if (st.phase === 'skill_target_decision' && st.currentTurnPlayerId === myPlayerId && onSkillTargetSelect) {
        onSkillTargetSelect(idx);
        return;
      }
      onSelectTile(idx);
    }
  };

  return (
    <div className="relative w-full max-w-[720px] mx-auto select-none">
      {/* Crisp Top-Down 2D Tabletop Frame */}
      <div
        className="relative w-full aspect-square rounded-2xl sm:rounded-3xl p-2 sm:p-2.5 shadow-[0_20px_58px_rgba(16,26,53,0.78),0_0_38px_rgba(22,184,166,0.18)]"
        style={{
          background: `linear-gradient(145deg, ${MONOPOLY_THEME.board.borderLight} 0%, ${MONOPOLY_THEME.board.border} 52%, ${MONOPOLY_THEME.board.borderDark} 100%)`,
          border: '2px solid rgba(251, 191, 36, 0.58)',
        }}
      >
        {/* Decorative Gold Corner Studs */}
        <span className="absolute top-1.5 left-1.5 w-2 h-2 rounded-full bg-[#FBBF24] shadow z-20" />
        <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#FBBF24] shadow z-20" />
        <span className="absolute bottom-1.5 left-1.5 w-2 h-2 rounded-full bg-[#FBBF24] shadow z-20" />
        <span className="absolute bottom-1.5 right-1.5 w-2 h-2 rounded-full bg-[#FBBF24] shadow z-20" />

        {/* Inner 2D Playfield */}
        <div className="relative w-full h-full rounded-xl sm:rounded-2xl overflow-hidden border-2 border-[#FBBF24]/70 bg-[#087B58]">
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            className={`w-full h-full block ${skillTargetMode ? 'cursor-crosshair' : 'cursor-pointer'}`}
          />

          {skillTargetMode && <div className="absolute top-2 left-1/2 -translate-x-1/2 z-30 pointer-events-none rounded-full border border-amber-200/70 bg-[#14243A]/95 px-3 py-1.5 text-center text-[10px] font-black text-amber-100 shadow-xl animate-pulse">
            {skillTargetMode === 'black_hole' ? '🌀 Pilih kota pintu masuk Black Hole' : skillTargetMode === 'wall' ? '🧱 Klik peta untuk lokasi Tembok' : '✨ Klik peta untuk memindahkan lawan ke petak ini'}
          </div>}

          {/* Center Board Felt Stage Overlay (Dice + Center Decision Prompts — fades out smoothly during zoom-in!) */}
          {centerOverlay && (
            <div
              className={`absolute inset-[14%] flex flex-col items-center justify-center p-0.5 sm:p-2 pointer-events-none transition-opacity duration-200 z-20 ${
                isCameraZoomed ? 'opacity-0' : 'opacity-100'
              }`}
            >
              <div className="pointer-events-auto w-full flex flex-col items-center justify-center">
                {centerOverlay}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

function drawDynamicTileHighlights(
  ctx: CanvasRenderingContext2D,
  state: MonopolyGameState,
  selectedTileIndex: number | null,
  timeSec: number,
  myPlayerId: string,
  isBoardMoving: boolean,
  myVisualTile?: number
) {
  const pulse = 0.55 + 0.45 * Math.sin(timeSec * 6);
  for (let i = 0; i < 40; i++) {
    const isSelected = selectedTileIndex === i;
    const isPendingBuy =
      !isBoardMoving &&
      state.pendingTileIndex === i &&
      (state.phase === 'buy_decision' || state.phase === 'takeover_decision' || state.phase === 'build_decision');
    if (!isSelected && !isPendingBuy) continue;

    const r = getMonopolyTileRect(i);
    ctx.save();
    ctx.fillStyle = `rgba(251, 191, 36, ${0.28 * pulse})`;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
    ctx.restore();
  }

  // Interactive glowing ring on active Card Deck ONLY AFTER pawn has finished walking & stepped onto that deck tile
  const myTurnPlayer = state.players[myPlayerId];
  const hasLanded = Boolean(myTurnPlayer && myVisualTile === myTurnPlayer.position);
  const isMyDrawDeck =
    !isBoardMoving &&
    hasLanded &&
    state.currentTurnPlayerId === myPlayerId &&
    state.phase === 'draw_card_decision' &&
    Boolean(state.pendingCardDeck) &&
    Boolean(myTurnPlayer && MONOPOLY_BOARD_TILES[myTurnPlayer.position]?.type === state.pendingCardDeck);

  if (isMyDrawDeck && state.pendingCardDeck) {
    const isChance = state.pendingCardDeck === 'chance';
    const cx = isChance ? 235 : 765;
    const cy = isChance ? 225 : 775;
    const bounce = Math.sin(timeSec * 6.5) * 6;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.12);
    ctx.strokeStyle = isChance ? '#FB923C' : '#38BDF8';
    ctx.lineWidth = 4.5 + 2.2 * pulse;
    roundRect(ctx, -82, -56, 164, 112, 16);
    ctx.stroke();

    ctx.strokeStyle = '#FFFDF6';
    ctx.lineWidth = 2.2;
    roundRect(ctx, -77, -51, 154, 102, 14);
    ctx.stroke();
    ctx.restore();

    // Floating click indicator pill
    ctx.save();
    ctx.fillStyle = '#17243D';
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 2.2;
    roundRect(ctx, cx - 60, cy + (isChance ? 58 : -88) + bounce, 120, 25, 12.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE68A';
    ctx.font = '900 11.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('👇 KLIK KARTU!', cx, cy + (isChance ? 70.5 : -75.5) + bounce);
    ctx.restore();
  }
}

function drawMonopolyBoardSurface2D(
  ctx: CanvasRenderingContext2D,
  state: MonopolyGameState,
  deferInstantHotelTile: number = -1
) {
  // 1. Center Emerald Felt Tabletop (Vibrant Emerald + Luminous Highlight)
  const centerGrad = ctx.createRadialGradient(500, 480, 45, 500, 500, 540);
  centerGrad.addColorStop(0, MONOPOLY_THEME.board.highlight);
  centerGrad.addColorStop(0.54, MONOPOLY_THEME.board.center);
  centerGrad.addColorStop(1, MONOPOLY_THEME.board.centerDeep);
  ctx.fillStyle = centerGrad;
  ctx.fillRect(CORNER_SIZE, CORNER_SIZE, SIDE_LEN, SIDE_LEN);

  // Subtle decorative diamond & inner frame inside felt
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 244, 214, 0.16)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(500, CORNER_SIZE + 28);
  ctx.lineTo(BOARD_SIZE - CORNER_SIZE - 28, 500);
  ctx.lineTo(500, BOARD_SIZE - CORNER_SIZE - 28);
  ctx.lineTo(CORNER_SIZE + 28, 500);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // Inner golden lip
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
  ctx.lineWidth = 3;
  ctx.strokeRect(CORNER_SIZE + 6, CORNER_SIZE + 6, SIDE_LEN - 12, SIDE_LEN - 12);

  // Larger, ornate 3D stacked Corner Deck Boxes (leave middle open for Dice & Cards!)
  drawDeckBox(ctx, 235, 225, 'chance', 'KESEMPATAN', '#FB923C', '#C2410C', '#FDE68A', -0.12);
  drawDeckBox(ctx, 765, 775, 'community', 'DANA UMUM', '#38BDF8', '#1E3A8A', '#BAE6FD', -0.12);

  if (state.gameMode === 'monopoli-cepat' || state.freeParkingPot > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(23, 36, 61, 0.92)';
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 2.2;
    roundRect(ctx, 672, 154, 176, 48, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE68A';
    ctx.font = '900 9.5px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🅿️ JACKPOT PARKIR', 760, 171);
    ctx.fillStyle = '#20B982';
    ctx.font = '900 15px system-ui, -apple-system, sans-serif';
    ctx.fillText(formatRupiah(state.freeParkingPot), 760, 191);
    ctx.restore();
  }

  // Subtle Monopoly Watermark Crest near top-center
  ctx.save();
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = '#FFF4D6';
  ctx.font = '900 15px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MONOPOLI NUSANTARA', 500, 174);
  ctx.restore();

  // 2. DRAW ALL 40 PERIMETER TILES (PURE 2D HD STATIC LAYER)
  for (let i = 0; i < 40; i++) {
    const tile = MONOPOLY_BOARD_TILES[i];
    const r = getMonopolyTileRect(i);
    const rawProp = state.properties[i];
    const prop =
      rawProp && i === deferInstantHotelTile && rawProp.houses === 5
        ? { ...rawProp, houses: 4 }
        : rawProp;
    const owner = prop?.ownerId ? state.players[prop.ownerId] : null;
    const ownerPalette = owner ? getBoardPlayerPalette(owner.color) : null;

    ctx.save();
    const tileGrad = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
    if (prop?.isMortgaged) {
      tileGrad.addColorStop(0, '#CBD5E1');
      tileGrad.addColorStop(1, '#AFC0D8');
    } else {
      tileGrad.addColorStop(0, MONOPOLY_THEME.board.surfaceHighlight);
      tileGrad.addColorStop(0.58, MONOPOLY_THEME.board.surface);
      tileGrad.addColorStop(1, MONOPOLY_THEME.board.surfaceWarm);
    }
    ctx.fillStyle = tileGrad;
    ctx.fillRect(r.x, r.y, r.w, r.h);

    if (ownerPalette && !prop?.isMortgaged) {
      ctx.fillStyle = hexToRgba(ownerPalette.main, 0.14);
      ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    }

    if (ownerPalette) {
      ctx.strokeStyle = ownerPalette.main;
      ctx.lineWidth = 3;
      ctx.strokeRect(r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3);
    }
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(r.x, r.y, r.w, r.h);

    if (r.side === 'corner') {
      drawCornerTile(ctx, tile.index, r);
    } else {
      drawSideTile(ctx, tile, r, prop, owner, ownerPalette, 0);
    }
    ctx.restore();
  }
}

function drawLiveSkillStructures3D(ctx: CanvasRenderingContext2D, state: MonopolyGameState, timeSec: number): void {
  if (!state.skillStructures || state.skillStructures.length === 0) return;
  ctx.save();
  state.skillStructures.forEach((structure) => {
    const rect = getMonopolyTileRect(structure.tileIndex);
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    const color = structure.type === 'wall' ? '#FB923C' : '#C084FC';
    const pulse = 22 + Math.sin(timeSec * 5) * 4;

    ctx.save();
    ctx.globalAlpha = 0.72 + Math.sin(timeSec * 6.5) * 0.2;
    ctx.shadowColor = color;
    ctx.shadowBlur = 22;
    ctx.strokeStyle = color;
    ctx.lineWidth = structure.type === 'wall' ? 2.5 : 3;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, pulse, pulse * 0.52, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (structure.type === 'wall') {
      for (let spark = 0; spark < 4; spark++) {
        const angle = timeSec * 2.8 + (spark * Math.PI) / 2;
        ctx.fillStyle = '#FED7AA';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(angle) * (pulse + 5), cy + Math.sin(angle) * (pulse * 0.5 + 4), 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = '#67E8F9';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 3, pulse - 6, pulse * 0.34, -timeSec * 0.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    drawSkillStructure3D(ctx, rect, structure.type, timeSec);
    if (structure.type === 'black_hole' && structure.destinationTileIndex !== undefined) {
      const exit = getMonopolyTileRect(structure.destinationTileIndex);
      drawBlackHoleExit3D(ctx, exit.x + exit.w / 2, exit.y + exit.h / 2, timeSec);
    }
  });
  ctx.restore();
}

function drawBlackHoleExit3D(ctx: CanvasRenderingContext2D, x: number, y: number, timeSec: number): void {
  ctx.save();
  ctx.translate(x, y);
  const glow = ctx.createRadialGradient(0, -4, 2, 0, 0, 23);
  glow.addColorStop(0, '#083344');
  glow.addColorStop(0.5, '#0891B2');
  glow.addColorStop(0.8, '#67E8F9');
  glow.addColorStop(1, 'rgba(103,232,249,0)');
  ctx.shadowColor = '#22D3EE';
  ctx.shadowBlur = 18;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(0, 3, 23, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let ring = 0; ring < 3; ring++) {
    const t = (timeSec * 0.8 + ring / 3) % 1;
    ctx.globalAlpha = 1 - t * 0.8;
    ctx.strokeStyle = ring % 2 ? '#E0F2FE' : '#67E8F9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 3 - t * 20, 19 * (1 - t * 0.45), 8 * (1 - t * 0.45), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const t = (timeSec * 0.65 + i / 6) % 1;
    const angle = timeSec * 2 + i * Math.PI / 3;
    ctx.globalAlpha = 1 - t;
    ctx.fillStyle = '#CFFAFE';
    ctx.beginPath();
    ctx.arc(Math.cos(angle) * 13 * (1 - t), 2 - t * 25, 2 * (1 - t) + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSkillShowcase3D(
  ctx: CanvasRenderingContext2D,
  active: ActiveSkillAnim,
  timeSec: number,
  nowMs: number
): void {
  const { effect } = active;
  const elapsed = nowMs - active.startTimeMs;
  if (elapsed < 0 || elapsed > active.durationMs) return;

  const progress = elapsed / active.durationMs;
  const fadeAlpha =
    progress < 0.12 ? progress / 0.12 : progress > 0.8 ? Math.max(0, (1 - progress) / 0.2) : 1;

  const skillMeta: Record<string, { color: string; accent: string; dark: string; title: string }> = {
    free_toll: { color: '#10B981', accent: '#6EE7B7', dark: '#064E3B', title: 'BEBAS DENDA!' },
    instant_hotel: { color: '#F59E0B', accent: '#FDE68A', dark: '#78350F', title: 'HOTEL INSTAN!' },
    black_hole: { color: '#8B5CF6', accent: '#67E8F9', dark: '#2E1065', title: 'BLACK HOLE!' },
    magnet: { color: '#0EA5E9', accent: '#BAE6FD', dark: '#1E3A8A', title: 'MAGNET TARIK!' },
    wall: { color: '#F97316', accent: '#FED7AA', dark: '#7C2D12', title: 'TEMBOK AKTIF!' },
    relocate_player: { color: '#EC4899', accent: '#FBCFE8', dark: '#831843', title: 'PINDAH LAWAN!' },
  };
  const meta = skillMeta[effect.skill] || { color: '#FBBF24', accent: '#FEF08A', dark: '#78350F', title: 'SKILL AKTIF!' };

  const srcRect = getMonopolyTileRect(effect.tileIndex);
  const srcCx = srcRect.x + srcRect.w / 2;
  const srcCy = srcRect.y + srcRect.h / 2;
  const targetRect =
    effect.targetTileIndex !== undefined && effect.targetTileIndex !== effect.tileIndex
      ? getMonopolyTileRect(effect.targetTileIndex)
      : null;

  ctx.save();
  ctx.globalAlpha = fadeAlpha;

  // 1. Curved Plasma Arc + Orbiting Orb between source & destination tile
  if (targetRect) {
    const dstCx = targetRect.x + targetRect.w / 2;
    const dstCy = targetRect.y + targetRect.h / 2;
    const midX = (srcCx + dstCx) / 2;
    const midY = (srcCy + dstCy) / 2 - 78;

    ctx.save();
    ctx.shadowColor = meta.color;
    ctx.shadowBlur = 18;
    ctx.strokeStyle = meta.accent;
    ctx.lineWidth = 4.5;
    ctx.setLineDash([12, 8]);
    ctx.lineDashOffset = -elapsed * 0.08;
    ctx.beginPath();
    ctx.moveTo(srcCx, srcCy);
    ctx.quadraticCurveTo(midX, midY, dstCx, dstCy);
    ctx.stroke();
    ctx.setLineDash([]);

    const orbT = Math.min(1, (elapsed % 900) / 900);
    const ox = (1 - orbT) * (1 - orbT) * srcCx + 2 * (1 - orbT) * orbT * midX + orbT * orbT * dstCx;
    const oy = (1 - orbT) * (1 - orbT) * srcCy + 2 * (1 - orbT) * orbT * midY + orbT * orbT * dstCy;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ox, oy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 2. Vertical 3D Light Pillar & Expanding Tilted Shockwave Rings
  const anchorRect = targetRect || srcRect;
  const acx = anchorRect.x + anchorRect.w / 2;
  const acy = anchorRect.y + anchorRect.h / 2;

  [srcRect, ...(targetRect ? [targetRect] : [])].forEach((r, idx) => {
    const rcx = r.x + r.w / 2;
    const rcy = r.y + r.h / 2;
    const waveT = ((elapsed + idx * 240) % 1000) / 1000;
    const radiusX = 14 + waveT * 40;
    const radiusY = radiusX * 0.52;

    ctx.save();
    ctx.globalAlpha = fadeAlpha * (1 - waveT) * 0.85;
    ctx.shadowColor = meta.color;
    ctx.shadowBlur = 20;
    ctx.strokeStyle = meta.accent;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(rcx, rcy + 4, radiusX, radiusY, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Vertical holographic light beam
    ctx.save();
    const beamGrad = ctx.createLinearGradient(rcx, rcy - 92, rcx, rcy + 8);
    beamGrad.addColorStop(0, hexToRgba(meta.accent, 0));
    beamGrad.addColorStop(0.55, hexToRgba(meta.color, 0.28 * fadeAlpha));
    beamGrad.addColorStop(1, hexToRgba(meta.accent, 0.55 * fadeAlpha));
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(rcx - 24, rcy + 4);
    ctx.lineTo(rcx - 12, rcy - 92);
    ctx.lineTo(rcx + 12, rcy - 92);
    ctx.lineTo(rcx + 24, rcy + 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  // 3. 3D Floating Extruded Holographic Skill Card above the active tile
  const popProgress = Math.min(1, elapsed / 280);
  const popScale =
    popProgress < 0.7
      ? 0.35 + (popProgress / 0.7) * 0.82
      : 1.17 - ((popProgress - 0.7) / 0.3) * 0.17;
  const floatY = Math.sin(timeSec * 5.2) * 4.5;
  const tiltY = Math.sin(timeSec * 3.4) * 0.16; // gentle 3D yaw oscillation
  const cardX = Math.max(96, Math.min(BOARD_SIZE - 96, acx));
  const cardY = Math.max(78, Math.min(BOARD_SIZE - 70, acy - 68 + floatY));

  ctx.save();
  ctx.translate(cardX, cardY);
  ctx.scale(popScale * Math.cos(tiltY), popScale);
  ctx.rotate(Math.sin(timeSec * 2.8) * 0.04);

  const cw = 114;
  const ch = 74;
  const hw = cw / 2;
  const hh = ch / 2;

  // 3D Extruded Backplate Edge (gives real physical 3D card thickness)
  ctx.fillStyle = '#090F20';
  ctx.shadowColor = meta.color;
  ctx.shadowBlur = 24;
  roundRect(ctx, -hw + 4, -hh + 5, cw, ch, 13);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Glossy Metallic Card Face
  const cardGrad = ctx.createLinearGradient(-hw, -hh, hw, hh);
  cardGrad.addColorStop(0, meta.accent);
  cardGrad.addColorStop(0.45, meta.color);
  cardGrad.addColorStop(1, meta.dark);
  ctx.fillStyle = cardGrad;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.2;
  roundRect(ctx, -hw, -hh, cw, ch, 13);
  ctx.fill();
  ctx.stroke();

  // Animated Diagonal Holographic Light Sweep
  const sheenPhase = ((elapsed % 1300) / 1300) * (cw + 70) - hw - 35;
  ctx.save();
  roundRect(ctx, -hw, -hh, cw, ch, 13);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.moveTo(sheenPhase, -hh);
  ctx.lineTo(sheenPhase + 22, -hh);
  ctx.lineTo(sheenPhase - 6, hh);
  ctx.lineTo(sheenPhase - 28, hh);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 3D Vector Emblem centered on card
  draw3DSkillEmblem(ctx, 0, -6, effect.skill, 0.92, timeSec);

  // Crisp Indonesian Title Pill at Card Bottom
  ctx.fillStyle = 'rgba(11, 18, 36, 0.92)';
  ctx.strokeStyle = meta.accent;
  ctx.lineWidth = 1.4;
  roundRect(ctx, -hw + 6, hh - 21, cw - 12, 18, 9);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 9.5px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(meta.title, 0, hh - 12);

  ctx.restore();
  ctx.restore();
}

function drawSkillStructure3D(ctx: CanvasRenderingContext2D, rect: TileRect, type: 'black_hole' | 'wall', timeSec: number): void {
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  ctx.save();
  if (type === 'black_hole') {
    const wobble = 0.82 + Math.sin(timeSec * 5.5) * 0.08;
    ctx.shadowColor = '#C084FC'; ctx.shadowBlur = 24;
    const disk = ctx.createRadialGradient(cx - 3, cy - 5, 2, cx, cy, 22);
    disk.addColorStop(0, '#08051B'); disk.addColorStop(0.42, '#2E1065'); disk.addColorStop(0.74, '#9333EA'); disk.addColorStop(1, '#22D3EE');
    ctx.fillStyle = disk; ctx.beginPath(); ctx.ellipse(cx, cy + 3, 19 * wobble, 10 * wobble, -0.1, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    for (let layer = 0; layer < 3; layer++) {
      ctx.strokeStyle = layer === 0 ? '#E9D5FF' : layer === 1 ? '#A855F7' : '#67E8F9';
      ctx.globalAlpha = 0.9 - layer * 0.2; ctx.lineWidth = 2.4 - layer * 0.35;
      ctx.beginPath(); ctx.ellipse(cx, cy + 2, 22 + layer * 2, 12 + layer, timeSec * (layer % 2 ? -0.18 : 0.18), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.fillStyle = '#FFFFFF'; ctx.shadowColor = '#FFFFFF'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(cx - 7, cy - 3, 2.1, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.shadowColor = '#FB923C'; ctx.shadowBlur = 20;
    ctx.fillStyle = 'rgba(15,23,42,.45)'; ctx.beginPath(); ctx.ellipse(cx, cy + 10, 24, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    const front = ctx.createLinearGradient(cx - 15, cy - 12, cx + 8, cy + 10); front.addColorStop(0, '#FED7AA'); front.addColorStop(.22, '#FB923C'); front.addColorStop(1, '#9A3412');
    const side = ctx.createLinearGradient(cx + 8, cy - 13, cx + 19, cy + 9); side.addColorStop(0, '#C2410C'); side.addColorStop(1, '#431407');
    const top = ctx.createLinearGradient(cx - 15, cy - 19, cx + 18, cy - 7); top.addColorStop(0, '#FFEDD5'); top.addColorStop(1, '#F97316');
    ctx.beginPath(); ctx.moveTo(cx - 17, cy - 10); ctx.lineTo(cx + 6, cy - 17); ctx.lineTo(cx + 6, cy + 4); ctx.lineTo(cx - 17, cy + 11); ctx.closePath(); ctx.fillStyle = front; ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx + 6, cy - 17); ctx.lineTo(cx + 18, cy - 11); ctx.lineTo(cx + 18, cy + 4); ctx.lineTo(cx + 6, cy + 4); ctx.closePath(); ctx.fillStyle = side; ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - 17, cy - 10); ctx.lineTo(cx - 5, cy - 20); ctx.lineTo(cx + 18, cy - 11); ctx.lineTo(cx + 6, cy - 17); ctx.closePath(); ctx.fillStyle = top; ctx.fill();
    ctx.strokeStyle = '#FFF7ED'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cx - 12, cy - 7); ctx.lineTo(cx - 12, cy + 6); ctx.moveTo(cx - 4, cy - 10); ctx.lineTo(cx - 4, cy + 3); ctx.stroke();
  }
  ctx.restore();
}

function draw3DSkillEmblem(ctx: CanvasRenderingContext2D, x: number, y: number, skill: string, scale: number, timeSec: number): void {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  const pulse = 1 + Math.sin(timeSec * 8) * 0.08;
  ctx.scale(pulse, pulse);
  if (skill === 'black_hole') {
    const g = ctx.createRadialGradient(-4, -5, 1, 0, 0, 19); g.addColorStop(0, '#030014'); g.addColorStop(.5, '#4C1D95'); g.addColorStop(.8, '#C084FC'); g.addColorStop(1, '#67E8F9');
    ctx.shadowColor = '#A855F7'; ctx.shadowBlur = 24; ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 3, 19, 11, -.2, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    for (let n=0;n<3;n++){ ctx.strokeStyle=['#E9D5FF','#C084FC','#67E8F9'][n]; ctx.lineWidth=2.5-n*.4; ctx.beginPath(); ctx.ellipse(0,2,21+n*3,12+n*2,timeSec*(n%2?-.35:.35),0,Math.PI*2); ctx.stroke(); }
  } else if (skill === 'wall') {
    ctx.shadowColor='#FB923C';ctx.shadowBlur=24;
    const a=ctx.createLinearGradient(-16,-13,12,13);a.addColorStop(0,'#FFEDD5');a.addColorStop(.3,'#FB923C');a.addColorStop(1,'#7C2D12');
    ctx.fillStyle=a;ctx.beginPath();ctx.moveTo(-16,-7);ctx.lineTo(4,-15);ctx.lineTo(4,8);ctx.lineTo(-16,15);ctx.closePath();ctx.fill();
    ctx.fillStyle='#9A3412';ctx.beginPath();ctx.moveTo(4,-15);ctx.lineTo(17,-8);ctx.lineTo(17,7);ctx.lineTo(4,8);ctx.closePath();ctx.fill();
    ctx.fillStyle='#FDBA74';ctx.beginPath();ctx.moveTo(-16,-7);ctx.lineTo(-4,-18);ctx.lineTo(17,-8);ctx.lineTo(4,-15);ctx.closePath();ctx.fill();
  } else if (skill === 'free_toll') {
    ctx.shadowColor='#34D399';ctx.shadowBlur=24;const g=ctx.createLinearGradient(-14,-18,13,17);g.addColorStop(0,'#D1FAE5');g.addColorStop(.35,'#10B981');g.addColorStop(1,'#064E3B');ctx.fillStyle=g;
    ctx.beginPath();ctx.moveTo(0,-19);ctx.lineTo(16,-12);ctx.lineTo(13,7);ctx.lineTo(0,19);ctx.lineTo(-13,7);ctx.lineTo(-16,-12);ctx.closePath();ctx.fill();ctx.strokeStyle='#ECFDF5';ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle='#ECFDF5';ctx.font='900 18px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('✓',0,0);
  } else if (skill === 'instant_hotel') {
    ctx.shadowColor='#FBBF24';ctx.shadowBlur=24;ctx.fillStyle='#92400E';ctx.beginPath();ctx.ellipse(0,14,19,6,0,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
    const g=ctx.createLinearGradient(-12,-17,13,13);g.addColorStop(0,'#FEF3C7');g.addColorStop(.35,'#FBBF24');g.addColorStop(1,'#92400E');ctx.fillStyle=g;ctx.fillRect(-12,-6,24,20);ctx.beginPath();ctx.moveTo(-15,-6);ctx.lineTo(0,-17);ctx.lineTo(15,-6);ctx.closePath();ctx.fill();
    ctx.fillStyle='#FFF7AE';for(const wx of [-7,2])for(const wy of [0,7])ctx.fillRect(wx,wy,4,4);
  } else if (skill === 'magnet') {
    ctx.lineCap='round';ctx.lineJoin='round';ctx.shadowColor='#38BDF8';ctx.shadowBlur=22;const g=ctx.createLinearGradient(-15,-15,15,16);g.addColorStop(0,'#F8FAFC');g.addColorStop(.25,'#38BDF8');g.addColorStop(.6,'#2563EB');g.addColorStop(1,'#1E3A8A');ctx.strokeStyle=g;ctx.lineWidth=11;ctx.beginPath();ctx.moveTo(-14,-13);ctx.lineTo(-14,3);ctx.quadraticCurveTo(-14,16,0,16);ctx.quadraticCurveTo(14,16,14,3);ctx.lineTo(14,-13);ctx.stroke();ctx.shadowBlur=0;ctx.strokeStyle='#E0F2FE';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-20,-11);ctx.lineTo(-15,-11);ctx.moveTo(15,-11);ctx.lineTo(20,-11);ctx.stroke();
  } else {
    ctx.shadowColor='#F472B6';ctx.shadowBlur=24;ctx.strokeStyle='#FBCFE8';ctx.lineWidth=4;ctx.beginPath();ctx.ellipse(0,0,17,10,-.35,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#EC4899';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,0,11,17,.4,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#FFF';ctx.beginPath();ctx.arc(0,0,4,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}

function drawDeckBox(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  kind: 'chance' | 'community',
  label: string,
  color: string,
  dark: string,
  accent: string,
  angle: number
) {
  const w = 148;
  const h = 98;
  const hw = w / 2;
  const hh = h / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  // Soft deep shadow underneath entire card stack
  ctx.fillStyle = 'rgba(6, 24, 18, 0.48)';
  roundRect(ctx, -hw + 9, -hh + 11, w, h, 14);
  ctx.fill();

  // 3 Stacked physical card layers underneath for rich 3D thickness
  [3, 2, 1].forEach((layer) => {
    const off = layer * 2.6;
    ctx.fillStyle = layer % 2 === 0 ? '#FDE68A' : '#FFFDF6';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.4;
    roundRect(ctx, -hw + off, -hh + off, w, h, 13);
    ctx.fill();
    ctx.stroke();
  });

  // Top Card Body Gradient
  const g = ctx.createLinearGradient(-hw, -hh, hw, hh);
  g.addColorStop(0, color);
  g.addColorStop(0.55, kind === 'chance' ? '#EA580C' : '#0284C7');
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.strokeStyle = '#FFFDF6';
  ctx.lineWidth = 2.8;
  roundRect(ctx, -hw, -hh, w, h, 13);
  ctx.fill();
  ctx.stroke();

  // Glossy diagonal specular sheen on top-left
  ctx.save();
  roundRect(ctx, -hw + 2, -hh + 2, w - 4, h - 4, 11);
  ctx.clip();
  const sheen = ctx.createLinearGradient(-hw, -hh, 20, 20);
  sheen.addColorStop(0, 'rgba(255,255,255,0.34)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.moveTo(-hw, -hh);
  ctx.lineTo(hw * 0.45, -hh);
  ctx.lineTo(-hw * 0.25, hh);
  ctx.lineTo(-hw, hh);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Ornate Gold/Light Inner Card Frame
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.6;
  roundRect(ctx, -hw + 7, -hh + 7, w - 14, h - 14, 9);
  ctx.stroke();

  // Corner mini pips
  ctx.fillStyle = accent;
  ctx.font = '900 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cornerMark = kind === 'chance' ? '?' : '★';
  ctx.fillText(cornerMark, -hw + 16, -hh + 17);
  ctx.fillText(cornerMark, hw - 16, hh - 17);

  // Center Glowing Medallion Seal
  ctx.fillStyle = 'rgba(16, 26, 53, 0.34)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -10, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.font = '25px system-ui, sans-serif';
  ctx.fillText(kind === 'chance' ? '❓' : '🎁', 0, -9);

  // Ribbon Label Strip at bottom of card
  ctx.fillStyle = 'rgba(16, 26, 53, 0.72)';
  roundRect(ctx, -56, 17, 112, 21, 7);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#FFFDF6';
  ctx.font = '900 11.5px system-ui, -apple-system, sans-serif';
  ctx.fillText(label, 0, 28);
  ctx.restore();
}

function drawCornerTile(ctx: CanvasRenderingContext2D, index: number, r: TileRect) {
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (index === 0) {
    const g = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
    g.addColorStop(0, '#bbf7d0');
    g.addColorStop(1, '#4ade80');
    ctx.fillStyle = g;
    ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    ctx.fillStyle = '#052e16';
    ctx.font = '900 24px system-ui, -apple-system, sans-serif';
    ctx.fillText('START', cx, cy - 23);
    ctx.fillStyle = '#064e3b';
    ctx.font = '900 12px system-ui, -apple-system, sans-serif';
    ctx.fillText('GAJI Rp 200rb', cx, cy + 4);
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillStyle = '#dc2626';
    ctx.fillText('⬅', cx, cy + 35);
  } else if (index === 10) {
    const g = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
    g.addColorStop(0, '#fef3c7');
    g.addColorStop(1, '#fcd34d');
    ctx.fillStyle = g;
    ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);

    const jg = ctx.createLinearGradient(r.x + 36, r.y + 8, r.x + r.w - 8, r.y + r.h - 36);
    jg.addColorStop(0, '#f97316');
    jg.addColorStop(1, '#c2410c');
    ctx.fillStyle = jg;
    roundRect(ctx, r.x + 36, r.y + 8, r.w - 44, r.h - 44, 8);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    for (let bx = r.x + 49; bx < r.x + r.w - 14; bx += 14) {
      ctx.beginPath();
      ctx.moveTo(bx, r.y + 10);
      ctx.lineTo(bx, r.y + r.h - 38);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 13px system-ui, -apple-system, sans-serif';
    ctx.fillText('PENJARA', r.x + 82, r.y + 54);
    ctx.fillStyle = '#451a03';
    ctx.font = '900 11.5px system-ui, -apple-system, sans-serif';
    ctx.fillText('CUMA LEWAT', cx, r.y + r.h - 14);
  } else if (index === 20) {
    const g = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
    g.addColorStop(0, '#e0f2fe');
    g.addColorStop(1, '#7dd3fc');
    ctx.fillStyle = g;
    ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    ctx.font = '34px system-ui, sans-serif';
    ctx.fillText('🅿️', cx, cy - 19);
    ctx.fillStyle = '#0c4a6e';
    ctx.font = '900 15px system-ui, -apple-system, sans-serif';
    ctx.fillText('PARKIR', cx, cy + 16);
    ctx.fillText('BEBAS', cx, cy + 35);
  } else if (index === 30) {
    const g = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
    g.addColorStop(0, '#fee2e2');
    g.addColorStop(1, '#fca5a5');
    ctx.fillStyle = g;
    ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    ctx.font = '34px system-ui, sans-serif';
    ctx.fillText('🚓', cx, cy - 19);
    ctx.fillStyle = '#7f1d1d';
    ctx.font = '900 14.5px system-ui, -apple-system, sans-serif';
    ctx.fillText('MASUK', cx, cy + 16);
    ctx.fillText('PENJARA', cx, cy + 35);
  }
}

function drawSideTile(
  ctx: CanvasRenderingContext2D,
  tile: (typeof MONOPOLY_BOARD_TILES)[number],
  r: TileRect,
  prop: MonopolyGameState['properties'][number] | undefined,
  owner: MonopolyGameState['players'][string] | null | undefined,
  ownerPalette: { main: string; dark: string; light: string; glow: string } | null,
  timeSec: number
) {
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  const bandThickness = 29;

  // Color group band on inner edge
  if (tile.group) {
    const groupColor = MONOPOLY_GROUP_META[tile.group].hex;
    ctx.fillStyle = groupColor;
    if (r.side === 'bottom') {
      ctx.fillRect(r.x + 1, r.y + 1, r.w - 2, bandThickness);
      ctx.fillStyle = 'rgba(255,255,255,0.24)';
      ctx.fillRect(r.x + 1, r.y + 1, r.w - 2, 6);
    } else if (r.side === 'top') {
      ctx.fillRect(r.x + 1, r.y + r.h - bandThickness - 1, r.w - 2, bandThickness);
      ctx.fillStyle = 'rgba(255,255,255,0.24)';
      ctx.fillRect(r.x + 1, r.y + r.h - bandThickness - 1, r.w - 2, 6);
    } else if (r.side === 'left') {
      ctx.fillRect(r.x + r.w - bandThickness - 1, r.y + 1, bandThickness, r.h - 2);
      ctx.fillStyle = 'rgba(255,255,255,0.24)';
      ctx.fillRect(r.x + r.w - bandThickness - 1, r.y + 1, 6, r.h - 2);
    } else if (r.side === 'right') {
      ctx.fillRect(r.x + 1, r.y + 1, bandThickness, r.h - 2);
      ctx.fillStyle = 'rgba(255,255,255,0.24)';
      ctx.fillRect(r.x + 1, r.y + 1, 6, r.h - 2);
    }
  }

  // 3D Houses (1..4) drawn along inner edge — ONLY for city property tiles
  if (tile.type === 'property' && prop && prop.houses > 0 && prop.houses < 5) {
    draw3DOwnerHouses(ctx, r, prop.houses, bandThickness, ownerPalette || PAWN_COLORS.green);
  }

  // Mortgaged tint
  if (prop?.isMortgaged) {
    ctx.save();
    ctx.fillStyle = 'rgba(225, 29, 72, 0.16)';
    ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    ctx.restore();
  }

  // Owner Strip on outer edge
  if (owner && ownerPalette) {
    ctx.fillStyle = ownerPalette.main;
    if (r.side === 'bottom') {
      ctx.fillRect(r.x + 2, r.y + r.h - 13, r.w - 4, 11);
    } else if (r.side === 'top') {
      ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, 11);
    } else if (r.side === 'left') {
      ctx.fillRect(r.x + 2, r.y + 2, 11, r.h - 4);
    } else if (r.side === 'right') {
      ctx.fillRect(r.x + r.w - 13, r.y + 2, 11, r.h - 4);
    }
  }

  const isHotel = Boolean(tile.type === 'property' && prop && prop.houses === 5);

  // Draw Crisp HD Text & Icons inside tile body
  ctx.save();
  ctx.translate(cx, cy);
  if (r.side === 'left') ctx.rotate(Math.PI / 2);
  else if (r.side === 'right') ctx.rotate(-Math.PI / 2);

  const usableW = r.side === 'left' || r.side === 'right' ? r.h : r.w;
  const usableH = r.side === 'left' || r.side === 'right' ? r.w : r.h;
  const topShift = r.side === 'top' ? -9 : tile.group ? 10 : 0;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (tile.type === 'chance') {
    ctx.fillStyle = 'rgba(249, 115, 22, 0.16)';
    ctx.beginPath();
    ctx.arc(0, -15, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText('❓', 0, -14);
    ctx.fillStyle = '#9a3412';
    ctx.font = '900 10.5px system-ui, -apple-system, sans-serif';
    ctx.fillText('KESEMPATAN', 0, 18, usableW - 6);
  } else if (tile.type === 'community') {
    ctx.fillStyle = 'rgba(14, 165, 233, 0.16)';
    ctx.beginPath();
    ctx.arc(0, -15, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText('📦', 0, -14);
    ctx.fillStyle = '#075985';
    ctx.font = '900 10.5px system-ui, -apple-system, sans-serif';
    ctx.fillText('DANA UMUM', 0, 18, usableW - 6);
  } else if (tile.type === 'tax') {
    ctx.fillStyle = 'rgba(225, 29, 72, 0.14)';
    ctx.beginPath();
    ctx.arc(0, -20, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(tile.cityBadge || '💸', 0, -20);
    ctx.fillStyle = '#991b1b';
    ctx.font = '900 10.5px system-ui, -apple-system, sans-serif';
    ctx.fillText(tile.shortName.toUpperCase(), 0, 4, usableW - 6);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 11px system-ui, -apple-system, sans-serif';
    ctx.fillText(`-${formatRupiah(tile.taxAmount || 0, true)}`, 0, 25, usableW - 6);
  } else if (isHotel) {
    // 3D Hotel label + badge (the sculptural 3D Hotel building itself renders upright right below)
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 10.2px system-ui, -apple-system, sans-serif';
    ctx.fillText(tile.shortName.toUpperCase(), 0, tile.group ? topShift + 12 : 12, usableW - 6);
    drawTilePricePill(
      ctx,
      0,
      tile.group ? topShift + 30 : usableH / 2 - 24,
      prop?.isMortgaged ? 'GADAI' : '🏨 HOTEL',
      Boolean(prop?.isMortgaged),
      ownerPalette
    );
  } else if (tile.type === 'railroad') {
    ctx.fillStyle = 'rgba(30, 41, 59, 0.09)';
    ctx.beginPath();
    ctx.arc(0, -22, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('🚂', 0, -22);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 10.5px system-ui, -apple-system, sans-serif';
    ctx.fillText(tile.shortName.toUpperCase(), 0, 3, usableW - 6);
    drawTilePricePill(
      ctx,
      0,
      usableH / 2 - 25,
      prop?.isMortgaged ? 'GADAI' : formatRupiah(tile.price || 0, true),
      Boolean(prop?.isMortgaged),
      ownerPalette
    );
  } else if (tile.type === 'utility') {
    ctx.fillStyle = 'rgba(234, 179, 8, 0.16)';
    ctx.beginPath();
    ctx.arc(0, -22, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(tile.cityBadge || '⚡', 0, -22);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 11px system-ui, -apple-system, sans-serif';
    ctx.fillText(tile.shortName.toUpperCase(), 0, 3, usableW - 6);
    drawTilePricePill(
      ctx,
      0,
      usableH / 2 - 25,
      prop?.isMortgaged ? 'GADAI' : formatRupiah(tile.price || 0, true),
      Boolean(prop?.isMortgaged),
      ownerPalette
    );
  } else {
    ctx.fillStyle = ownerPalette ? hexToRgba(ownerPalette.main, 0.16) : 'rgba(15, 23, 42, 0.06)';
    ctx.beginPath();
    ctx.arc(0, topShift - 16, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(tile.cityBadge || '🏘️', 0, topShift - 16);

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 11px system-ui, -apple-system, sans-serif';
    ctx.fillText(tile.shortName.toUpperCase(), 0, topShift + 6, usableW - 6);

    if (tile.price) {
      drawTilePricePill(
        ctx,
        0,
        topShift + 27,
        prop?.isMortgaged ? 'GADAI' : formatRupiah(tile.price, true),
        Boolean(prop?.isMortgaged),
        ownerPalette
      );
    }
  }
  ctx.restore();

  // Upright 3D Isometric Architectural Grand Hotel Model (level 5 on city property tiles)
  if (isHotel) {
    let hx = cx + 6;
    let hy = r.y + 72;
    let hScale = 0.88;
    if (r.side === 'top') {
      hx = cx + 6;
      hy = r.y + 56;
      hScale = 0.82;
    } else if (r.side === 'left') {
      hx = r.x + 83;
      hy = r.y + 61;
      hScale = 0.84;
    } else if (r.side === 'right') {
      hx = r.x + 53;
      hy = r.y + 61;
      hScale = 0.84;
    }
    draw3DHotelModel(ctx, tile.index, hx, hy, hScale, ownerPalette || PAWN_COLORS.red);
  }

  // Standing Flagpole & Waving Pennant matching the owner's pawn color!
  if (owner && ownerPalette) {
    draw25DOwnerFlag(ctx, tile.index, r, ownerPalette, bandThickness, Boolean(tile.group), timeSec);
  }
}

function drawTilePricePill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  isMortgaged: boolean,
  ownerPalette: { main: string; dark: string; light: string; glow: string } | null
) {
  ctx.save();
  ctx.font = '900 10.2px system-ui, -apple-system, sans-serif';
  const w = Math.max(50, Math.min(74, ctx.measureText(text).width + 10));
  const h = 17;

  if (isMortgaged) {
    ctx.fillStyle = '#fee2e2';
    ctx.strokeStyle = '#dc2626';
  } else if (ownerPalette) {
    ctx.fillStyle = ownerPalette.main;
    ctx.strokeStyle = '#ffffff';
  } else {
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#b45309';
  }

  ctx.lineWidth = 1.4;
  roundRect(ctx, x - w / 2, y - h / 2, w, h, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isMortgaged ? '#991b1b' : ownerPalette ? '#ffffff' : '#451a03';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

function draw25DOwnerFlag(
  ctx: CanvasRenderingContext2D,
  tileIndex: number,
  r: TileRect,
  ownerPalette: { main: string; dark: string; light: string; glow: string },
  bandThickness: number,
  hasGroupBand: boolean,
  timeSec: number
) {
  let fx = r.x + 12;
  let fy = r.y + 38;
  if (r.side === 'bottom') {
    fx = r.x + 12;
    fy = r.y + (hasGroupBand ? bandThickness + 23 : 27);
  } else if (r.side === 'top') {
    fx = r.x + 12;
    fy = r.y + 38;
  } else if (r.side === 'left') {
    fx = r.x + 25;
    fy = r.y + 24;
  } else if (r.side === 'right') {
    fx = r.x + r.w - 30;
    fy = r.y + 24;
  }

  const wave1 = Math.sin(timeSec * 4.5 + tileIndex * 0.7) * 2.1;
  const wave2 = Math.cos(timeSec * 5.2 + tileIndex * 0.9) * 1.6;
  const poleH = 25;

  ctx.save();
  ctx.translate(fx, fy);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(2, 1.5, 6.5, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(0, 0, 4.3, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -poleH);
  ctx.stroke();

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-0.3, 0);
  ctx.lineTo(-0.3, -poleH);
  ctx.stroke();

  const flagTopY = -poleH + 2;
  const flagH = 11.5;
  const flagLen = 19;
  const flagGrad = ctx.createLinearGradient(0, flagTopY, flagLen, flagTopY + flagH);
  flagGrad.addColorStop(0, ownerPalette.light);
  flagGrad.addColorStop(0.45, ownerPalette.main);
  flagGrad.addColorStop(1, ownerPalette.dark);

  ctx.fillStyle = flagGrad;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0.8, flagTopY);
  ctx.bezierCurveTo(
    flagLen * 0.4,
    flagTopY - 2 + wave1,
    flagLen * 0.72,
    flagTopY + 2.5 - wave2,
    flagLen,
    flagTopY + flagH * 0.42 + wave1 * 0.7
  );
  ctx.lineTo(flagLen - 3.5, flagTopY + flagH * 0.56 + wave2 * 0.4);
  ctx.bezierCurveTo(
    flagLen * 0.65,
    flagTopY + flagH + 1.5 - wave1,
    flagLen * 0.32,
    flagTopY + flagH - 1.5 + wave2,
    0.8,
    flagTopY + flagH
  );
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(5.5, flagTopY + flagH * 0.5, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, -poleH - 1, 2.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}
