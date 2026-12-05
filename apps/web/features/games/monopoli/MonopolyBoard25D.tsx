'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  MonopolyGameState,
  MonopolyMoveEvent,
  MONOPOLY_BOARD_TILES,
  MONOPOLY_GROUP_META,
  formatRupiah,
  normalizeAvatarId,
} from '@gamehouse/shared';
import { soundManager } from '../../../components/audio/SoundManager';
import { useGameStore } from '../../../stores/useGameStore';
import { MONOPOLY_THEME, getMonopolyPlayerPalette } from './monopolyTheme';
import {
  PAWN_COLORS,
  PawnColorKey,
  DrawnPawnData,
  draw3DCharacterPawn,
  drawActiveStepPill,
  drawYouArrow,
  drawPawnChatBubble,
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

const BOARD_SIZE = 1000;
const CORNER_SIZE = 136;
const SIDE_LEN = BOARD_SIZE - CORNER_SIZE * 2; // 728
const TILE_W = SIDE_LEN / 9;
const CACHE_SCALE = 2; // crisp 2000x2000 cached board blit
const STEP_DURATION_MS = 230;
const PAWN_START_DELAY_MS = 1800; // ~1100ms 2-dice upward throw & multi-bounce settle + read pause before zooming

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

  // Queue incoming moves with dice-reveal pause before camera zooms & pawn walks
  useEffect(() => {
    const move = gameState.lastMove;
    if (!move || move.seq <= lastQueuedSeqRef.current) return;
    lastQueuedSeqRef.current = move.seq;

    const nowPerf = performance.now();
    moveQueueRef.current.push({
      move,
      readyAt: nowPerf + PAWN_START_DELAY_MS,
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

      // Advance walking animation queue (starts smoothly right after 2-dice upward toss & bounce settle)
      while (!activeAnimRef.current && moveQueueRef.current.length > 0 && nowMs >= moveQueueRef.current[0].readyAt) {
        const nextItem = moveQueueRef.current.shift()!;
        const nextMove = nextItem.move;
        if (nextMove.sentToJail) {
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
          visualPositionsRef.current[move.playerId] = move.toTile;
          const landPt = getMonopolyTileCenter(move.toTile);
          lastFocusPtRef.current = landPt;
          landZoomHoldUntilRef.current = nowMs + 360;
          spawnBurst(landPt.x, landPt.y, ['#ffffff', '#fde68a'], 8, 'circle', 0.65);
          activeAnimRef.current = null;
        }
      }

      // Detect cash transfers, fines, taxes, and jail bails to trigger physical Character Money Throw animations
      if (!activeAnimRef.current && moveQueueRef.current.length === 0 && lastQueuedSeqRef.current === (state.lastMove?.seq || 0)) {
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

      const isBusyNow =
        Boolean(activeAnimRef.current) || moveQueueRef.current.length > 0 || moneyThrowsRef.current.length > 0;
      if (isBusyNow !== wasBusyRef.current) {
        wasBusyRef.current = isBusyNow;
        onAnimationBusyChangeRef.current?.(isBusyNow);
      }

      // Rebuild offscreen static board cache ONLY when board state / sprites change
      const propSig = Object.entries(state.properties)
        .map(([idx, pr]) => `${idx}:${pr.ownerId || ''}:${pr.houses}:${pr.isMortgaged ? 1 : 0}`)
        .join(';');
      const cacheKey = `${propSig}|${state.availableHouses}|${state.availableHotels}|${state.freeParkingPot}|${state.gameMode}`;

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
          drawMonopolyBoardSurface2D(cctx, state);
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

      // 1. ULTRA-FAST BLIT OF CACHED 2D BOARD + LIGHTWEIGHT DYNAMIC TILE PULSE
      ctx.drawImage(boardCacheCanvasRef.current, 0, 0, BOARD_SIZE, BOARD_SIZE);
      drawDynamicTileHighlights(ctx, state, selectedTileRef.current, timeSec, myPlayerId);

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

      // Draw live chat speech bubbles directly above speaking character pawns
      const chatMsgs = useGameStore.getState().chatMessages;
      if (chatMsgs && chatMsgs.length > 0) {
        const wallNow = Date.now();
        const latestByPlayer: Record<string, (typeof chatMsgs)[number]> = {};
        for (let ci = chatMsgs.length - 1; ci >= 0; ci--) {
          const m = chatMsgs[ci];
          if (wallNow - m.timestamp > 4500) break;
          if (!latestByPlayer[m.playerId]) latestByPlayer[m.playerId] = m;
        }
        drawQueue.forEach(({ pawn }) => {
          const msg = latestByPlayer[pawn.playerId];
          if (msg) {
            drawPawnChatBubble(
              ctx,
              pawn.x,
              pawn.y - 46 * pawn.scale - pawn.z,
              msg.message,
              pawn.nickname,
              getBoardPlayerPalette(pawn.color).main,
              timeSec,
              BOARD_SIZE
            );
          }
        });
      }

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

    // Allow clicking directly on the Kesempatan / Dana Umum deck stack ONLY when it is this player's turn on that deck tile!
    const st = gameStateRef.current;
    const mySt = st.players[myPlayerId];
    if (
      st.currentTurnPlayerId === myPlayerId &&
      st.phase === 'draw_card_decision' &&
      st.pendingCardDeck &&
      mySt &&
      MONOPOLY_BOARD_TILES[mySt.position]?.type === st.pendingCardDeck &&
      onClickDeck
    ) {
      const deckPt = st.pendingCardDeck === 'chance' ? { x: 218, y: 214 } : { x: 782, y: 786 };
      if (Math.hypot(boardX - deckPt.x, boardY - deckPt.y) <= 82) {
        onClickDeck(st.pendingCardDeck);
        return;
      }
    }

    const idx = getTileIndexFromPoint(boardX, boardY);
    if (idx !== null) {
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
            className="w-full h-full block cursor-pointer"
          />

          {/* Center Board Felt Stage Overlay (Dice + Center Decision Prompts — fades out smoothly during zoom-in!) */}
          {centerOverlay && (
            <div
              className={`absolute inset-[14.2%] flex flex-col items-center justify-center p-2 pointer-events-none transition-opacity duration-200 z-20 ${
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
  myPlayerId: string
) {
  const pulse = 0.55 + 0.45 * Math.sin(timeSec * 6);
  for (let i = 0; i < 40; i++) {
    const isSelected = selectedTileIndex === i;
    const isPendingBuy =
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

  // Interactive glowing ring on active Card Deck ONLY for the player whose turn it is & who landed on that deck tile
  const myTurnPlayer = state.players[myPlayerId];
  const isMyDrawDeck =
    state.currentTurnPlayerId === myPlayerId &&
    state.phase === 'draw_card_decision' &&
    Boolean(state.pendingCardDeck) &&
    Boolean(myTurnPlayer && MONOPOLY_BOARD_TILES[myTurnPlayer.position]?.type === state.pendingCardDeck);

  if (isMyDrawDeck && state.pendingCardDeck) {
    const isChance = state.pendingCardDeck === 'chance';
    const cx = isChance ? 218 : 782;
    const cy = isChance ? 214 : 786;
    const bounce = Math.sin(timeSec * 6.5) * 6;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.16);
    ctx.strokeStyle = isChance ? '#FB923C' : '#38BDF8';
    ctx.lineWidth = 4 + 2 * pulse;
    roundRect(ctx, -64, -42, 128, 84, 14);
    ctx.stroke();

    ctx.strokeStyle = '#FFFDF6';
    ctx.lineWidth = 2;
    roundRect(ctx, -60, -38, 120, 76, 12);
    ctx.stroke();
    ctx.restore();

    // Floating click indicator pill
    ctx.save();
    ctx.fillStyle = '#17243D';
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 2;
    roundRect(ctx, cx - 56, cy + (isChance ? 46 : -78) + bounce, 112, 24, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE68A';
    ctx.font = '900 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('👇 KLIK KARTU!', cx, cy + (isChance ? 58 : -66) + bounce);
    ctx.restore();
  }
}

function drawMonopolyBoardSurface2D(
  ctx: CanvasRenderingContext2D,
  state: MonopolyGameState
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

  // Compact Corner Deck Boxes & Pot Indicators (leave middle 450x450 open for Dice & Cards!)
  drawDeckBox(ctx, 218, 214, '❓', 'KESEMPATAN', '#FB923C', '#C2410C', -0.16);
  drawDeckBox(ctx, 782, 786, '📦', 'DANA UMUM', '#38BDF8', '#183B72', -0.16);

  if (state.gameMode === 'monopoli-cepat' || state.freeParkingPot > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(23, 36, 61, 0.92)';
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 2.2;
    roundRect(ctx, 566, 154, 280, 52, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE68A';
    ctx.font = '900 10.5px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🅿️ JACKPOT PARKIR BEBAS', 706, 173);
    ctx.fillStyle = '#20B982';
    ctx.font = '900 16.5px system-ui, -apple-system, sans-serif';
    ctx.fillText(formatRupiah(state.freeParkingPot), 706, 195);
    ctx.restore();
  }

  ctx.save();
  ctx.fillStyle = 'rgba(23, 36, 61, 0.9)';
  ctx.strokeStyle = 'rgba(56, 82, 118, 0.95)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, 152, 796, 306, 40, 11);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '900 12.5px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`🏠 Bank: ${state.availableHouses} Rumah  •  🏨 ${state.availableHotels}`, 305, 816);
  ctx.restore();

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
    const prop = state.properties[i];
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

function drawDeckBox(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  emoji: string,
  label: string,
  color: string,
  dark: string,
  angle: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  roundRect(ctx, -56 + 3, -34 + 4, 112, 68, 10);
  ctx.fill();

  const g = ctx.createLinearGradient(-56, -34, 56, 34);
  g.addColorStop(0, color);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.2;
  roundRect(ctx, -56, -34, 112, 68, 10);
  ctx.fill();
  ctx.stroke();

  ctx.font = '20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, 0, -9);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 10.5px system-ui, -apple-system, sans-serif';
  ctx.fillText(label, 0, 16);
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
    drawOwnerHouses(ctx, r, prop.houses, bandThickness, ownerPalette || PAWN_COLORS.green);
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
    draw3DHotelModel(ctx, hx, hy, hScale, ownerPalette || PAWN_COLORS.red);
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

function drawIsoPrism(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  w: number,
  h: number,
  dx: number,
  dy: number,
  colors: {
    frontTop: string;
    frontBot: string;
    sideTop: string;
    sideBot: string;
    roof: string;
    stroke?: string;
    lineWidth?: number;
  }
) {
  const lx = bx - w / 2;
  const rx = bx + w / 2;
  const topY = by - h;
  const stroke = colors.stroke ?? '#0f172a';
  const lw = colors.lineWidth ?? 1;

  // Roof / Top Terrace Face
  ctx.fillStyle = colors.roof;
  ctx.beginPath();
  ctx.moveTo(lx, topY);
  ctx.lineTo(rx, topY);
  ctx.lineTo(rx + dx, topY + dy);
  ctx.lineTo(lx + dx, topY + dy);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.stroke();

  // Front Sunlit Wall
  const frontGrad = ctx.createLinearGradient(0, topY, 0, by);
  frontGrad.addColorStop(0, colors.frontTop);
  frontGrad.addColorStop(1, colors.frontBot);
  ctx.fillStyle = frontGrad;
  ctx.fillRect(lx, topY, w, h);
  ctx.strokeRect(lx, topY, w, h);

  // Right 3D Shaded Flank Wall
  const sideGrad = ctx.createLinearGradient(rx, topY, rx + dx, by + dy);
  sideGrad.addColorStop(0, colors.sideTop);
  sideGrad.addColorStop(1, colors.sideBot);
  ctx.fillStyle = sideGrad;
  ctx.beginPath();
  ctx.moveTo(rx, topY);
  ctx.lineTo(rx + dx, topY + dy);
  ctx.lineTo(rx + dx, by + dy);
  ctx.lineTo(rx, by);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sunlit front corner edge highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(rx - 0.5, topY + 0.5);
  ctx.lineTo(rx - 0.5, by - 0.5);
  ctx.stroke();
}

function draw3DHotelModel(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  scale: number,
  ownerPalette: { main: string; dark: string; light: string; glow: string }
) {
  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(scale, scale);

  // 1. Owner ground glow + ambient isometric cast shadow
  ctx.fillStyle = hexToRgba(ownerPalette.main, 0.28);
  ctx.beginPath();
  ctx.ellipse(2, 2, 23, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.beginPath();
  ctx.moveTo(-18, 2);
  ctx.lineTo(17, 2);
  ctx.lineTo(29, -5.5);
  ctx.lineTo(16, -9);
  ctx.lineTo(-10, -6);
  ctx.closePath();
  ctx.fill();

  // 2. Stepped Marble Terrace Plinth Base
  drawIsoPrism(ctx, 0, 1, 35, 3.8, 10.5, -5.8, {
    frontTop: '#F8FAFC',
    frontBot: '#CBD5E1',
    sideTop: '#94A3B8',
    sideBot: '#64748B',
    roof: '#FFFBEB',
    lineWidth: 0.9,
  });

  // 3. Left Wing (3-story terrace annex)
  drawIsoPrism(ctx, -11.5, -2.8, 9.5, 16, 6, -3.4, {
    frontTop: '#FEF9C3',
    frontBot: '#FDE68A',
    sideTop: '#CBD5E1',
    sideBot: '#94A3B8',
    roof: ownerPalette.light,
    lineWidth: 0.9,
  });

  // 4. Right Wing (3-story terrace annex extruded to right)
  drawIsoPrism(ctx, 11.5, -2.8, 9.5, 16, 6.5, -3.8, {
    frontTop: '#FEF9C3',
    frontBot: '#FDE68A',
    sideTop: '#94A3B8',
    sideBot: '#64748B',
    roof: ownerPalette.main,
    lineWidth: 0.9,
  });

  // Wing warm-lit windows
  for (let row = 0; row < 3; row++) {
    const wy = -16.5 + row * 4.4;
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(-13.8, wy, 2.2, 2.5);
    ctx.fillRect(-10.4, wy, 2.2, 2.5);
    ctx.fillRect(9.2, wy, 2.2, 2.5);
    ctx.fillRect(12.6, wy, 2.2, 2.5);
  }

  // 5. Soaring Central Grand Hotel Tower (6-story architectural core)
  const towerW = 20;
  const towerH = 33.5;
  const dx = 10.5;
  const dy = -6;
  drawIsoPrism(ctx, 0, -2.8, towerW, towerH, dx, dy, {
    frontTop: '#FFFDF5',
    frontBot: '#FEF08A',
    sideTop: '#CBD5E1',
    sideBot: '#64748B',
    roof: '#F59E0B',
    lineWidth: 1.05,
  });

  // Vertical corner architectural pilasters tinted in owner's color
  ctx.fillStyle = ownerPalette.main;
  ctx.fillRect(-towerW / 2, -2.8 - towerH, 2.2, towerH);
  ctx.fillRect(towerW / 2 - 2.2, -2.8 - towerH, 2.2, towerH);

  // Illuminated recessed window grid on Front Facade (3 cols x 5 floors)
  for (let floor = 0; floor < 5; floor++) {
    const wy = -33.2 + floor * 4.7;
    for (let col = 0; col < 3; col++) {
      const wx = -6.2 + col * 4.8;
      ctx.fillStyle = (floor + col) % 2 === 0 ? '#FDE047' : '#BAE6FD';
      ctx.fillRect(wx, wy, 2.8, 2.9);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 0.55;
      ctx.strokeRect(wx, wy, 2.8, 2.9);
    }
  }

  // Perspective skewed illuminated windows on Right 3D Flank Wall (2 cols x 5 floors)
  const slopeY = dy / dx;
  for (let floor = 0; floor < 5; floor++) {
    const baseWy = -33.2 + floor * 4.7;
    for (let col = 0; col < 2; col++) {
      const rxStart = towerW / 2 + 2.1 + col * 4.2;
      const rxEnd = rxStart + 2.4;
      const yStart = baseWy + (rxStart - towerW / 2) * slopeY;
      const yEnd = baseWy + (rxEnd - towerW / 2) * slopeY;
      ctx.fillStyle = (floor + col) % 2 === 0 ? '#FACC15' : '#93C5FD';
      ctx.beginPath();
      ctx.moveTo(rxStart, yStart);
      ctx.lineTo(rxEnd, yEnd);
      ctx.lineTo(rxEnd, yEnd + 2.7);
      ctx.lineTo(rxStart, yStart + 2.7);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 6. Ground Floor VIP Lobby Doors, Red Carpet & Projecting 3D Striped Awning Canopy
  ctx.fillStyle = '#FEF08A';
  ctx.fillRect(-4.5, -9.5, 9, 6.7);
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 0.8;
  ctx.strokeRect(-4.5, -9.5, 9, 6.7);

  // VIP Red Carpet runner
  ctx.fillStyle = '#E11D48';
  ctx.beginPath();
  ctx.moveTo(-2.6, -2.8);
  ctx.lineTo(2.6, -2.8);
  ctx.lineTo(4.1, 1);
  ctx.lineTo(-4.1, 1);
  ctx.closePath();
  ctx.fill();

  // 3D Canopy Awning
  ctx.fillStyle = '#E11D48';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(-6.5, -10.8);
  ctx.lineTo(6.5, -10.8);
  ctx.lineTo(8.2, -8.2);
  ctx.lineTo(-8.2, -8.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Canopy white stripes
  ctx.fillStyle = '#FFFFFF';
  for (let s = -4.5; s <= 4.5; s += 3) {
    ctx.fillRect(s - 0.6, -10.5, 1.3, 2.1);
  }

  // 7. Mid-Tower Penthouse Terrace Cornice Ledge
  drawIsoPrism(ctx, 0, -35.8, towerW + 3, 2.2, dx + 0.8, dy - 0.4, {
    frontTop: '#FDE047',
    frontBot: '#D97706',
    sideTop: '#B45309',
    sideBot: '#78350F',
    roof: '#FEF9C3',
    lineWidth: 0.85,
  });

  // 8. Imperial Penthouse Floor + Pitched 3D Mansard Roof
  const roofBaseY = -38;
  const crownW = 14.5;
  const crownDx = 7.6;
  const crownDy = -4.2;
  drawIsoPrism(ctx, 1.2, roofBaseY, crownW, 5.2, crownDx, crownDy, {
    frontTop: ownerPalette.light,
    frontBot: ownerPalette.main,
    sideTop: ownerPalette.dark,
    sideBot: '#1E293B',
    roof: '#FBBF24',
    lineWidth: 0.9,
  });

  // Steep 3D Pyramid/Mansard Hotel Crown Roof
  const rTopY = roofBaseY - 5.2;
  const apexX = 1.2 + crownDx * 0.48;
  const apexY = rTopY - 10.5;
  const rLeftX = 1.2 - crownW / 2 - 1.4;
  const rRightX = 1.2 + crownW / 2 + 1.4;
  const rBackX = rRightX + crownDx;
  const rBackY = rTopY + crownDy;

  // Front Roof Slope (Royal Crimson/Gold Luxury Hotel Accent)
  const frontRoofGrad = ctx.createLinearGradient(0, apexY, 0, rTopY);
  frontRoofGrad.addColorStop(0, '#FB7185');
  frontRoofGrad.addColorStop(0.5, '#E11D48');
  frontRoofGrad.addColorStop(1, '#9F1239');
  ctx.fillStyle = frontRoofGrad;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(rLeftX, rTopY);
  ctx.lineTo(rRightX, rTopY);
  ctx.lineTo(apexX, apexY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Right 3D Shaded Roof Slope
  ctx.fillStyle = '#881337';
  ctx.beginPath();
  ctx.moveTo(rRightX, rTopY);
  ctx.lineTo(rBackX, rBackY);
  ctx.lineTo(apexX, apexY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden Spire & Rooftop Hotel Star Medallion
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(apexX, apexY);
  ctx.lineTo(apexX, apexY - 6.5);
  ctx.stroke();

  ctx.fillStyle = '#FACC15';
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 0.9;
  drawStar(ctx, apexX, apexY - 7.5, 5, 3.8, 1.8);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawOwnerHouses(
  ctx: CanvasRenderingContext2D,
  r: TileRect,
  houses: number,
  bandThickness: number,
  ownerPalette: { main: string; dark: string; light: string; glow: string }
) {
  ctx.save();
  const count = Math.min(4, Math.max(1, houses));

  let bx = r.x;
  let by = r.y;
  if (r.side === 'bottom') by = r.y + bandThickness / 2 + 5.5;
  else if (r.side === 'top') by = r.y + r.h - bandThickness / 2 + 5.5;
  else if (r.side === 'left') bx = r.x + r.w - bandThickness / 2 - 2;
  else if (r.side === 'right') bx = r.x + bandThickness / 2 - 2;

  for (let i = 0; i < count; i++) {
    let x = bx;
    let y = by;
    if (r.side === 'bottom' || r.side === 'top') {
      const span = r.w - 8;
      x = r.x + 3 + ((i + 0.5) / count) * span;
    } else {
      const span = r.h - 14;
      y = r.y + 12 + ((i + 0.5) / count) * span;
    }

    ctx.save();
    ctx.translate(x, y);

    const w = 10.6;
    const h = 8.4;
    const dx = 4.5;
    const dy = -3.3;

    // 1. Directional Ground Cast Shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 1, 1.5);
    ctx.lineTo(w / 2 + 2.5, 1.5);
    ctx.lineTo(w / 2 + dx + 2.5, dy + 1.5);
    ctx.lineTo(dx, dy);
    ctx.closePath();
    ctx.fill();

    // 2. Stone Foundation Plinth
    ctx.fillStyle = '#475569';
    ctx.fillRect(-w / 2 - 0.6, -1.2, w + 1.2, 2);

    // 3. Front Sunlit Stucco Wall (Ivory Plaster + Subtle Shading)
    const wallGrad = ctx.createLinearGradient(0, -h, 0, 0);
    wallGrad.addColorStop(0, '#FFFDF7');
    wallGrad.addColorStop(1, '#FDE68A');
    ctx.fillStyle = wallGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.95;
    ctx.fillRect(-w / 2, -h, w, h);
    ctx.strokeRect(-w / 2, -h, w, h);

    // 4. Right 3D Extruded Shaded Wall
    const sideWallGrad = ctx.createLinearGradient(w / 2, -h, w / 2 + dx, dy);
    sideWallGrad.addColorStop(0, '#CBD5E1');
    sideWallGrad.addColorStop(1, '#94A3B8');
    ctx.fillStyle = sideWallGrad;
    ctx.beginPath();
    ctx.moveTo(w / 2, -h);
    ctx.lineTo(w / 2 + dx, -h + dy);
    ctx.lineTo(w / 2 + dx, dy);
    ctx.lineTo(w / 2, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 5. Tiny Brick Chimney on Back Roof Slope
    ctx.fillStyle = '#B45309';
    ctx.fillRect(1.5, -h - 6.8, 2.5, 4.2);
    ctx.strokeRect(1.5, -h - 6.8, 2.5, 4.2);
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(1.1, -h - 7.4, 3.3, 1.1);

    // 6. 3D Pitched Gable Roof in Owner Palette (Front Gable + Extruded Side Roof Plane)
    const apexY = -h - 5.8;
    const eaveY = -h + 0.6;

    // Front gable triangle infill
    ctx.fillStyle = '#FEF3C7';
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h);
    ctx.lineTo(0, apexY + 1);
    ctx.lineTo(w / 2, -h);
    ctx.closePath();
    ctx.fill();

    // Shaded Right 3D Roof Slope Plane
    const sideRoofGrad = ctx.createLinearGradient(0, apexY, w / 2 + dx, eaveY + dy);
    sideRoofGrad.addColorStop(0, ownerPalette.main);
    sideRoofGrad.addColorStop(1, ownerPalette.dark);
    ctx.fillStyle = sideRoofGrad;
    ctx.beginPath();
    ctx.moveTo(0, apexY);
    ctx.lineTo(dx, apexY + dy);
    ctx.lineTo(w / 2 + 1.4 + dx, eaveY + dy);
    ctx.lineTo(w / 2 + 1.4, eaveY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sunlit Front Roof Eaves Slope
    const frontRoofGrad = ctx.createLinearGradient(-w / 2, eaveY, 0, apexY);
    frontRoofGrad.addColorStop(0, ownerPalette.light);
    frontRoofGrad.addColorStop(1, ownerPalette.main);
    ctx.fillStyle = frontRoofGrad;
    ctx.beginPath();
    ctx.moveTo(-w / 2 - 1.6, eaveY);
    ctx.lineTo(0, apexY);
    ctx.lineTo(w / 2 + 1.4, eaveY);
    ctx.lineTo(w / 2 - 0.1, eaveY - 1);
    ctx.lineTo(0, apexY + 1.4);
    ctx.lineTo(-w / 2 + 0.1, eaveY - 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sunlit roof ridge highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(0, apexY);
    ctx.lineTo(dx, apexY + dy);
    ctx.stroke();

    // 7. Architectural Timber Door & Warm Illuminated Mullioned Windows
    ctx.fillStyle = '#7C2D12';
    ctx.fillRect(-1.4, -4.6, 2.8, 4.6);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(0.6, -2.5, 0.6, 0.6);

    // Front glowing window
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(-4.1, -6.2, 2.1, 2.3);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 0.45;
    ctx.strokeRect(-4.1, -6.2, 2.1, 2.3);

    // 3D Side wall glowing window
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.moveTo(w / 2 + 1.2, -5.8);
    ctx.lineTo(w / 2 + 3.2, -7.2);
    ctx.lineTo(w / 2 + 3.2, -4.7);
    ctx.lineTo(w / 2 + 1.2, -3.3);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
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
