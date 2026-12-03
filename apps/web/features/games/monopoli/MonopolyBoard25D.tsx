'use client';

import React, { useEffect, useRef } from 'react';
import {
  MonopolyGameState,
  MonopolyMoveEvent,
  MONOPOLY_BOARD_TILES,
  MONOPOLY_GROUP_META,
  formatRupiah,
  normalizeAvatarId,
} from '@gamehouse/shared';
import { soundManager } from '../../../components/audio/SoundManager';
import {
  PAWN_COLORS,
  PawnColorKey,
  DrawnPawnData,
  draw3DCharacterPawn,
  drawActiveStepPill,
  drawYouArrow,
  drawStar,
  roundRect,
} from '../shared/Character3DPawnRenderer';

interface MonopolyBoard25DProps {
  gameState: MonopolyGameState;
  myPlayerId: string;
  is25D: boolean;
  selectedTileIndex: number | null;
  onSelectTile: (tileIndex: number) => void;
  onAnimationBusyChange?: (busy: boolean) => void;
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

const BOARD_SIZE = 1000;
const CORNER_SIZE = 136;
const SIDE_LEN = BOARD_SIZE - CORNER_SIZE * 2; // 728
const TILE_W = SIDE_LEN / 9;
const STEP_DURATION_MS = 230;
const PAWN_START_DELAY_MS = 1650; // ~920ms dice tumble & settle + ~730ms pause so dice finish showing numbers before character walks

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
  is25D,
  selectedTileIndex,
  onSelectTile,
  onAnimationBusyChange,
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
  const pendingGoAdjustedPlayerRef = useRef<string | null>(null);
  const particlesRef = useRef<ParticleFX[]>([]);
  const bannersRef = useRef<FloatingBannerFX[]>([]);
  const wasBusyRef = useRef(false);

