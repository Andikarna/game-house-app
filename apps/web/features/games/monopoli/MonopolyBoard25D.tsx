'use client';

import React, { useEffect, useRef } from 'react';
import {
  MonopolyGameState,
  MonopolyMoveEvent,
  MONOPOLY_BOARD_TILES,
  MONOPOLY_GROUP_META,
  normalizeAvatarId,
} from '@gamehouse/shared';
import { soundManager } from '../../../components/audio/SoundManager';
import {
  PAWN_COLORS,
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
const CORNER_SIZE = 132;
const SIDE_LEN = BOARD_SIZE - CORNER_SIZE * 2; // 736
const TILE_W = SIDE_LEN / 9; // 81.777...
const STEP_DURATION_MS = 220;
const PAWN_START_DELAY_MS = 550;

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
      Object.values(gameState.players).forEach((p) => {
        visualPositionsRef.current[p.playerId] = p.position;
      });
      onAnimationBusyChangeRef.current?.(false);
      return;
    }
    Object.values(gameState.players).forEach((p) => {
      if (visualPositionsRef.current[p.playerId] === undefined) {
        visualPositionsRef.current[p.playerId] = p.position;
      }
    });
  }, [gameState.players, gameState.lastMove]);

  // Queue incoming moves so character walks tile-by-tile
  useEffect(() => {
    const move = gameState.lastMove;
    if (!move || move.seq <= lastQueuedSeqRef.current) return;
    lastQueuedSeqRef.current = move.seq;

    const nowPerf = performance.now();
    if (move.sentToJail) {
      visualPositionsRef.current[move.playerId] = 10;
      const jailPt = getMonopolyTileCenter(10);
      soundManager.playJailAlarm();
      bannersRef.current.push({
        x: jailPt.x + 30,
        y: jailPt.y - 45,
        text: '🔒 MASUK PENJARA!',
        color: '#fef2f2',
        bgColor: '#dc2626',
        life: 0,
        maxLife: 1.8,
      });
      return;
    }

    if (move.walkPath.length === 0) {
      visualPositionsRef.current[move.playerId] = move.toTile;
      return;
    }

    moveQueueRef.current.push({
      move,
      readyAt: nowPerf + PAWN_START_DELAY_MS,
    });
    if (!wasBusyRef.current) {
      wasBusyRef.current = true;
      onAnimationBusyChangeRef.current?.(true);
    }
  }, [gameState.lastMove]);

  // Main 60fps canvas animation loop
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
      bannersRef.current.push({ x, y, text, color, bgColor, life: 0, maxLife: 1.75 });
    };

    const render = (nowMs: number) => {
      const dt = Math.min(0.05, (nowMs - lastFrameMs) / 1000);
      lastFrameMs = nowMs;
      const timeSec = nowMs / 1000;
      const state = gameStateRef.current;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetSize = BOARD_SIZE * dpr;
      if (canvas.width !== targetSize || canvas.height !== targetSize) {
        canvas.width = targetSize;
        canvas.height = targetSize;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, BOARD_SIZE, BOARD_SIZE);

      // 1. DRAW BOARD BASE & ALL 40 TILES
      drawMonopolyBoardSurface(ctx, state, selectedTileRef.current, timeSec);

      // 2. ADVANCE WALKING ANIMATION QUEUE
      if (!activeAnimRef.current && moveQueueRef.current.length > 0 && nowMs >= moveQueueRef.current[0].readyAt) {
        const nextItem = moveQueueRef.current.shift()!;
        visualPositionsRef.current[nextItem.move.playerId] = nextItem.move.fromTile;
        activeAnimRef.current = {
          move: nextItem.move,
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
              soundManager.playCashGain();
              spawnBurst(pt.x, pt.y, ['#34d399', '#facc15', '#ffffff'], 18, 'star', 1.3);
              spawnBanner(pt.x - 40, pt.y - 52, '🏁 +$200 START!', '#ecfdf5', '#059669');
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
          // Spread pawns cleanly on corners or side tiles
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
        // Subtle jail bars badge if currently in jail
        const playerObj = state.players[pawn.playerId];
        if (playerObj?.inJail && !pawn.isWalking) {
          ctx.save();
          ctx.fillStyle = 'rgba(220, 38, 38, 0.9)';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          roundRect(ctx, pawn.x - 18, pawn.y + 8, 36, 15, 7);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 9px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('JAIL', pawn.x, pawn.y + 15.5);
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
        ctx.font = '900 14px system-ui, sans-serif';
        const tw = ctx.measureText(b.text).width + 20;
        const bx = Math.max(tw / 2 + 12, Math.min(BOARD_SIZE - tw / 2 - 12, b.x));
        const by = Math.max(26, b.y - rise);
        ctx.fillStyle = b.bgColor;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        roundRect(ctx, bx - tw / 2, by - 14, tw, 28, 14);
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
      className="relative w-full max-w-[660px] mx-auto select-none"
      style={{ perspective: is25D ? '1300px' : 'none' }}
    >
      <div
        className="relative w-full aspect-square rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl border-2 border-amber-500/40 bg-emerald-950 transition-transform duration-500"
        style={{
          transform: is25D ? 'rotateX(16deg) scale(0.97)' : 'none',
          transformStyle: 'preserve-3d',
          boxShadow: is25D
            ? '0 26px 55px -12px rgba(0, 0, 0, 0.78), 0 0 38px rgba(16, 185, 129, 0.16)'
            : '0 20px 45px -12px rgba(0,0,0,0.65)',
        }}
      >
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className="w-full h-full block cursor-pointer"
        />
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
  // Center felt board
  const centerGrad = ctx.createRadialGradient(500, 500, 40, 500, 500, 540);
  centerGrad.addColorStop(0, '#14532d');
  centerGrad.addColorStop(0.7, '#064e3b');
  centerGrad.addColorStop(1, '#022c22');
  ctx.fillStyle = centerGrad;
  ctx.fillRect(CORNER_SIZE, CORNER_SIZE, SIDE_LEN, SIDE_LEN);

  // Subtle gold inner border
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(CORNER_SIZE + 8, CORNER_SIZE + 8, SIDE_LEN - 16, SIDE_LEN - 16);

  // Center Monopoly Emblem
  ctx.save();
  ctx.translate(500, 485);
  ctx.rotate(-Math.PI / 10);
  ctx.fillStyle = 'rgba(220, 38, 38, 0.9)';
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 3.5;
  roundRect(ctx, -185, -42, 370, 84, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MONOPOLI', 0, -7);
  ctx.fillStyle = '#fde047';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText('NUSANTARA EDITION', 0, 21);
  ctx.restore();

  // Chance & Community Chest card decks on board center
  drawDeckBox(ctx, 255, 255, '❓', 'KESEMPATAN', '#f97316', '#7c2d12', -0.25);
  drawDeckBox(ctx, 745, 745, '📦', 'DANA UMUM', '#38bdf8', '#0c4a6e', -0.25);

  // Free parking pot / Mode badge in center top-right
  if (state.gameMode === 'monopoli-cepat' || state.freeParkingPot > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    roundRect(ctx, 560, 175, 260, 56, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🅿️ JACKPOT PARKIR BEBAS', 690, 196);
    ctx.fillStyle = '#34d399';
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText(`$${state.freeParkingPot}`, 690, 218);
    ctx.restore();
  }

  // Bank Supply pill in bottom-left center
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 165, 780, 290, 44, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`🏠 Bank: ${state.availableHouses} Rumah  •  🏨 ${state.availableHotels} Hotel`, 310, 802);
  ctx.restore();

  // Draw all 40 perimeter tiles
  for (let i = 0; i < 40; i++) {
    const tile = MONOPOLY_BOARD_TILES[i];
    const r = getMonopolyTileRect(i);
    const prop = state.properties[i];
    const owner = prop?.ownerId ? state.players[prop.ownerId] : null;
    const isSelected = selectedTileIndex === i;
    const isPendingBuy = state.pendingTileIndex === i && state.phase === 'buy_decision';
    const isAuctionTarget = state.auction?.tileIndex === i && state.phase === 'auction';

    // Base tile card
    ctx.save();
    ctx.fillStyle = prop?.isMortgaged ? '#cbd5e1' : '#f8fafc';
    ctx.fillRect(r.x, r.y, r.w, r.h);

    // Highlight active / selected tile
    if (isSelected || isPendingBuy || isAuctionTarget) {
      const pulse = 0.55 + 0.45 * Math.sin(timeSec * 6);
      ctx.fillStyle = isAuctionTarget
        ? `rgba(249, 115, 22, ${0.22 * pulse})`
        : `rgba(250, 204, 21, ${0.28 * pulse})`;
      ctx.fillRect(r.x, r.y, r.w, r.h);
    }

    ctx.strokeStyle = isSelected ? '#f59e0b' : '#1e293b';
    ctx.lineWidth = isSelected ? 3.2 : 1.8;
    ctx.strokeRect(r.x, r.y, r.w, r.h);

    if (r.side === 'corner') {
      drawCornerTile(ctx, tile.index, r);
    } else {
      drawSideTile(ctx, tile, r, prop, owner);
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
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, -64, -38, 134, 82, 12);
  ctx.fill();

  const g = ctx.createLinearGradient(-68, -42, 68, 42);
  g.addColorStop(0, color);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  roundRect(ctx, -68, -42, 136, 84, 12);
  ctx.fill();
  ctx.stroke();

  ctx.font = '24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, 0, -10);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 12px system-ui, sans-serif';
  ctx.fillText(label, 0, 18);
  ctx.restore();
}

function drawCornerTile(ctx: CanvasRenderingContext2D, index: number, r: TileRect) {
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (index === 0) {
    ctx.fillStyle = '#dcfce7';
    ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    ctx.fillStyle = '#15803d';
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.fillText('START', cx, cy - 18);
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillStyle = '#0f172a';
    ctx.fillText('TERIMA $200', cx, cy + 6);
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillStyle = '#dc2626';
    ctx.fillText('⬅', cx, cy + 34);
  } else if (index === 10) {
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    // Orange jail cell corner
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(r.x + 36, r.y + 8, r.w - 44, r.h - 44);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.strokeRect(r.x + 36, r.y + 8, r.w - 44, r.h - 44);
    // Prison bars
    for (let bx = r.x + 48; bx < r.x + r.w - 14; bx += 14) {
      ctx.beginPath();
      ctx.moveTo(bx, r.y + 10);
      ctx.lineTo(bx, r.y + r.h - 38);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 13px system-ui, sans-serif';
    ctx.fillText('PENJARA', r.x + 80, r.y + 52);
    ctx.fillStyle = '#334155';
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.fillText('CUMA LEWAT', cx, r.y + r.h - 14);
  } else if (index === 20) {
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    ctx.font = '32px system-ui, sans-serif';
    ctx.fillText('🅿️', cx, cy - 16);
    ctx.fillStyle = '#0369a1';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillText('PARKIR', cx, cy + 16);
    ctx.fillText('BEBAS', cx, cy + 34);
  } else if (index === 30) {
    ctx.fillStyle = '#fee2e2';
    ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    ctx.font = '32px system-ui, sans-serif';
    ctx.fillText('🚓', cx, cy - 16);
    ctx.fillStyle = '#b91c1c';
    ctx.font = '900 14px system-ui, sans-serif';
    ctx.fillText('MASUK', cx, cy + 16);
    ctx.fillText('PENJARA', cx, cy + 34);
  }
}

function drawSideTile(
  ctx: CanvasRenderingContext2D,
  tile: (typeof MONOPOLY_BOARD_TILES)[number],
  r: TileRect,
  prop: MonopolyGameState['properties'][number] | undefined,
  owner: MonopolyGameState['players'][string] | null | undefined
) {
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  const bandThickness = 26;

  // Color group band on inner edge
  if (tile.group) {
    const groupColor = MONOPOLY_GROUP_META[tile.group].hex;
    ctx.fillStyle = groupColor;
    if (r.side === 'bottom') {
      ctx.fillRect(r.x + 1, r.y + 1, r.w - 2, bandThickness);
    } else if (r.side === 'top') {
      ctx.fillRect(r.x + 1, r.y + r.h - bandThickness - 1, r.w - 2, bandThickness);
    } else if (r.side === 'left') {
      ctx.fillRect(r.x + r.w - bandThickness - 1, r.y + 1, bandThickness, r.h - 2);
    } else if (r.side === 'right') {
      ctx.fillRect(r.x + 1, r.y + 1, bandThickness, r.h - 2);
    }

    // Draw Houses (1..4) or Hotel (5) on the color band!
    if (prop && prop.houses > 0) {
      drawBuildingsOnBand(ctx, r, prop.houses, bandThickness);
    }
  }

  // Owner ribbon on outer edge
  if (owner) {
    const ownerHex = PAWN_COLORS[owner.color]?.main || '#ef4444';
    ctx.fillStyle = ownerHex;
    if (r.side === 'bottom') {
      ctx.fillRect(r.x + 2, r.y + r.h - 9, r.w - 4, 7);
    } else if (r.side === 'top') {
      ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, 7);
    } else if (r.side === 'left') {
      ctx.fillRect(r.x + 2, r.y + 2, 7, r.h - 4);
    } else if (r.side === 'right') {
      ctx.fillRect(r.x + r.w - 9, r.y + 2, 7, r.h - 4);
    }
  }

  // Draw text & icons neatly oriented inside the tile body
  ctx.save();
  ctx.translate(cx, cy);
  if (r.side === 'left') ctx.rotate(Math.PI / 2);
  else if (r.side === 'right') ctx.rotate(-Math.PI / 2);

  const usableW = r.side === 'left' || r.side === 'right' ? r.h : r.w;
  const usableH = r.side === 'left' || r.side === 'right' ? r.w : r.h;
  const topShift = r.side === 'top' ? -10 : tile.group ? 12 : 0;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (tile.type === 'chance') {
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText('❓', 0, -14);
    ctx.fillStyle = '#c2410c';
    ctx.font = '900 10px system-ui, sans-serif';
    ctx.fillText('KESEMPATAN', 0, 16);
  } else if (tile.type === 'community') {
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText('📦', 0, -14);
    ctx.fillStyle = '#0369a1';
    ctx.font = '900 10px system-ui, sans-serif';
    ctx.fillText('DANA UMUM', 0, 16);
  } else if (tile.type === 'tax') {
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('💸', 0, -18);
    ctx.fillStyle = '#991b1b';
    ctx.font = '900 10px system-ui, sans-serif';
    ctx.fillText(tile.shortName.toUpperCase(), 0, 4);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 11px system-ui, sans-serif';
    ctx.fillText(`-$${tile.taxAmount}`, 0, 22);
  } else if (tile.type === 'railroad') {
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('🚂', 0, -22);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 10px system-ui, sans-serif';
    ctx.fillText(tile.shortName.toUpperCase(), 0, 4);
    ctx.fillStyle = '#334155';
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.fillText(`$${tile.price}`, 0, usableH / 2 - 19);
  } else if (tile.type === 'utility') {
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(tile.index === 12 ? '⚡' : '💧', 0, -22);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 10px system-ui, sans-serif';
    ctx.fillText(tile.shortName.toUpperCase(), 0, 4);
    ctx.fillStyle = '#334155';
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.fillText(`$${tile.price}`, 0, usableH / 2 - 19);
  } else {
    // Street Property
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 10.5px system-ui, sans-serif';
    ctx.fillText(tile.shortName.toUpperCase(), 0, topShift - 6, usableW - 8);
    if (tile.price) {
      ctx.fillStyle = prop?.isMortgaged ? '#dc2626' : '#334155';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.fillText(prop?.isMortgaged ? 'GADAI' : `$${tile.price}`, 0, topShift + 22);
    }
  }
  ctx.restore();
}

function drawBuildingsOnBand(ctx: CanvasRenderingContext2D, r: TileRect, houses: number, bandThickness: number) {
  ctx.save();
  const isHotel = houses === 5;
  const count = isHotel ? 1 : houses;

  let bx = r.x;
  let by = r.y;
  if (r.side === 'bottom') {
    by = r.y + bandThickness / 2;
  } else if (r.side === 'top') {
    by = r.y + r.h - bandThickness / 2;
  } else if (r.side === 'left') {
    bx = r.x + r.w - bandThickness / 2;
  } else if (r.side === 'right') {
    bx = r.x + bandThickness / 2;
  }

  for (let i = 0; i < count; i++) {
    let x = bx;
    let y = by;
    if (r.side === 'bottom' || r.side === 'top') {
      const span = r.w - 14;
      x = r.x + 7 + ((i + 0.5) / count) * span;
    } else {
      const span = r.h - 14;
      y = r.y + 7 + ((i + 0.5) / count) * span;
    }

    ctx.fillStyle = isHotel ? '#dc2626' : '#16a34a';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    const hw = isHotel ? 16 : 11;
    const hh = isHotel ? 14 : 11;
    roundRect(ctx, x - hw / 2, y - hh / 2, hw, hh, 3);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