  // Sync / reset visual positions on match start
  useEffect(() => {
    if (!gameState.lastMove) {
      lastQueuedSeqRef.current = 0;
      moveQueueRef.current = [];
      activeAnimRef.current = null;
      wasBusyRef.current = false;
      pendingGoAdjustedPlayerRef.current = null;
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

  // Queue incoming moves with a dice-reveal pause so numbers finish settling before walking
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

  // Main 60fps canvas animation loop with 2.5x–3x HD supersampling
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
      bannersRef.current.push({ x, y, text, color, bgColor, life: 0, maxLife: 1.85 });
    };

    const render = (nowMs: number) => {
      const dt = Math.min(0.05, (nowMs - lastFrameMs) / 1000);
      lastFrameMs = nowMs;
      const timeSec = nowMs / 1000;
      const state = gameStateRef.current;

      // Supersampled HD backing buffer (2500x2500 to 3000x3000) so text stays razor-sharp even in 2.5D tilt
      const renderScale = Math.max(2.5, Math.min(3, (window.devicePixelRatio || 1) * 1.75));
      const targetSize = Math.round(BOARD_SIZE * renderScale);
      if (canvas.width !== targetSize || canvas.height !== targetSize) {
        canvas.width = targetSize;
        canvas.height = targetSize;
      }

      ctx.save();
      ctx.scale(renderScale, renderScale);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.clearRect(0, 0, BOARD_SIZE, BOARD_SIZE);

      // 1. DRAW 2.5D BOARD SURFACE, SUNKEN FELT PIT & 40 HD CITY TILES
      drawMonopolyBoardSurface(ctx, state, selectedTileRef.current, timeSec);

      // 2. ADVANCE WALKING ANIMATION QUEUE (after dice-reveal pause completes)
      while (!activeAnimRef.current && moveQueueRef.current.length > 0 && nowMs >= moveQueueRef.current[0].readyAt) {
        const nextItem = moveQueueRef.current.shift()!;
        const nextMove = nextItem.move;
        if (nextMove.sentToJail) {
          visualPositionsRef.current[nextMove.playerId] = 10;
          const jailPt = getMonopolyTileCenter(10);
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
          const facing: 1 | -1 = Math.abs(pB.x - pA.x) > 1 ? (pB.x >= pA.x ? 1 : -1) : nextTile <= 20 ? -1 : 1;

          overridePawnPos[move.playerId] = {
            x: pA.x + (pB.x - pA.x) * localT,
            y: pA.y + (pB.y - pA.y) * localT,
            z: Math.sin(localT * Math.PI) * 5,
            facing,
            walkCycle: (elapsed / anim.stepDuration) * 1.45,
            isWalking: true,
            stepBadge: `${stepIdx + 1}/${move.walkPath.length}`,
          };
          visualPositionsRef.current[move.playerId] = nextTile;
        } else {
          visualPositionsRef.current[move.playerId] = move.toTile;
          const landPt = getMonopolyTileCenter(move.toTile);
          spawnBurst(landPt.x, landPt.y, ['#ffffff', '#fde68a'], 8, 'circle', 0.65);
          activeAnimRef.current = null;
        }
      }

      const isBusyNow = Boolean(activeAnimRef.current) || moveQueueRef.current.length > 0;
      if (isBusyNow !== wasBusyRef.current) {
        wasBusyRef.current = isBusyNow;
        onAnimationBusyChangeRef.current?.(isBusyNow);
      }

      // Spawn floating canvas Rupiah bursts above pawns once board animations settle
      if (!isBusyNow && lastQueuedSeqRef.current === (state.lastMove?.seq || 0)) {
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
              const pos = visualPositionsRef.current[p.playerId] ?? p.position;
              const pt = getMonopolyTileCenter(pos);
              if (delta > 0) {
                spawnBurst(pt.x, pt.y - 16, ['#34d399', '#fde047', '#ffffff'], 16, 'star', 1.15);
                spawnBanner(pt.x, pt.y - 44, `💰 +${formatRupiah(delta, true)}`, '#ecfdf5', '#059669');
              } else {
                spawnBurst(pt.x, pt.y - 16, ['#fb7185', '#f59e0b'], 10, 'circle', 0.8);
                spawnBanner(pt.x, pt.y - 44, `💸 -${formatRupiah(Math.abs(delta), true)}`, '#fff1f2', '#e11d48');
              }
            }
          }
        });
      }

      // 3. DRAW 3D SCULPTED CHARACTER PAWNS (SAME AS SNAKE-LADDER!)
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

      // 4. PARTICLES & FLOATING BANNERS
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
        const rise = progress * 26;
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

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [myPlayerId]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = BOARD_SIZE / rect.width;
    const scaleY = BOARD_SIZE / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    const idx = getTileIndexFromPoint(x, y);
    if (idx !== null) {
      onSelectTile(idx);
    }
  };

  return (
    <div
      className={`relative w-full max-w-[660px] mx-auto select-none transition-all duration-500 ${
        is25D ? 'pt-1 pb-6' : 'py-1'
      }`}
      style={{ perspective: '920px' }}
    >
      {/* Dramatic 2.5D Extruded Mahogany & Gold Tabletop Board */}
      <div
        className="relative w-full aspect-square rounded-2xl sm:rounded-3xl p-2 sm:p-3 transition-transform duration-500 ease-out"
        style={{
          transform: is25D ? 'rotateX(27deg) scale(0.95)' : 'rotateX(0deg) scale(1)',
          transformStyle: 'preserve-3d',
          background: 'linear-gradient(145deg, #92400e 0%, #451a03 52%, #240c02 100%)',
          boxShadow: is25D
            ? '0 26px 0 #3b1706, 0 34px 0 #1c0802, 0 52px 72px rgba(0, 0, 0, 0.85), inset 0 3px 5px rgba(253, 224, 71, 0.45)'
            : '0 10px 0 #2e1204, 0 18px 34px rgba(0, 0, 0, 0.6), inset 0 2px 3px rgba(253, 224, 71, 0.35)',
        }}
      >
        {/* Decorative Gold Corner Studs */}
        <span className="absolute top-1.5 left-1.5 w-2.5 h-2.5 rounded-full bg-amber-300 shadow-[0_1px_2px_rgba(0,0,0,0.6)] z-20" />
        <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-amber-300 shadow-[0_1px_2px_rgba(0,0,0,0.6)] z-20" />
        <span className="absolute bottom-1.5 left-1.5 w-2.5 h-2.5 rounded-full bg-amber-300 shadow-[0_1px_2px_rgba(0,0,0,0.6)] z-20" />
        <span className="absolute bottom-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-amber-300 shadow-[0_1px_2px_rgba(0,0,0,0.6)] z-20" />

        {/* Inner Board Playfield */}
        <div className="relative w-full h-full rounded-xl sm:rounded-2xl overflow-hidden border-2 border-amber-400/70 shadow-inner bg-emerald-950">
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            className="w-full h-full block cursor-pointer"
          />
        </div>
      </div>
    </div>
  );
};

function drawMonopolyBoardSurface(
  ctx: CanvasRenderingContext2D,
  state: MonopolyGameState,
  selectedTileIndex: number | null,
  timeSec: number
) {
  // 1. Center Luxury Sunken Emerald Felt Table
  const centerGrad = ctx.createRadialGradient(500, 480, 40, 500, 500, 560);
  centerGrad.addColorStop(0, '#166534');
  centerGrad.addColorStop(0.55, '#065f46');
  centerGrad.addColorStop(1, '#022c22');
  ctx.fillStyle = centerGrad;
  ctx.fillRect(CORNER_SIZE, CORNER_SIZE, SIDE_LEN, SIDE_LEN);

  // 2.5D Inner Sunken Pit Cast Shadows (gives raised perimeter tiles real 3D height!)
  const topShadow = ctx.createLinearGradient(0, CORNER_SIZE, 0, CORNER_SIZE + 26);
  topShadow.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
  topShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(CORNER_SIZE, CORNER_SIZE, SIDE_LEN, 26);

  const leftShadow = ctx.createLinearGradient(CORNER_SIZE, 0, CORNER_SIZE + 20, 0);
  leftShadow.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
  leftShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = leftShadow;
  ctx.fillRect(CORNER_SIZE, CORNER_SIZE, 20, SIDE_LEN);

  const rightShadow = ctx.createLinearGradient(BOARD_SIZE - CORNER_SIZE, 0, BOARD_SIZE - CORNER_SIZE - 20, 0);
  rightShadow.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
  rightShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = rightShadow;
  ctx.fillRect(BOARD_SIZE - CORNER_SIZE - 20, CORNER_SIZE, 20, SIDE_LEN);

  // Subtle decorative diamond pattern in felt center
  ctx.save();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.1)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(500, CORNER_SIZE + 34);
  ctx.lineTo(BOARD_SIZE - CORNER_SIZE - 34, 500);
  ctx.lineTo(500, BOARD_SIZE - CORNER_SIZE - 34);
  ctx.lineTo(CORNER_SIZE + 34, 500);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // Inner golden framing lip
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(CORNER_SIZE + 7, CORNER_SIZE + 7, SIDE_LEN - 14, SIDE_LEN - 14);

  // Center Embossed 3D Monopoly Plaque
  ctx.save();
  ctx.translate(500, 492);
  ctx.rotate(-Math.PI / 11);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
  roundRect(ctx, -190, -38, 390, 96, 16);
  ctx.fill();

  const plaqueGrad = ctx.createLinearGradient(-194, -48, 194, 48);
  plaqueGrad.addColorStop(0, '#ef4444');
  plaqueGrad.addColorStop(0.5, '#dc2626');
  plaqueGrad.addColorStop(1, '#991b1b');
  ctx.fillStyle = plaqueGrad;
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3.5;
  roundRect(ctx, -194, -48, 388, 96, 16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, -184, -40, 368, 22, 10);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 37px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MONOPOLI', 0, -9);
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 13.5px system-ui, -apple-system, sans-serif';
  ctx.fillText('NUSANTARA • RUPIAH EDITION', 0, 23);
  ctx.restore();

  // 3D Stacked Card Decks
  drawDeckBox(ctx, 258, 258, '❓', 'KESEMPATAN', '#fb923c', '#c2410c', -0.25);
  drawDeckBox(ctx, 742, 742, '📦', 'DANA UMUM', '#38bdf8', '#0369a1', -0.25);

  // Free Parking Jackpot Vault
  if (state.gameMode === 'monopoli-cepat' || state.freeParkingPot > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.4;
    roundRect(ctx, 536, 168, 294, 62, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.font = '900 12px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🅿️ JACKPOT PARKIR BEBAS', 683, 190);
    ctx.fillStyle = '#34d399';
    ctx.font = '900 19px system-ui, -apple-system, sans-serif';
    ctx.fillText(formatRupiah(state.freeParkingPot), 683, 215);
    ctx.restore();
  }

  // Bank Supply Pill
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
  ctx.lineWidth = 1.8;
  roundRect(ctx, 158, 774, 332, 48, 13);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 13.5px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`🏠 Bank: ${state.availableHouses} Rumah  •  🏨 ${state.availableHotels} Hotel`, 324, 798);
  ctx.restore();

  // Draw all 40 perimeter tiles
  for (let i = 0; i < 40; i++) {
    const tile = MONOPOLY_BOARD_TILES[i];
    const r = getMonopolyTileRect(i);
    const prop = state.properties[i];
    const owner = prop?.ownerId ? state.players[prop.ownerId] : null;
    const ownerPalette = owner ? PAWN_COLORS[owner.color as PawnColorKey] || PAWN_COLORS.red : null;
    const isSelected = selectedTileIndex === i;
    const isPendingBuy = state.pendingTileIndex === i && state.phase === 'buy_decision';
    const isAuctionTarget = state.auction?.tileIndex === i && state.phase === 'auction';

    ctx.save();
    // 3D beveled card surface
    const tileGrad = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
    if (prop?.isMortgaged) {
      tileGrad.addColorStop(0, '#cbd5e1');
      tileGrad.addColorStop(1, '#94a3b8');
    } else {
      tileGrad.addColorStop(0, '#ffffff');
      tileGrad.addColorStop(0.75, '#fffbeb');
      tileGrad.addColorStop(1, '#fef3c7');
    }
    ctx.fillStyle = tileGrad;
    ctx.fillRect(r.x, r.y, r.w, r.h);

    // Owner tint wash so ownership is instantly visible!
    if (ownerPalette && !prop?.isMortgaged) {
      ctx.fillStyle = hexToRgba(ownerPalette.main, 0.14);
      ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    }

    // Raised 2.5D top highlight & bottom bevel edge
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.fillRect(r.x + 1, r.y + 1, r.w - 2, 3);
    ctx.fillStyle = 'rgba(120, 53, 15, 0.14)';
    ctx.fillRect(r.x + 1, r.y + r.h - 4, r.w - 2, 3);

    // Selection / Pending Buy / Auction Glow
    if (isSelected || isPendingBuy || isAuctionTarget) {
      const pulse = 0.55 + 0.45 * Math.sin(timeSec * 6);
      ctx.fillStyle = isAuctionTarget
        ? `rgba(249, 115, 22, ${0.24 * pulse})`
        : `rgba(250, 204, 21, ${0.3 * pulse})`;
      ctx.fillRect(r.x, r.y, r.w, r.h);
    }

    // Tile Border (or colored owner frame!)
    if (ownerPalette) {
      ctx.strokeStyle = isSelected ? '#facc15' : ownerPalette.main;
      ctx.lineWidth = isSelected ? 4 : 3;
      ctx.strokeRect(r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3);
    }
    ctx.strokeStyle = isSelected ? '#f59e0b' : '#334155';
    ctx.lineWidth = isSelected ? 3.5 : 1.5;
    ctx.strokeRect(r.x, r.y, r.w, r.h);

    if (r.side === 'corner') {
      drawCornerTile(ctx, tile.index, r);
    } else {
      drawSideTile(ctx, tile, r, prop, owner, ownerPalette, timeSec);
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

  for (let layer = 4; layer >= 1; layer--) {
    ctx.fillStyle = layer === 4 ? 'rgba(0,0,0,0.48)' : layer % 2 === 0 ? '#cbd5e1' : '#f8fafc';
    roundRect(ctx, -70 + layer * 2.5, -43 + layer * 3.8, 140, 86, 12);
    ctx.fill();
  }

  const g = ctx.createLinearGradient(-70, -43, 70, 43);
  g.addColorStop(0, color);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  roundRect(ctx, -70, -43, 140, 86, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  roundRect(ctx, -62, -36, 124, 18, 6);
  ctx.fill();

  ctx.font = '25px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, 0, -10);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 13px system-ui, -apple-system, sans-serif';
  ctx.fillText(label, 0, 20);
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

  // Color group band on inner edge with 3D sheen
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

    // Draw 2.5D Houses (1..4) or Hotel (5) colored by the OWNER'S COLOR!
    if (prop && prop.houses > 0) {
      draw25DOwnerBuildings(ctx, r, prop.houses, bandThickness, ownerPalette || PAWN_COLORS.green);
    }
  }

  // Mortgaged tint
  if (prop?.isMortgaged) {
    ctx.save();
    ctx.fillStyle = 'rgba(225, 29, 72, 0.16)';
    ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    ctx.restore();
  }

  // Prominent Owner Banner Strip + Owner Initial Crest on outer edge!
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

  // Draw Crisp HD Text & Icons oriented inside the tile body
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
    // Street Property with Crisp Landmark, Bold City Name & Owner-Colored / Gold Price Pill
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

  // Standing 2.5D Flagpole & Waving Pennant matching the owner's pawn color!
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

function draw25DOwnerBuildings(
  ctx: CanvasRenderingContext2D,
  r: TileRect,
  houses: number,
  bandThickness: number,
  ownerPalette: { main: string; dark: string; light: string; glow: string }
) {
  ctx.save();
  const isHotel = houses === 5;
  const count = isHotel ? 1 : houses;

  let bx = r.x;
  let by = r.y;
  if (r.side === 'bottom') by = r.y + bandThickness / 2 + 1;
  else if (r.side === 'top') by = r.y + r.h - bandThickness / 2 + 1;
  else if (r.side === 'left') bx = r.x + r.w - bandThickness / 2;
  else if (r.side === 'right') bx = r.x + bandThickness / 2;

  for (let i = 0; i < count; i++) {
    let x = bx;
    let y = by;
    if (r.side === 'bottom' || r.side === 'top') {
      const span = r.w - 10;
      x = r.x + 5 + ((i + 0.5) / count) * span;
    } else {
      const span = r.h - 10;
      y = r.y + 5 + ((i + 0.5) / count) * span;
    }

    // 2.5D Miniature House or Grand Hotel colored in the OWNER'S COLOR!
    ctx.save();
    ctx.translate(x, y);

    const w = isHotel ? 21 : 13;
    const h = isHotel ? 14 : 10;
    const sideDepth = isHotel ? 5 : 3.5;

    // Ground drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    roundRect(ctx, -w / 2 + 2, -h / 2 + 3, w + sideDepth, h + 3, 2);
    ctx.fill();

    // Right 3D shaded wall (owner dark shade)
    ctx.fillStyle = ownerPalette.dark;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(w / 2, -h / 2 + 2);
    ctx.lineTo(w / 2 + sideDepth, -h / 2);
    ctx.lineTo(w / 2 + sideDepth, h / 2);
    ctx.lineTo(w / 2, h / 2 + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Front wall (owner main color!)
    ctx.fillStyle = ownerPalette.main;
    ctx.fillRect(-w / 2, -h / 2 + 2, w, h);
    ctx.strokeRect(-w / 2, -h / 2 + 2, w, h);

    // Pitched 2.5D Roof (owner light / gold accent for Hotel)
    ctx.fillStyle = isHotel ? '#facc15' : ownerPalette.light;
    ctx.beginPath();
    ctx.moveTo(-w / 2 - 2, -h / 2 + 2);
    ctx.lineTo(0, -h / 2 - (isHotel ? 7 : 5));
    ctx.lineTo(w / 2 + 2, -h / 2 + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crisp golden window / door highlight
    ctx.fillStyle = '#fef08a';
    if (isHotel) {
      ctx.fillRect(-6, -1, 4, 4);
      ctx.fillRect(2, -1, 4, 4);
      ctx.fillRect(-2, 4, 4, 5);
    } else {
      ctx.fillRect(-2, 1, 4, 5);
    }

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

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(2, 1.5, 6.5, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Golden pedestal base
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(0, 0, 4.3, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Metallic upright flagpole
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

  // Waving cloth pennant in owner's color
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

  // Crisp owner star/emblem dot on the flag
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(5.5, flagTopY + flagH * 0.5, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Golden top finial ball
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, -poleH - 1, 2.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}
