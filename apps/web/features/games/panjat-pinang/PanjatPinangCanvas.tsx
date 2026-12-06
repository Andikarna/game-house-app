import React, { useEffect, useRef, useState, useCallback } from 'react';
import { PanjatPinangGameState, ClimberPlayerState, AVATAR_OPTIONS, AvatarId, normalizeAvatarId, EMOTE_LIST } from '@gamehouse/shared';
import { ZoomIn, ZoomOut, Maximize2, RotateCcw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore } from '../../../stores/useGameStore';
import { useEmoteStore } from '../../../stores/useEmoteStore';
import { drawPawnChatBubble, drawPawnEmoteBubble } from '../shared/Character3DPawnRenderer';

interface CanvasProps {
  gameState: PanjatPinangGameState;
  myPlayerId: string;
}

// 3D Player-Centric POV Camera State with orbital rotation, roll, pitch, sway, and shake
interface Camera3D {
  x: number;
  y: number;
  targetY: number;
  roll: number;
  targetRoll: number;
  pitch: number;
  targetPitch: number;
  orbitAngle: number;       // Camera's orbital angle in radians around the 3D cylinder
  targetOrbitAngle: number; // Target angle tracking the local player's POV
  orbitOffset: number;      // Over-the-shoulder dynamic horizontal camera sway
  shake: number;
  fovZoom: number;
}

// Skin tone variations for realistic Indonesian climbers
const REAL_SKIN_PALETTES = [
  { base: '#C68642', highlight: '#E0A96D', shadow: '#8D5524', deepShadow: '#5C3317', name: 'Sawo Matang' },
  { base: '#B57338', highlight: '#D49B6A', shadow: '#7A431D', deepShadow: '#4A250D', name: 'Coklat Tropis' },
  { base: '#D99B61', highlight: '#F0BA86', shadow: '#A06332', deepShadow: '#6B3E18', name: 'Kuning Langsat' },
  { base: '#A25F2A', highlight: '#C4824A', shadow: '#6B3913', deepShadow: '#3D1C05', name: 'Eksotis Gelap' },
  { base: '#BC7B3E', highlight: '#DAA168', shadow: '#834C1E', deepShadow: '#542C0C', name: 'Kuning Perunggu' },
  { base: '#C98A4B', highlight: '#E5AD74', shadow: '#925828', deepShadow: '#603513', name: 'Sawo Emas' },
];

// Indonesian Festival Shorts Styles
const SHORTS_STYLES = [
  { primary: '#DC2626', secondary: '#FFFFFF', pattern: 'merah-putih', trim: '#F59E0B' },
  { primary: '#1E3A8A', secondary: '#60A5FA', pattern: 'batik-blue', trim: '#93C5FD' },
  { primary: '#065F46', secondary: '#34D399', pattern: 'nusantara', trim: '#FCD34D' },
  { primary: '#92400E', secondary: '#FDE68A', pattern: 'batik-parang', trim: '#B45309' },
  { primary: '#581C87', secondary: '#C084FC', pattern: 'kresna', trim: '#E9D5FF' },
  { primary: '#C2410C', secondary: '#FED7AA', pattern: 'bara-api', trim: '#FDBA74' },
];

// Character 64-Sprite System
const SPRITE_CACHE: Record<string, HTMLImageElement> = {};

function getOrLoadSprite(charId: string, pose: string): HTMLImageElement | null {
  const norm = normalizeAvatarId(charId);
  const key = `${norm}_${pose}`;
  if (typeof window === 'undefined') return null;
  if (!SPRITE_CACHE[key]) {
    const img = new Image();
    img.src = `/assets/characters/${norm}/${pose}.png`;
    SPRITE_CACHE[key] = img;
  }
  const cached = SPRITE_CACHE[key];
  return cached && cached.complete && cached.naturalWidth > 0 ? cached : null;
}



export const PanjatPinangCanvas: React.FC<CanvasProps> = ({ gameState, myPlayerId }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const interpolatedClimbers = useRef<Record<string, { height: number; balance: number; climbCycle: number }>>({});
  const cameraRef = useRef<Camera3D>({
    x: 0,
    y: 0,
    targetY: 0,
    roll: 0,
    targetRoll: 0,
    pitch: 0,
    targetPitch: 0,
    orbitAngle: 0,
    targetOrbitAngle: 0,
    orbitOffset: 0,
    shake: 0,
    fovZoom: 1.0,
  });
  const greaseParticles = useRef<{ x: number; y: number; vx: number; vy: number; size: number; alpha: number; z: number }[]>([]);
  const skillParticles = useRef<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    alpha: number;
    color: string;
    shape: 'circle' | 'star' | 'plus' | 'streak';
  }[]>([]);
  const animationFrameId = useRef<number | null>(null);

  const { room } = useGameStore();
  const roomRef = useRef(room);
  useEffect(() => {
    roomRef.current = room;
  }, [room]);

  // Sync gameState in ref for butter-smooth 60fps rendering without recreating event listeners
  const gameStateRef = useRef(gameState);
  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  // Zoom States & References
  const zoomTargetRef = useRef(1.0);
  const zoomCurrentRef = useRef(1.0);
  const [zoomDisplay, setZoomDisplay] = useState(1.0);
  const [showZoomToast, setShowZoomToast] = useState(false);
  const toastTimerRef = useRef<NodeJS.Timeout | null>(null);
  const pinchStartDistRef = useRef(0);
  const pinchStartZoomRef = useRef(1.0);
  const lastTapTimeRef = useRef(0);

  const showToast = useCallback(() => {
    setShowZoomToast(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setShowZoomToast(false);
    }, 1200);
  }, []);

  const applyZoom = useCallback((val: number) => {
    const clamped = Math.min(2.2, Math.max(0.5, Math.round(val * 100) / 100));
    zoomTargetRef.current = clamped;
    setZoomDisplay(clamped);
    showToast();
  }, [showToast]);

  const cyclePreset = useCallback(() => {
    if (zoomTargetRef.current < 0.85) {
      applyZoom(1.0); // from Wide to Normal
    } else if (zoomTargetRef.current < 1.35) {
      applyZoom(1.6); // from Normal to Close-up
    } else {
      applyZoom(0.6); // from Close-up to Wide Arena
    }
  }, [applyZoom]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let time = 0;

    // Preload Modern 3D Champion Trophy Asset for Summit
    const trophyImg = new Image();
    trophyImg.src = '/assets/gameplay/victory_cup_badge.jpg';

    // Preload Character 64-Sprite Poses for all primary characters
    const PRIMARY_CHARS = ['budi', 'ujang', 'rara', 'koko', 'jaya', 'bayu', 'siti', 'jago'];
    const PRIMARY_POSES = ['climb', 'fall', 'victory', 'sad', 'idle'];
    PRIMARY_CHARS.forEach(char => {
      PRIMARY_POSES.forEach(pose => {
        getOrLoadSprite(char, pose);
      });
    });

    const render = () => {
      time += 0.035;

      const currentGameState = gameStateRef.current;
      if (!currentGameState || !currentGameState.climbers) {
        animationFrameId.current = requestAnimationFrame(render);
        return;
      }

      // High-DPI Resolution Scaling (Ultra-crisp 4K / Retina display rendering)
      const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2.5);
      const width = canvas.clientWidth || 800;
      const height = canvas.clientHeight || 600;
      const targetWidth = Math.round(width * dpr);
      const targetHeight = Math.round(height * dpr);

      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
      }

      // 1. Interpolate climber states smoothly
      Object.entries(currentGameState.climbers).forEach(([pId, climber]) => {
        if (!interpolatedClimbers.current[pId]) {
          interpolatedClimbers.current[pId] = {
            height: climber.height,
            balance: climber.balance,
            climbCycle: 0,
          };
        } else {
          const current = interpolatedClimbers.current[pId];
          // Silky-smooth interpolation for climbs, drops, and Wind Boosts
          current.height += (climber.height - current.height) * 0.14;
          current.balance += (climber.balance - current.balance) * 0.16;

          // Smooth climbing limb stroke cycle when moving up
          if (climber.isClimbing) {
            current.climbCycle += 0.22;
          } else if (climber.isSlipping) {
            current.climbCycle += 0.35;
            // Spawn grease/oil splatter particles
            if (Math.random() < 0.4) {
              greaseParticles.current.push({
                x: (Math.random() - 0.5) * 40,
                y: current.height,
                vx: (Math.random() - 0.5) * 5,
                vy: Math.random() * 4 + 2,
                size: Math.random() * 4 + 2,
                alpha: 1.0,
                z: Math.random() * 20 - 10,
              });
            }
          }
        }
      });

      // 2. Camera 3D Physics Tracking & Dynamic Player POV
      const camera = cameraRef.current;
      const myClimber = currentGameState.climbers[myPlayerId];
      const myInterp = interpolatedClimbers.current[myPlayerId];

      const focusHeight = myInterp ? myInterp.height : 0;
      const focusBalance = myInterp ? myInterp.balance : 0;

      // Pole dimensions in 3D canvas world (3x epic marathon track!)
      const poleTotalHeightPx = height * 8.4;
      const groundY = height - 90;
      const poleTopY = groundY - poleTotalHeightPx;

      // Vertical focus position follows the climber's altitude
      const verticalFocusPx = (focusHeight / 100) * (poleTotalHeightPx - 200);
      camera.targetY = Math.max(0, Math.min(poleTotalHeightPx - height + 160, verticalFocusPx));
      camera.y += (camera.targetY - camera.y) * 0.12;

      // 3D Player-Centric POV Orbit Angle:
      // Each climber is assigned a lane (0 to 7) around the 360-degree cylinder
      // Sway angle shifts by balance (-100 to +100 -> -0.85 rad to +0.85 rad, ~50 deg sway)
      const myBaseLane = myClimber ? ((myClimber.lane % 8) / 8) * (Math.PI * 2) : 0;
      const mySway = myInterp ? (myInterp.balance / 100) * 0.85 : 0;
      const myWorldAngle = myBaseLane + mySway;

      // Camera target angle follows local player!
      camera.targetOrbitAngle = myWorldAngle;

      // Shortest path angular distance around circle
      let angleDiff = camera.targetOrbitAngle - camera.orbitAngle;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
      camera.orbitAngle += angleDiff * 0.14;

      // Dynamic camera sway and banking into left/right turns
      const swayLag = myWorldAngle - camera.orbitAngle;
      camera.orbitOffset = Math.sin(swayLag) * 22; // over-the-shoulder dynamic camera offset

      // 3D Camera Roll (banking tilt) when leaning/turning left or right
      camera.targetRoll = -(focusBalance / 100) * 0.065;
      camera.roll += (camera.targetRoll - camera.roll) * 0.14;

      // 3D Pitch perspective: Looking slightly UP when near bottom, level in middle, and looking DOWN with vertigo when near top!
      const altitudeRatio = focusHeight / 100;
      camera.targetPitch = (altitudeRatio - 0.4) * 0.12;
      camera.pitch += (camera.targetPitch - camera.pitch) * 0.08;

      // Camera Shake trigger on slip
      if (myClimber && myClimber.isSlipping) {
        camera.shake = Math.min(20, camera.shake + 4.5);
      }
      camera.shake *= 0.88; // decay shake

      // Dynamic FOV Zoom during Super Climb or Wind Boost
      const hasSuper = myClimber?.activeEffects.some(e => e.type === 'super_climb' || e.type === 'legendary_climber');
      const targetFov = hasSuper ? 1.05 : 1.0;
      camera.fovZoom += (targetFov - camera.fovZoom) * 0.08;

      // Shake offsets
      const shakeX = (Math.random() - 0.5) * camera.shake;
      const shakeY = (Math.random() - 0.5) * camera.shake;

      // Smoothly interpolate user zoom level
      zoomCurrentRef.current += (zoomTargetRef.current - zoomCurrentRef.current) * 0.14;
      const totalZoom = zoomCurrentRef.current * camera.fovZoom;

      // ================= 3D CANVAS RENDERING =================
      // High-DPI Canvas Context Setup
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // Clear & Draw Multi-Layered 3D Background with Parallax
      draw3DParallaxEnvironment(
        ctx,
        width,
        height,
        camera,
        altitudeRatio,
        time,
        currentGameState.activeEvent?.type,
        currentGameState.windDirection || 0
      );

      // Begin 3D Camera Projection Transform
      ctx.save();
      // Center of projection
      ctx.translate(width / 2 + shakeX, height * 0.65 + shakeY);
      // 3D Roll Rotation
      ctx.rotate(camera.roll);
      // 3D Combined Zoom (User Zoom Factor + Skill FOV Dynamics)
      ctx.scale(totalZoom, totalZoom);
      // Reset origin relative to pole base
      ctx.translate(-width / 2, -height * 0.65 + camera.y);

      const poleX = width / 2 + camera.orbitOffset;
      const poleRadius = 32;

      // 3. Prepare Climbers & Sort by 3D Cylindrical Depth (Z-sorting)
      const currentRoom = roomRef.current;
      const climbersList = Object.values(currentGameState.climbers);
      const climber3DData = climbersList.map((climber, idx) => {
        const interp = interpolatedClimbers.current[climber.playerId] || { height: climber.height, balance: climber.balance, climbCycle: 0 };
        const climberWorldY = groundY - (interp.height / 100) * poleTotalHeightPx;

        // Climber's world orbital angle around the 3D cylinder
        const climberBaseLane = ((climber.lane % 8) / 8) * (Math.PI * 2);
        const climberSway = (interp.balance / 100) * 0.85;
        const climberWorldAngle = climberBaseLane + climberSway;

        // Relative visual angle from THIS client's camera POV!
        let relAngle = climberWorldAngle - camera.orbitAngle;
        while (relAngle > Math.PI) relAngle -= Math.PI * 2;
        while (relAngle < -Math.PI) relAngle += Math.PI * 2;

        // 3D Cylindrical Coordinates (R = poleRadius + 15)
        const radius3D = poleRadius + 15;
        const relX = Math.sin(relAngle) * radius3D;
        const relZ = Math.cos(relAngle) * radius3D; // Z > 0 is in front of pole, Z < 0 is behind pole

        // Perspective scale factor
        const depthScale = 1.0 + (relZ / 150) * 0.28;

        const playerInfo = currentRoom?.players.find(p => p.id === climber.playerId);
        const isMe = climber.playerId === myPlayerId;
        const avatar = playerInfo?.avatar || 'budi';

        return {
          climber,
          interp,
          x: poleX + relX,
          y: climberWorldY,
          z: relZ,
          scale: depthScale,
          angle: relAngle,
          isMe,
          nickname: playerInfo?.nickname || (isMe ? 'YOU' : `Climber ${idx + 1}`),
          avatar,
          idx,
        };
      });

      // Climbers sorted: Z < 0 (behind pole) drawn FIRST
      const backClimbers = climber3DData.filter(c => c.z < 0).sort((a, b) => a.z - b.z);
      // Climbers with Z >= 0 (in front of pole) drawn AFTER pole
      const frontClimbers = climber3DData.filter(c => c.z >= 0).sort((a, b) => a.z - b.z);

      // A. Draw Climbers that are BEHIND the 3D Pole (with slight dimming shadow)
      backClimbers.forEach(c => {
        drawRealisticClimber(ctx, c.x, c.y, c.climber, c.interp, c.scale, c.isMe, c.angle, time, c.idx, c.nickname, c.avatar);
      });

      // B. Draw 3D Batang Pinang (Round greased cylinder with lighting & specular sheen)
      draw3DCylindricalPole(ctx, poleX, poleTopY, groundY, poleRadius, camera, time);

      // C. Draw Traps placed on the pole in 3D
      (currentGameState.traps || []).forEach(trap => {
        const trapWorldAngle = ((trap.lane % 8) / 8) * (Math.PI * 2);
        let trapRelAngle = trapWorldAngle - camera.orbitAngle;
        while (trapRelAngle > Math.PI) trapRelAngle -= Math.PI * 2;
        while (trapRelAngle < -Math.PI) trapRelAngle += Math.PI * 2;

        const trapX = poleX + Math.sin(trapRelAngle) * (poleRadius + 8);
        const trapZ = Math.cos(trapRelAngle);
        const trapY = groundY - (trap.heightPercentage / 100) * poleTotalHeightPx;
        if (trapZ > -0.2) {
          draw3DBananaTrap(ctx, trapX, trapY, time);
        }
      });

      // D. Draw Climbers that are IN FRONT OF the 3D Pole
      frontClimbers.forEach(c => {
        drawRealisticClimber(ctx, c.x, c.y, c.climber, c.interp, c.scale, c.isMe, c.angle, time, c.idx, c.nickname, c.avatar);
      });

      // D2. Spawn & Render Dynamic Skill / Movement Particles (Dashboard Palette)
      climber3DData.forEach(c => {
        const active = c.climber.activeEffects || [];
        const hasSuper = active.some(e => e.type === 'super_climb');
        const hasLeg = active.some(e => e.type === 'legendary_climber');
        const hasRec = active.some(e => e.type === 'recovery');
        const hasWind = active.some(e => e.type === 'wind_boost');
        const hasGrip = active.some(e => e.type === 'iron_grip');
        const isDone = (c.climber.finishedAt && c.climber.finishedAt > 0) || c.climber.height >= 100;

        if (hasLeg && Math.random() < 0.75) {
          const cols = ['#FF8A26', '#FACC15', '#FF6B9A', '#287BFA', '#20B981'];
          skillParticles.current.push({
            x: c.x + (Math.random() - 0.5) * 44,
            y: c.y - 20 + (Math.random() - 0.5) * 40,
            vx: (Math.random() - 0.5) * 3.5,
            vy: Math.random() * 2.5 + 1.2,
            size: Math.random() * 4 + 3,
            alpha: 1,
            color: cols[Math.floor(Math.random() * cols.length)],
            shape: 'star',
          });
        } else if (hasSuper && Math.random() < 0.85) {
          skillParticles.current.push({
            x: c.x + (Math.random() - 0.5) * 26,
            y: c.y + 10,
            vx: (Math.random() - 0.5) * 2,
            vy: Math.random() * 4 + 3,
            size: Math.random() * 5 + 3,
            alpha: 1,
            color: Math.random() < 0.5 ? '#FF8A26' : '#FACC15',
            shape: 'streak',
          });
        } else if (hasWind && Math.random() < 0.85) {
          skillParticles.current.push({
            x: c.x + (Math.random() - 0.5) * 36,
            y: c.y + 8,
            vx: (Math.random() - 0.5) * 3,
            vy: Math.random() * 4.5 + 2.5,
            size: Math.random() * 4 + 3,
            alpha: 1,
            color: Math.random() < 0.5 ? '#287BFA' : '#BAE2FF',
            shape: 'streak',
          });
        } else if (hasRec && Math.random() < 0.45) {
          skillParticles.current.push({
            x: c.x + (Math.random() - 0.5) * 36,
            y: c.y - 10,
            vx: (Math.random() - 0.5) * 1.2,
            vy: -(Math.random() * 2 + 1),
            size: 6,
            alpha: 1,
            color: '#20B981',
            shape: 'plus',
          });
        } else if (hasGrip && Math.random() < 0.35) {
          skillParticles.current.push({
            x: c.x + (Math.random() - 0.5) * 34,
            y: c.y - 25 + (Math.random() - 0.5) * 30,
            vx: (Math.random() - 0.5) * 1.5,
            vy: (Math.random() - 0.5) * 1.5,
            size: 3.5,
            alpha: 0.9,
            color: '#287BFA',
            shape: 'circle',
          });
        } else if (c.climber.isClimbing && Math.random() < 0.25) {
          // Cute movement effort puff!
          skillParticles.current.push({
            x: c.x + (Math.random() - 0.5) * 20,
            y: c.y + 12,
            vx: (Math.random() - 0.5) * 1.6,
            vy: 1.5,
            size: 3.5,
            alpha: 0.7,
            color: '#FFFFFF',
            shape: 'circle',
          });
        }

        if (isDone && Math.random() < 0.55) {
          const cols = ['#FF8A26', '#287BFA', '#20B981', '#FF6B9A', '#A855F7'];
          skillParticles.current.push({
            x: c.x + (Math.random() - 0.5) * 30,
            y: c.y - 50,
            vx: (Math.random() - 0.5) * 4,
            vy: -(Math.random() * 3 + 1.5),
            size: 4.5,
            alpha: 1,
            color: cols[Math.floor(Math.random() * cols.length)],
            shape: 'star',
          });
        }
      });

      // Keep particle buffer bounded for 60fps performance
      if (skillParticles.current.length > 140) {
        skillParticles.current.splice(0, skillParticles.current.length - 140);
      }

      skillParticles.current = skillParticles.current.filter(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= 0.032;
        if (p.alpha <= 0) return false;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.strokeStyle = p.color;
        if (p.shape === 'streak') {
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 2, p.y - p.vy * 2.2);
          ctx.stroke();
        } else if (p.shape === 'plus') {
          ctx.font = '900 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('+', p.x, p.y);
        } else if (p.shape === 'star') {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.7, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        return true;
      });

      // E. Draw 3D Flying Grease Splatters
      drawGreaseSplatterParticles(ctx, poleX, poleTotalHeightPx, groundY);

      // F. Draw 3D Rotating Prize Canopy & Merah Putih Flag at Peak
      draw3DPrizeWheelAndFlag(ctx, poleX, poleTopY, camera, time, trophyImg);

      // G. Draw Festival Ground, Sound System & Cheering Crowd at Base
      draw3DFestivalGroundAndCrowd(ctx, width, groundY, poleX, camera, time);

      ctx.restore(); // ends 3D camera projection
      ctx.restore(); // ends High-DPI scaling

      animationFrameId.current = requestAnimationFrame(render);
    };

    render();

    // Wheel event on container (non-passive to allow preventDefault)
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.15 : 0.87;
      applyZoom(zoomTargetRef.current * factor);
    };

    // Touch events for pinch-to-zoom & double tap
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        pinchStartDistRef.current = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        pinchStartZoomRef.current = zoomTargetRef.current;
      } else if (e.touches.length === 1) {
        const now = Date.now();
        if (now - lastTapTimeRef.current < 280) {
          cyclePreset();
        }
        lastTapTimeRef.current = now;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchStartDistRef.current > 0) {
        if (e.cancelable) e.preventDefault();
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const currentDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        const scaleFactor = currentDist / pinchStartDistRef.current;
        applyZoom(pinchStartZoomRef.current * scaleFactor);
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        pinchStartDistRef.current = 0;
      }
    };

    const handleDblClick = () => {
      cyclePreset();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === '=' || e.key === '+' || e.key === 'Add') {
        applyZoom(zoomTargetRef.current + 0.2);
      } else if (e.key === '-' || e.key === '_' || e.key === 'Subtract') {
        applyZoom(zoomTargetRef.current - 0.2);
      } else if (e.key === '0' || e.key === 'NumPad0') {
        applyZoom(1.0);
      } else if (e.key === '9') {
        applyZoom(0.6);
      }
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    container.addEventListener('touchstart', handleTouchStart, { passive: true });
    container.addEventListener('touchmove', handleTouchMove, { passive: false });
    container.addEventListener('touchend', handleTouchEnd, { passive: true });
    container.addEventListener('dblclick', handleDblClick);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      if (animationFrameId.current) {
        cancelAnimationFrame(animationFrameId.current);
      }
      container.removeEventListener('wheel', handleWheel);
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove', handleTouchMove);
      container.removeEventListener('touchend', handleTouchEnd);
      container.removeEventListener('dblclick', handleDblClick);
      window.removeEventListener('keydown', handleKeyDown);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [myPlayerId, applyZoom, cyclePreset]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden bg-slate-950 select-none touch-none"
    >
      <canvas
        ref={canvasRef}
        className="w-full h-full block touch-none"
      />

      {/* Floating Glassmorphic Zoom Controls (Mobile & Desktop Friendly) */}
      <div
        className="absolute left-2 sm:left-4 top-24 sm:top-1/2 sm:-translate-y-1/2 flex flex-col items-center gap-1 sm:gap-1.5 p-1 sm:p-1.5 bg-slate-900/85 backdrop-blur-md rounded-2xl border border-slate-700/60 shadow-2xl z-20 select-none pointer-events-auto"
        title="Kontrol Zoom Layar (Scroll / Pinch / Tombol)"
      >
        {/* Zoom In Button */}
        <button
          type="button"
          onClick={() => applyZoom(zoomTargetRef.current + 0.2)}
          className="w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl bg-slate-800/80 text-white hover:bg-indigo-600 hover:text-white active:scale-90 transition border border-slate-700/50 shadow"
          title="Zoom In (Scroll Up / Tombol +)"
        >
          <ZoomIn className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </button>

        {/* Current Zoom Percentage (Click to Reset 100%) */}
        <button
          type="button"
          onClick={() => applyZoom(1.0)}
          className="px-1 py-0.5 sm:px-1.5 sm:py-1 rounded-lg text-[9px] sm:text-xs font-black tracking-tight text-amber-400 hover:bg-slate-800 active:scale-95 transition"
          title="Klik untuk Reset Zoom (100%)"
        >
          {Math.round(zoomDisplay * 100)}%
        </button>

        {/* Zoom Out Button */}
        <button
          type="button"
          onClick={() => applyZoom(zoomTargetRef.current - 0.2)}
          className="w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl bg-slate-800/80 text-white hover:bg-indigo-600 hover:text-white active:scale-90 transition border border-slate-700/50 shadow"
          title="Zoom Out (Scroll Down / Tombol -)"
        >
          <ZoomOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </button>

        <div className="w-4 sm:w-5 h-px bg-slate-800 my-0.5" />

        {/* Preset Toggle (Wide Arena / Normal / Close-up) */}
        <button
          type="button"
          onClick={cyclePreset}
          className="w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 active:scale-90 transition"
          title={`Ganti Tampilan (${
            zoomDisplay <= 0.65 ? 'Wide Arena' : zoomDisplay >= 1.5 ? 'Close-up' : 'Normal'
          })`}
        >
          <Maximize2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
        </button>
      </div>

      {/* Live Zoom Toast Feedback Notification */}
      <AnimatePresence>
        {showZoomToast && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.9 }}
            transition={{ duration: 0.15 }}
            className="absolute bottom-48 sm:bottom-32 left-1/2 -translate-x-1/2 pointer-events-none z-30 flex items-center gap-2 bg-slate-900/90 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-indigo-500/50 shadow-2xl text-xs font-black text-indigo-300"
          >
            {zoomDisplay >= 1.1 ? (
              <ZoomIn className="w-3.5 h-3.5 text-indigo-400" />
            ) : zoomDisplay <= 0.9 ? (
              <ZoomOut className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
            )}
            <span>Zoom: {Math.round(zoomDisplay * 100)}%</span>
            {zoomDisplay <= 0.65 ? (
              <span className="text-[10px] text-amber-400 font-bold ml-1">• Arena Wide</span>
            ) : zoomDisplay >= 1.5 ? (
              <span className="text-[10px] text-orange-400 font-bold ml-1">• Close-up</span>
            ) : (
              <span className="text-[10px] text-slate-400 font-bold ml-1">• Normal</span>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// =========================================================================
// 1. 3D PARALLAX ENVIRONMENT: TROPICAL MOUNTAINS, VILLAGE, SKY, BUNTINGS
// =========================================================================
function draw3DParallaxEnvironment(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camera: Camera3D,
  altitudeRatio: number,
  time: number,
  activeEventType?: string,
  windDirection: number = 0
) {
  // 1. Bright Airy Dashboard Sky -> Golden Sunset Party -> Celebration Starry Summit
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  if (altitudeRatio > 0.78) {
    skyGrad.addColorStop(0, '#1D4ED8');
    skyGrad.addColorStop(0.42, '#6D28D9');
    skyGrad.addColorStop(0.78, '#A855F7');
    skyGrad.addColorStop(1, '#FF8A26');
  } else if (altitudeRatio > 0.42) {
    skyGrad.addColorStop(0, '#287BFA');
    skyGrad.addColorStop(0.4, '#60A5FA');
    skyGrad.addColorStop(0.75, '#FDBA74');
    skyGrad.addColorStop(1, '#FFF3E6');
  } else {
    skyGrad.addColorStop(0, '#5BB5FF');
    skyGrad.addColorStop(0.45, '#BAE2FF');
    skyGrad.addColorStop(0.82, '#EAF3FF');
    skyGrad.addColorStop(1, '#FFFFFF');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Twinkling stars & festive fireworks when climbing high
  if (altitudeRatio > 0.45) {
    const starAlpha = Math.min(1, (altitudeRatio - 0.45) * 1.8);
    ctx.save();
    for (let s = 0; s < 26; s++) {
      const sx = ((s * 173 + Math.sin(camera.orbitAngle) * -80) % width + width) % width;
      const sy = (s * 89) % (height * 0.65);
      const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(time * 2.5 + s));
      ctx.fillStyle = `rgba(255, 255, 255, ${starAlpha * twinkle})`;
      ctx.beginPath();
      ctx.arc(sx, sy, (s % 3 === 0 ? 2 : 1.2), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Cheerful Tropical Sun with Rotating Rays
  const sunY = -camera.y * 0.08 + 85;
  const sunX = width * 0.78 - Math.sin(camera.orbitAngle) * 70;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 240);
  sunGlow.addColorStop(0, 'rgba(254, 240, 138, 0.9)');
  sunGlow.addColorStop(0.25, 'rgba(251, 146, 60, 0.4)');
  sunGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 240, 0, Math.PI * 2);
  ctx.fill();

  // Sun core
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 28, 0, Math.PI * 2);
  ctx.fill();

  // Fluffy Drifting Clouds (3D Parallax)
  const cloudParallaxX = -Math.sin(camera.orbitAngle) * 110;
  ctx.fillStyle = altitudeRatio > 0.6 ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.72)';
  for (let c = 0; c < 6; c++) {
    const cx = ((c * 240 + time * (10 + c * 2) + cloudParallaxX) % (width + 240)) - 120;
    const cy = 65 + (c % 3) * 58 + camera.y * 0.05;
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.arc(cx + 20, cy - 8, 26, 0, Math.PI * 2);
    ctx.arc(cx + 44, cy, 20, 0, Math.PI * 2);
    ctx.fill();
  }

  // Festive Merah-Putih Hot Air Balloons & Layang-Layang (Kites) in the sky!
  const balloonX = width * 0.22 - Math.sin(camera.orbitAngle) * 120 + Math.sin(time * 0.6) * 18;
  const balloonY = 120 + camera.y * 0.09 + Math.cos(time * 0.8) * 10;
  ctx.save();
  ctx.translate(balloonX, balloonY);
  ctx.fillStyle = '#EF4444';
  ctx.beginPath();
  ctx.arc(0, 0, 18, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI);
  ctx.fill();
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-8, 15);
  ctx.lineTo(-5, 25);
  ctx.moveTo(8, 15);
  ctx.lineTo(5, 25);
  ctx.stroke();
  ctx.fillStyle = '#78350F';
  ctx.fillRect(-6, 25, 12, 8);
  ctx.restore();

  // Dancing Layang-Layang (Kite)
  const kiteX = width * 0.65 - Math.sin(camera.orbitAngle) * 140 + Math.sin(time * 1.4) * 24;
  const kiteY = 155 + camera.y * 0.11 + Math.sin(time * 2.1) * 10;
  ctx.save();
  ctx.translate(kiteX, kiteY);
  ctx.rotate(Math.sin(time * 2) * 0.25);
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(11, 0);
  ctx.lineTo(0, 16);
  ctx.lineTo(-11, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, 16);
  ctx.quadraticCurveTo(8, 28, -4, 38);
  ctx.stroke();
  ctx.restore();

  // Layer 1: Soft Playful Mint-Blue Distant Hills (Dashboard Palette)
  const mountainParallaxY = height * 0.60 + camera.y * 0.08;
  const mountainParallaxX = -Math.sin(camera.orbitAngle) * 90;
  ctx.fillStyle = altitudeRatio > 0.7 ? 'rgba(139, 92, 246, 0.38)' : '#A7EBCE';
  ctx.beginPath();
  ctx.moveTo(-width, mountainParallaxY + 120);
  ctx.lineTo(-width, mountainParallaxY);
  ctx.quadraticCurveTo(width * 0.25 + mountainParallaxX, mountainParallaxY - 85, width * 0.48 + mountainParallaxX, mountainParallaxY + 15);
  ctx.quadraticCurveTo(width * 0.72 + mountainParallaxX, mountainParallaxY - 95, width * 2, mountainParallaxY + 10);
  ctx.lineTo(width * 2, height);
  ctx.lineTo(-width, height);
  ctx.closePath();
  ctx.fill();

  // Layer 2: Lush Emerald Kampung 17-an Hills & Umbul-Umbul Banners
  const villageParallaxY = height * 0.70 + camera.y * 0.18;
  const villageParallaxX = -Math.sin(camera.orbitAngle) * 160;
  ctx.fillStyle = altitudeRatio > 0.7 ? 'rgba(38, 50, 74, 0.7)' : '#20B981';
  ctx.beginPath();
  ctx.moveTo(-width * 0.5, villageParallaxY + 120);
  ctx.lineTo(-width * 0.5, villageParallaxY);
  for (let x = -width * 0.5; x < width * 1.5; x += 90) {
    const palmH = 34 + Math.sin(x * 0.3) * 16;
    ctx.quadraticCurveTo(x + 40 + villageParallaxX, villageParallaxY - palmH, x + 90 + villageParallaxX, villageParallaxY);
  }
  ctx.lineTo(width * 1.5, height);
  ctx.lineTo(-width * 0.5, height);
  ctx.closePath();
  ctx.fill();

  // Colorful Umbul-Umbul Festival Flags in Dashboard Colors
  const umbulColors = ['#FF8A26', '#287BFA', '#20B981', '#FF6B9A', '#A855F7'];
  for (let u = -2; u < 12; u++) {
    const ux = u * 130 + villageParallaxX;
    const wave = Math.sin(time * 2.4 + u) * 7;
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ux, villageParallaxY + 10);
    ctx.quadraticCurveTo(ux + wave * 0.5, villageParallaxY - 35, ux + wave, villageParallaxY - 72);
    ctx.stroke();

    ctx.fillStyle = umbulColors[Math.abs(u) % umbulColors.length];
    ctx.beginPath();
    ctx.moveTo(ux, villageParallaxY - 5);
    ctx.quadraticCurveTo(ux + wave, villageParallaxY - 45, ux + wave, villageParallaxY - 72);
    ctx.lineTo(ux + 12 + wave * 0.5, villageParallaxY - 38);
    ctx.closePath();
    ctx.fill();
  }

  // Layer 3: 3D Waving Triangular Bunting Flags (Merah Putih & Carnival in 3D parallax)
  const bannerY = 68 + camera.y * 0.25 + Math.sin(time) * 4;
  const bannerParallaxX = -Math.sin(camera.orbitAngle) * 220;
  const flagSpacing = 28;
  const totalFlags = Math.ceil((width * 2) / flagSpacing);

  for (let i = 0; i < totalFlags; i++) {
    const fx = -width * 0.5 + i * flagSpacing + bannerParallaxX;
    const sway = Math.sin(i * 0.4 + time * 1.8) * 5;
    const fy = bannerY + Math.sin(i * 0.25) * 14 + sway;
    const isRed = i % 2 === 0;

    ctx.fillStyle = isRed ? '#DC2626' : '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + 22, fy);
    ctx.lineTo(fx + 11, fy + 20);
    ctx.closePath();
    ctx.fill();
  }

  // Garland string
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-width * 0.5 + bannerParallaxX, bannerY);
  ctx.quadraticCurveTo(width / 2 + bannerParallaxX, bannerY + 28, width * 1.5 + bannerParallaxX, bannerY);
  ctx.stroke();

  // Dynamic Wind Gust Streaks when ANGIN KENCANG event is active!
  if (activeEventType === 'angin_kencang') {
    const dir = windDirection >= 0 ? 1 : -1;
    ctx.save();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
    ctx.lineWidth = 2;
    for (let w = 0; w < 10; w++) {
      const progress = ((time * 2.2 + w * 0.37) % 1);
      const wx = dir > 0 ? progress * (width + 200) - 100 : width + 100 - progress * (width + 200);
      const wy = ((w * 73) % height);
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + dir * 75, wy + Math.sin(time * 4 + w) * 6);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// =========================================================================
// 2. 3D CYLINDRICAL POLE (BATANG PINANG DENGAN KELICINAN OLI REALISTIS)
// =========================================================================
function draw3DCylindricalPole(
  ctx: CanvasRenderingContext2D,
  poleX: number,
  poleTopY: number,
  groundY: number,
  radius: number,
  camera: Camera3D,
  time: number
) {
  const poleHeight = groundY - poleTopY;

  // 3D Cylindrical lighting gradient:
  // Specular sheen rotates dynamically with the orbital camera angle!
  const shineOffset = Math.sin(camera.orbitAngle) * 0.15;
  const poleGrad = ctx.createLinearGradient(poleX - radius, 0, poleX + radius, 0);
  poleGrad.addColorStop(0.0, '#2D1606'); // Far left bark shadow
  poleGrad.addColorStop(Math.max(0.05, 0.2 + shineOffset * 0.5), '#5C2D0C'); // Areca palm wood body
  poleGrad.addColorStop(Math.max(0.12, Math.min(0.7, 0.38 + shineOffset)), '#141824'); // Thick black grease oil stripe
  poleGrad.addColorStop(Math.max(0.2, Math.min(0.8, 0.5 + shineOffset)), '#334155'); // Specular wet reflection on round crest
  poleGrad.addColorStop(Math.max(0.3, Math.min(0.88, 0.62 + shineOffset)), '#0F172A'); // Greasy oil coat
  poleGrad.addColorStop(0.85, '#78350F'); // Lit palm bark
  poleGrad.addColorStop(1.0, '#291404'); // Right edge rim shadow

  ctx.fillStyle = poleGrad;
  ctx.fillRect(poleX - radius, poleTopY, radius * 2, poleHeight);

  // 3D Palm Trunk Rings (Ruas-ruas batang pohon pinang melingkar 3D)
  ctx.lineWidth = 2.5;
  for (let y = groundY; y >= poleTopY; y -= 55) {
    // 3D Elliptical curve gives genuine cylindrical volume
    ctx.strokeStyle = '#1A0D04';
    ctx.beginPath();
    ctx.ellipse(poleX, y, radius, 7 + camera.pitch * 6, 0, 0, Math.PI);
    ctx.stroke();

    // Dripping black grease oil droplets rotating in 3D around the round cylinder!
    const dripWorldAngle = (y * 0.08);
    let relDripAngle = dripWorldAngle - camera.orbitAngle;
    while (relDripAngle > Math.PI) relDripAngle -= Math.PI * 2;
    while (relDripAngle < -Math.PI) relDripAngle += Math.PI * 2;

    const dripZ = Math.cos(relDripAngle);
    if (dripZ > -0.2) {
      const dripX = poleX + Math.sin(relDripAngle) * (radius * 0.85);
      const dripScale = 0.8 + dripZ * 0.25;

      ctx.fillStyle = '#090D16';
      ctx.beginPath();
      ctx.ellipse(dripX, y + 10, 3.5 * dripScale, 6 * dripScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Wet specular white glint on the oil drop
      ctx.fillStyle = '#FFFFFF99';
      ctx.beginPath();
      ctx.arc(dripX - 1, y + 8, 1 * dripScale, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Height Milestone Ribbons along the 3x Marathon Pole (25%, 50%, 75%, 90%)
  const milestones = [
    { pct: 0.25, label: '25%', color: '#287BFA' },
    { pct: 0.5, label: '50% TENGAH!', color: '#20B981' },
    { pct: 0.75, label: '75% DIKIT LAGI!', color: '#FF8A26' },
    { pct: 0.9, label: '90% PUNCAK!', color: '#FF6B9A' },
  ];
  milestones.forEach(m => {
    const my = groundY - poleHeight * m.pct;
    ctx.save();
    ctx.fillStyle = m.color;
    ctx.fillRect(poleX - radius - 2, my - 4, radius * 2 + 4, 8);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(poleX + radius + 8, my - 10, 82, 20, 10);
    ctx.fill();
    ctx.strokeStyle = m.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '900 9px sans-serif';
    ctx.fillStyle = '#26324A';
    ctx.textAlign = 'center';
    ctx.fillText(m.label, poleX + radius + 49, my + 3);
    ctx.restore();
  });
}

// =========================================================================
// 3. REALISTIC INDONESIAN CLIMBER ANATOMY & SPRITE ANIMATION SYSTEM
// =========================================================================
function drawRealisticClimber(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  climber: ClimberPlayerState,
  interp: { height: number; balance: number; climbCycle: number },
  scale: number,
  isMe: boolean,
  angle3D: number,
  time: number,
  playerIndex: number,
  nickname?: string,
  avatar?: AvatarId
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // 3D Cylindrical Contour Wrapping:
  // When an opponent is climbing around the curved side of the cylinder,
  // bank their body slightly to match the 3D cylindrical surface!
  if (!isMe && Math.abs(angle3D) > 0.15) {
    ctx.rotate(angle3D * 0.28);
  }

  // Pick skin palette and festival shorts based on lane / player index
  const skin = REAL_SKIN_PALETTES[playerIndex % REAL_SKIN_PALETTES.length];
  const shorts = SHORTS_STYLES[playerIndex % SHORTS_STYLES.length];

  const cycle = interp.climbCycle;
  const isClimbing = climber.isClimbing;
  const isStunned = climber.isStunned;
  const isSlipping = climber.isSlipping;
  const isFinished = (climber.finishedAt && climber.finishedAt > 0) || climber.height >= 100;

  // Arm and leg kinematics calculation
  // Alternating reach: hand-over-hand movement
  const reachL = isClimbing ? Math.sin(cycle) * 16 : isStunned ? 6 : 0;
  const reachR = isClimbing ? -Math.sin(cycle) * 16 : isStunned ? 6 : 0;

  // Leg drive cycle
  const legDriveL = isClimbing ? Math.cos(cycle) * 12 : 0;
  const legDriveR = isClimbing ? -Math.cos(cycle) * 12 : 0;

  // Breathing / exhaustion panting motion when stunned
  const pantOffset = isStunned ? Math.sin(time * 8) * 3 : 0;

  // Smooth sine-wave slipping wobble (no random frame jitter!)
  const slipShakeX = isSlipping ? Math.sin(time * 24) * 3.5 : 0;
  const slipShakeY = isSlipping ? Math.cos(time * 18) * 2.5 : 0;
  ctx.translate(slipShakeX, slipShakeY);

  // Smooth, fluid body tilt for balance, climbing rock, dizzy stun, and victory
  const climbRock = isClimbing ? Math.sin(cycle) * 0.055 : 0;
  const swayTilt = isStunned
    ? Math.sin(time * 10) * 0.18
    : isFinished
    ? Math.sin(time * 7) * 0.08
    : (interp.balance / 100) * 0.18 + climbRock;
  ctx.rotate(swayTilt);

  if (isClimbing) {
    const stretch = 1 + Math.sin(cycle * 2) * 0.045;
    ctx.scale(1 / stretch, stretch);
  } else if (isFinished) {
    const bounceY = -Math.abs(Math.sin(time * 6)) * 10;
    ctx.translate(0, bounceY);
  }

  // Active Skill Auras (Dashboard Palette: Blue #287BFA, Orange #FF8A26, Mint #20B981, Purple #A855F7)
  const hasIronGrip = climber.activeEffects.some(e => e.type === 'iron_grip');
  const hasSuper = climber.activeEffects.some(e => e.type === 'super_climb');
  const hasRecovery = climber.activeEffects.some(e => e.type === 'recovery');
  const hasWindBoost = climber.activeEffects.some(e => e.type === 'wind_boost');
  const hasLegendary = climber.activeEffects.some(e => e.type === 'legendary_climber');

  if (hasLegendary) {
    // 3D Golden-Purple Raja 17-an Aura + Orbiting Stars + Floating Crown
    ctx.save();
    ctx.shadowColor = '#FF8A26';
    ctx.shadowBlur = 24;
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, -30, 38 + Math.sin(time * 8) * 3, 54 + Math.cos(time * 8) * 3, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#A855F7';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.ellipse(0, -30, 44, 60, time * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let s = 0; s < 5; s++) {
      const a = time * 4.5 + (s * Math.PI * 2) / 5;
      const sx = Math.cos(a) * 40;
      const sy = -30 + Math.sin(a) * 46;
      ctx.fillStyle = s % 2 === 0 ? '#FACC15' : '#FF6B9A';
      ctx.beginPath();
      ctx.arc(sx, sy, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = '22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('👑', 0, -78 + Math.sin(time * 6) * 4);
    ctx.restore();
  } else if (hasIronGrip) {
    // Lem Aibon: Crisp Royal Blue & Mint Suction Shield
    ctx.save();
    ctx.shadowColor = '#287BFA';
    ctx.shadowBlur = 14;
    ctx.fillStyle = 'rgba(40, 123, 250, 0.14)';
    ctx.beginPath();
    ctx.ellipse(0, -30, 36, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#287BFA';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([8, 4]);
    ctx.beginPath();
    ctx.ellipse(0, -30, 36, 52, time * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  } else if (hasSuper) {
    // Gaspol Pedas: Playful Orange & Pink Rocket Flame Jet!
    ctx.save();
    ctx.strokeStyle = '#FF8A26';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -30, 34, 48, 0, 0, Math.PI * 2);
    ctx.stroke();

    const flameLen = 30 + Math.sin(time * 24) * 12;
    const flameGrad = ctx.createLinearGradient(0, 12, 0, 12 + flameLen);
    flameGrad.addColorStop(0, '#FEF08A');
    flameGrad.addColorStop(0.45, '#FF8A26');
    flameGrad.addColorStop(1, 'rgba(255, 107, 154, 0)');
    ctx.fillStyle = flameGrad;
    ctx.beginPath();
    ctx.moveTo(-13, 14);
    ctx.lineTo(13, 14);
    ctx.lineTo(0, 14 + flameLen);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (hasWindBoost) {
    // Petasan Roket: Crisp Sky-Blue Wind Tornado Rings
    ctx.save();
    ctx.strokeStyle = '#287BFA';
    ctx.lineWidth = 2.8;
    for (let r = 0; r < 3; r++) {
      const ry = -5 + r * 14 + Math.sin(time * 12 + r) * 3;
      ctx.beginPath();
      ctx.ellipse(0, ry, 28 - r * 5, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  } else if (hasRecovery) {
    // Kopi Tubruk: Mint Emerald Healing Aura & Floating Sparkles
    ctx.save();
    ctx.fillStyle = 'rgba(32, 185, 129, 0.14)';
    ctx.beginPath();
    ctx.ellipse(0, -30, 33, 47, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#20B981';
    ctx.lineWidth = 2.8;
    ctx.stroke();
    ctx.font = 'bold 13px sans-serif';
    ctx.fillStyle = '#0E8F63';
    ctx.textAlign = 'center';
    ctx.fillText('☕+', 24, -48 + Math.sin(time * 5) * 4);
    ctx.restore();
  }

  // Determine Character Sprite Pose
  const normId = normalizeAvatarId(avatar);
  let pose = 'climb';
  if (isFinished) {
    pose = 'victory';
  } else if (isSlipping) {
    pose = 'fall';
  } else if (isStunned) {
    pose = 'sad';
  } else if (climber.height < 1 && !isClimbing) {
    pose = 'idle';
  } else {
    pose = 'climb';
  }

  const sprite = getOrLoadSprite(normId, pose);
  let headY = -62;

  if (sprite) {
    // -------------------------------------------------------------
    // RENDER AUTHENTIC 64-SPRITE CHARACTER ASSET
    // -------------------------------------------------------------
    ctx.save();

    // Subtle climb bobbing when moving up
    const climbBobY = isClimbing ? Math.sin(cycle) * 3 : 0;
    // Breathing panting motion when exhausted/stunned
    const pantY = isStunned ? Math.sin(time * 8) * 3 : 0;
    ctx.translate(0, climbBobY + pantY);

    // If on left side of the pole, face towards pole (sprites in climb column face left)
    const shouldFlip = angle3D < -0.05;
    if (shouldFlip) {
      ctx.scale(-1, 1);
    }

    const drawH = 88;
    const drawW = Math.round((sprite.naturalWidth / Math.max(1, sprite.naturalHeight)) * drawH);
    ctx.drawImage(sprite, -drawW / 2, -64, drawW, drawH);

    // If stunned, draw spinning cartoon dizzy stars overhead
    if (isStunned) {
      const starRot = time * 5;
      ctx.fillStyle = '#FDE047';
      for (let s = 0; s < 3; s++) {
        const starAngle = starRot + (s * Math.PI * 2) / 3;
        const sx = Math.cos(starAngle) * 16;
        const sy = -68 + Math.sin(starAngle) * 6;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
    headY = -70;
  } else {
    // -------------------------------------------------------------
    // PROCEDURAL FALLBACK (IF SPRITE ASSET IS STILL LOADING)
    // -------------------------------------------------------------
    // A. LEGS & CLAMPING FEET (MEMELUK BATANG PINANG DENGAN KAKI)
    drawRealisticLeg(ctx, -12, -4, -22, 18 + legDriveL, -14, 30 + legDriveL, skin, shorts, true);
    drawRealisticLeg(ctx, 12, -4, 22, 18 + legDriveR, 14, 30 + legDriveR, skin, shorts, false);

    // B. FESTIVAL SHORTS (CELANA PENDEK BATIK / MERAH PUTIH)
    ctx.fillStyle = shorts.primary;
    ctx.beginPath();
    ctx.moveTo(-16, -18);
    ctx.lineTo(16, -18);
    ctx.lineTo(18, 2);
    ctx.lineTo(3, 4);
    ctx.lineTo(0, -2);
    ctx.lineTo(-3, 4);
    ctx.lineTo(-18, 2);
    ctx.closePath();
    ctx.fill();

    // Shorts Pattern Trim
    ctx.fillStyle = shorts.secondary;
    ctx.fillRect(-17, -2, 15, 3);
    ctx.fillRect(2, -2, 15, 3);

    // Grease smudges on shorts
    ctx.fillStyle = '#0F172ACC';
    ctx.beginPath();
    ctx.ellipse(-5, -6, 6, 4, 0.3, 0, Math.PI * 2);
    ctx.ellipse(8, -4, 5, 3, -0.4, 0, Math.PI * 2);
    ctx.fill();

    // C. REALISTIC ATHLETIC BACK & MUSCULAR TORSO (PUNGGUNG ATLETIS)
    const backHeight = 36;
    const torsoY = -48 + pantOffset;

    // 3D Muscular Torso Base Gradient (Trapezius, Latissimus Dorsi & Spinal groove)
    const backGrad = ctx.createLinearGradient(0, torsoY, 0, torsoY + backHeight);
    backGrad.addColorStop(0.0, skin.highlight); // Upper shoulders catching light
    backGrad.addColorStop(0.3, skin.base); // Mid back
    backGrad.addColorStop(0.8, skin.shadow); // Lower waist
    backGrad.addColorStop(1.0, skin.deepShadow);

    ctx.fillStyle = backGrad;
    ctx.beginPath();
    // V-taper muscular back shape
    ctx.moveTo(-18, torsoY + 4);
    ctx.quadraticCurveTo(-19, torsoY + 16, -14, torsoY + backHeight);
    ctx.lineTo(14, torsoY + backHeight);
    ctx.quadraticCurveTo(19, torsoY + 16, 18, torsoY + 4);
    ctx.quadraticCurveTo(0, torsoY - 2, -18, torsoY + 4);
    ctx.closePath();
    ctx.fill();

    // Muscular Anatomy: Scapula / Shoulder Blades Shading
    ctx.strokeStyle = skin.shadow;
    ctx.lineWidth = 2.5;
    // Left shoulder blade
    ctx.beginPath();
    ctx.moveTo(-12, torsoY + 8);
    ctx.quadraticCurveTo(-8, torsoY + 16, -11, torsoY + 22);
    ctx.stroke();
    // Right shoulder blade
    ctx.beginPath();
    ctx.moveTo(12, torsoY + 8);
    ctx.quadraticCurveTo(8, torsoY + 16, 11, torsoY + 22);
    ctx.stroke();

    // Central Spinal Furrow (Garis Tulang Belakang)
    ctx.strokeStyle = skin.deepShadow + '99';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, torsoY + 6);
    ctx.lineTo(0, torsoY + backHeight - 2);
    ctx.stroke();

    // Real Black Grease / Lumpur Smudges on skin
    ctx.fillStyle = '#0A0E18DD';
    ctx.beginPath();
    ctx.ellipse(-7, torsoY + 14, 5, 8, 0.4, 0, Math.PI * 2);
    ctx.ellipse(9, torsoY + 18, 6, 7, -0.3, 0, Math.PI * 2);
    ctx.ellipse(-2, torsoY + 28, 4, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wet Specular Shine on greased muscular back
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.ellipse(-6, torsoY + 12, 2, 4, 0.4, 0, Math.PI * 2);
    ctx.ellipse(8, torsoY + 16, 2, 4, -0.3, 0, Math.PI * 2);
    ctx.fill();

    // D. ARMS & REALISTIC HANDS (MEMELUK BATANG PINANG)
    // Left Arm (Shoulder -> Elbow -> Forearm -> Clasping Hand)
    drawRealisticArm(ctx, -16, torsoY + 6, -26, torsoY - 6 + reachL, -14, torsoY - 14 + reachL, skin, true);
    // Right Arm
    drawRealisticArm(ctx, 16, torsoY + 6, 26, torsoY - 6 + reachR, 14, torsoY - 14 + reachR, skin, false);

    // E. HEAD, HAIR & FLAPPING IKAT KEPALA MERAH-PUTIH
    headY = torsoY - 14;

    // Neck
    ctx.fillStyle = skin.shadow;
    ctx.fillRect(-6, headY + 8, 12, 8);

    // Head Silhouette
    ctx.fillStyle = skin.base;
    ctx.beginPath();
    ctx.ellipse(0, headY, 12, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Short cropped athletic Indonesian hair
    ctx.fillStyle = '#1A1D20';
    ctx.beginPath();
    ctx.arc(0, headY - 4, 12, Math.PI, Math.PI * 2);
    ctx.quadraticCurveTo(12, headY - 2, 8, headY + 4);
    ctx.quadraticCurveTo(0, headY + 2, -8, headY + 4);
    ctx.quadraticCurveTo(-12, headY - 2, -12, headY - 4);
    ctx.closePath();
    ctx.fill();

    // Authentic Indonesian Headband (Ikat Kepala Merah Putih)
    ctx.fillStyle = '#DC2626'; // Red stripe
    ctx.fillRect(-12, headY - 5, 24, 4);
    ctx.fillStyle = '#FFFFFF'; // White stripe
    ctx.fillRect(-12, headY - 1, 24, 3.5);

    // Two Flapping Ribbon Tails of Headband in the Wind
    const wave1 = Math.sin(time * 4) * 6;
    const wave2 = Math.cos(time * 4) * 6;
    // Red ribbon
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(11, headY - 2);
    ctx.quadraticCurveTo(20, headY - 8 + wave1, 30, headY - 4 + wave2);
    ctx.stroke();
    // White ribbon
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(11, headY + 1);
    ctx.quadraticCurveTo(22, headY - 3 + wave2, 32, headY + 2 + wave1);
    ctx.stroke();
  }

  // Sweat Drops flying during struggle
  if (isClimbing || isSlipping) {
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(14, headY + Math.sin(time * 10) * 8, 1.8, 0, Math.PI * 2);
    ctx.arc(-14, headY + Math.cos(time * 10) * 8, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Active Climber 3D Emote Speech Bubble
  const activeEmotes = useEmoteStore.getState().activeEmotes;
  const climberEmote = activeEmotes.find(e => e.playerId === climber.playerId);

  if (climberEmote) {
    const emoteMeta = EMOTE_LIST.find(e => e.id === climberEmote.emoteId);
    drawPawnEmoteBubble(
      ctx,
      0,
      headY - 38,
      climberEmote.emoteId,
      emoteMeta?.label || '',
      isMe ? '#FB923C' : '#F59E0B',
      time,
      99999
    );
  }

  // Active Climber Live Chat Speech Bubble
  const chatMsgs = useGameStore.getState().chatMessages;
  if (chatMsgs && chatMsgs.length > 0) {
    const nowWall = Date.now();
    for (let ci = chatMsgs.length - 1; ci >= 0; ci--) {
      const m = chatMsgs[ci];
      if (nowWall - m.timestamp > 4500) break;
      if (m.playerId === climber.playerId) {
        const anchorY = climberEmote ? headY - 106 : headY - 46;
        drawPawnChatBubble(
          ctx,
          0,
          anchorY,
          m.message,
          m.nickname || nickname || `Player ${playerIndex + 1}`,
          isMe ? '#FB923C' : '#38BDF8',
          time,
          99999
        );
        break;
      }
    }
  }

  // "YOU" Indicator or Opponent 3D Nickname Badge
  if (isMe) {
    // Glowing Arrow pointing down at the head
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.moveTo(0, headY - 14);
    ctx.lineTo(-6, headY - 22);
    ctx.lineTo(6, headY - 22);
    ctx.closePath();
    ctx.fill();

    // "YOU" Badge
    ctx.fillStyle = '#EA580C';
    ctx.beginPath();
    ctx.roundRect(-18, headY - 38, 36, 16, 6);
    ctx.fill();

    ctx.font = '900 10px sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText('YOU', 0, headY - 26);
  } else {
    // Opponent 3D Nickname Pill Tag
    const displayName = (nickname || `Player ${playerIndex + 1}`).slice(0, 10);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(-28, headY - 28, 56, 15, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = 'bold 9px sans-serif';
    ctx.fillStyle = '#E2E8F0';
    ctx.textAlign = 'center';
    ctx.fillText(displayName, 0, headY - 17);
  }

  // Height Mini Badge below feet
  ctx.fillStyle = '#0B0F19B3';
  ctx.beginPath();
  ctx.roundRect(-22, 28, 44, 15, 5);
  ctx.fill();

  ctx.font = 'bold 9px sans-serif';
  ctx.fillStyle = isMe ? '#FDE047' : '#94A3B8';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(interp.height)}%`, 0, 39);

  // Funny Comic Action Popup Badge (e.g., GASPOL! 🔥, KEPELESET! 🍌, ANTI-LICIN! 🛡️)
  if (climber.lastActionBadge && Date.now() - climber.lastActionBadge.at < 2200) {
    const age = (Date.now() - climber.lastActionBadge.at) / 2200;
    const floatY = headY - 48 - age * 18;
    const alpha = Math.max(0, 1 - age * 0.7);
    ctx.save();
    ctx.globalAlpha = alpha;
    const txt = climber.lastActionBadge.text;
    ctx.font = '900 11px sans-serif';
    const tw = ctx.measureText(txt).width + 14;
    ctx.fillStyle = '#0F172AE6';
    ctx.beginPath();
    ctx.roundRect(-tw / 2, floatY - 12, tw, 18, 9);
    ctx.fill();
    ctx.strokeStyle = climber.lastActionBadge.color;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = climber.lastActionBadge.color;
    ctx.textAlign = 'center';
    ctx.fillText(txt, 0, floatY + 1);
    ctx.restore();
  }

  ctx.restore();
}

// Helper: Anatomical Arm Drawing with Gripping Hands
function drawRealisticArm(
  ctx: CanvasRenderingContext2D,
  shoulderX: number,
  shoulderY: number,
  elbowX: number,
  elbowY: number,
  handX: number,
  handY: number,
  skin: typeof REAL_SKIN_PALETTES[0],
  isLeft: boolean
) {
  // Biceps / Upper Arm
  ctx.strokeStyle = skin.base;
  ctx.lineWidth = 7.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY);
  ctx.lineTo(elbowX, elbowY);
  ctx.stroke();

  // Forearm wrapping forward around the round pole
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(elbowX, elbowY);
  ctx.lineTo(handX, handY);
  ctx.stroke();

  // Gripping Fingers / Hand wrapping the bark
  ctx.fillStyle = skin.highlight;
  ctx.beginPath();
  ctx.arc(handX, handY, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Grease smudge on forearm
  ctx.fillStyle = '#090D16B3';
  ctx.beginPath();
  ctx.ellipse((shoulderX + elbowX) / 2, (shoulderY + elbowY) / 2, 2.5, 4, 0.4, 0, Math.PI * 2);
  ctx.fill();
}

// Helper: Anatomical Leg Drawing with Clamping Calves and Feet
function drawRealisticLeg(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  kneeX: number,
  kneeY: number,
  footX: number,
  footY: number,
  skin: typeof REAL_SKIN_PALETTES[0],
  shorts: typeof SHORTS_STYLES[0],
  isLeft: boolean
) {
  // Muscular Thigh
  ctx.strokeStyle = skin.base;
  ctx.lineWidth = 8.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(kneeX, kneeY);
  ctx.stroke();

  // Calf clamped tight to the palm trunk
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(kneeX, kneeY);
  ctx.lineTo(footX, footY);
  ctx.stroke();

  // Clamping Foot with arch and toes gripping the pole
  ctx.fillStyle = skin.highlight;
  ctx.beginPath();
  ctx.ellipse(footX, footY, 4.5, 3.5, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Grease splatter on knee
  ctx.fillStyle = '#090D16B3';
  ctx.beginPath();
  ctx.ellipse(kneeX, kneeY, 3, 3, 0, 0, Math.PI * 2);
  ctx.fill();
}

// =========================================================================
// 4. 3D BANANA TRAP ON THE POLE
// =========================================================================
function draw3DBananaTrap(ctx: CanvasRenderingContext2D, poleX: number, trapY: number, time: number) {
  ctx.save();
  ctx.translate(poleX, trapY);

  // Pulsing hazard ring + slippery oil puddle circling the round pole
  const pulse = 1 + Math.sin(time * 6) * 0.12;
  ctx.fillStyle = 'rgba(245, 158, 11, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 8, 32 * pulse, 9 * pulse, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.ellipse(0, 8, 34 * pulse, 10 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Bouncing banana peel
  ctx.font = '24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🍌', 0, 6 + Math.sin(time * 4) * 3);

  // Mini funny warning tag
  ctx.font = '900 8px sans-serif';
  ctx.fillStyle = '#FEF08A';
  ctx.fillText('LICIN!', 0, -10 + Math.sin(time * 4) * 2);
  ctx.restore();
}

// =========================================================================
// 5. 3D ROTATING PRIZE CAROUSEL & MERAH PUTIH FLAG AT SUMMIT
// =========================================================================
function draw3DPrizeWheelAndFlag(
  ctx: CanvasRenderingContext2D,
  poleX: number,
  poleTopY: number,
  camera: Camera3D,
  time: number,
  trophyImg?: HTMLImageElement | null
) {
  ctx.save();
  ctx.translate(poleX, poleTopY);

  // 3D Bamboo Ring (Roda Hadiah Bambu 3D melingkar di puncak)
  const ringRadiusX = 110;
  const ringRadiusY = 32 + camera.pitch * 30; // perspective depth tilt!

  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.ellipse(0, 0, ringRadiusX, ringRadiusY, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Spokes rotating with camera orbit angle
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = 3.5;
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
    const spokeAngle = a - camera.orbitAngle;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(spokeAngle) * ringRadiusX, Math.sin(spokeAngle) * ringRadiusY);
    ctx.stroke();
  }

  // 3D Hanging Prizes rotating with camera orbit angle and gentle breeze
  const prizes = [
    { label: '🚲 Sepeda', emoji: '🚲', color: '#3B82F6', offset: 0 },
    { label: '🎁 Kado Super', emoji: '🎁', color: '#EF4444', offset: Math.PI * 0.4 },
    { label: '📻 Radio Jadul', emoji: '📻', color: '#10B981', offset: Math.PI * 0.8 },
    { label: '🍳 Wajan Jumbo', emoji: '🍳', color: '#F59E0B', offset: Math.PI * 1.2 },
    { label: '🪣 Ember Air', emoji: '🪣', color: '#8B5CF6', offset: Math.PI * 1.6 },
  ];

  // Sort prizes by 3D depth (pz) so background prizes render behind foreground prizes!
  const prizeRenderList = prizes.map(prize => {
    const angle = prize.offset - camera.orbitAngle + time * 0.15;
    const px = Math.cos(angle) * (ringRadiusX - 10);
    const py = Math.sin(angle) * ringRadiusY;
    const pz = Math.sin(angle); // -1 is back, +1 is front
    return { ...prize, px, py, pz };
  }).sort((a, b) => a.pz - b.pz);

  prizeRenderList.forEach((prize) => {
    // Rope
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(prize.px, prize.py);
    ctx.lineTo(prize.px, prize.py + 36);
    ctx.stroke();

    // Prize Icon with depth scaling and subtle shade if behind
    const prizeScale = 1.0 + prize.pz * 0.25;
    ctx.save();
    ctx.translate(prize.px, prize.py + 48);
    ctx.scale(prizeScale, prizeScale);
    if (prize.pz < -0.2) {
      ctx.globalAlpha = 0.75;
    }
    ctx.font = '24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(prize.emoji, 0, 0);
    ctx.restore();
  });

  // Flagpole at the very top of pole
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -100);
  ctx.stroke();

  // Glistening Gold Finial on flagpole
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.arc(0, -102, 6, 0, Math.PI * 2);
  ctx.fill();

  // 3D Champion Trophy Cup Asset at Summit
  if (trophyImg && trophyImg.complete && trophyImg.naturalWidth > 0) {
    ctx.save();
    ctx.translate(0, -66);

    // Glowing golden halo
    const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 32);
    glow.addColorStop(0, 'rgba(251, 191, 36, 0.7)');
    glow.addColorStop(0.6, 'rgba(245, 158, 11, 0.25)');
    glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();

    // Circular clip with gleaming border
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(trophyImg, -22, -22, 44, 44);
    ctx.restore();

    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Authentic 3D Waving Indonesian Merah Putih Flag
  const flagW = 60;
  const flagH = 40;
  const waveAmp = 7;
  const waveFreq = time * 3.5;

  // Red top half (Merah)
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.moveTo(0, -98);
  for (let x = 0; x <= flagW; x += 5) {
    const wy = Math.sin(waveFreq + (x / flagW) * 4) * waveAmp;
    ctx.lineTo(x, -98 + wy);
  }
  ctx.lineTo(flagW, -98 + flagH / 2 + Math.sin(waveFreq + 4) * waveAmp);
  for (let x = flagW; x >= 0; x -= 5) {
    const wy = Math.sin(waveFreq + (x / flagW) * 4) * waveAmp;
    ctx.lineTo(x, -98 + flagH / 2 + wy);
  }
  ctx.closePath();
  ctx.fill();

  // White bottom half (Putih)
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(0, -98 + flagH / 2);
  for (let x = 0; x <= flagW; x += 5) {
    const wy = Math.sin(waveFreq + (x / flagW) * 4) * waveAmp;
    ctx.lineTo(x, -98 + flagH / 2 + wy);
  }
  ctx.lineTo(flagW, -98 + flagH + Math.sin(waveFreq + 4) * waveAmp);
  for (let x = flagW; x >= 0; x -= 5) {
    const wy = Math.sin(waveFreq + (x / flagW) * 4) * waveAmp;
    ctx.lineTo(x, -98 + flagH + wy);
  }
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

// =========================================================================
// 6. 3D FLYING GREASE SPLATTER PARTICLES
// =========================================================================
function drawGreaseSplatterParticles(
  ctx: CanvasRenderingContext2D,
  poleX: number,
  poleTotalHeight: number,
  groundY: number
) {
  // Update and draw flying oil droplets
  ctx.fillStyle = '#090D18';
  for (let i = 0; i < 4; i++) {
    const px = poleX + (Math.sin(Date.now() / 400 + i) * 35);
    const py = groundY - 200 + (Math.cos(Date.now() / 300 + i) * 60);
    ctx.beginPath();
    ctx.arc(px, py, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// =========================================================================
// 7. 3D FESTIVAL GROUND, SOUND SYSTEM & CHEERING INDONESIAN CROWD
// =========================================================================
function draw3DFestivalGroundAndCrowd(
  ctx: CanvasRenderingContext2D,
  width: number,
  groundY: number,
  poleX: number,
  camera: Camera3D,
  time: number
) {
  // Ground Grass with Bright Dashboard Emerald Depth Perspective
  const grassGrad = ctx.createLinearGradient(0, groundY, 0, groundY + 300);
  grassGrad.addColorStop(0, '#20B981');
  grassGrad.addColorStop(0.3, '#10B981');
  grassGrad.addColorStop(1, '#0E8F63');
  ctx.fillStyle = grassGrad;
  ctx.fillRect(-width * 4, groundY, width * 9, 3500);

  // Pole Base Concrete Pedestal with festive red-white wrap
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(poleX - 44, groundY - 14, 88, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(poleX - 44, groundY - 7, 88, 7);

  // 17 Agustus Festival Sound System Horeg Towers on left and right with 3D orbit shift & bass bounce!
  const crowdOrbitShift = -Math.sin(camera.orbitAngle) * 55;
  const bassPulse = Math.abs(Math.sin(time * 8)) * 3;
  drawSoundSystemSpeaker(ctx, poleX - 165 + crowdOrbitShift * 0.7, groundY - 60 - bassPulse, time);
  drawSoundSystemSpeaker(ctx, poleX + 135 + crowdOrbitShift * 0.7, groundY - 60 - bassPulse, time);

  // Cheering Spectator Crowd in 3D Perspective (Dashboard Shirt Colors)
  const crowdCheers = ['AYO!', 'GASPOL!', 'LICIN!', 'TARIK!', 'SEMANGAT!'];
  const crowdCount = Math.floor((width * 2.2) / 32);
  const startX = -width * 0.6 + crowdOrbitShift;
  for (let i = 0; i <= crowdCount; i++) {
    const cx = startX + i * 32 + 10;
    // Energetic jumping animation
    const jump = Math.abs(Math.sin(time * 3.8 + i * 0.9)) * 18;
    const cy = groundY + 24 - jump;

    // Dashboard colorful clothes
    const shirtColors = ['#287BFA', '#FF8A26', '#FFFFFF', '#FF6B9A', '#A855F7'];
    ctx.fillStyle = shirtColors[i % shirtColors.length];
    ctx.beginPath();
    ctx.arc(cx, cy, 9.5, 0, Math.PI * 2);
    ctx.fill();

    // Spectator Head
    ctx.fillStyle = '#C68642';
    ctx.beginPath();
    ctx.arc(cx, cy - 10, 6, 0, Math.PI * 2);
    ctx.fill();

    // Waving Mini Merah-Putih Flag
    if (i % 2 === 0) {
      const armWave = Math.sin(time * 5 + i) * 6;
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + 6, cy - 6);
      ctx.lineTo(cx + 14 + armWave, cy - 22);
      ctx.stroke();

      // Mini Flag Cloth
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(cx + 14 + armWave, cy - 26, 11, 4.5);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(cx + 14 + armWave, cy - 21.5, 11, 4.5);
    }

    // Periodic funny crowd speech bubbles!
    if (i % 7 === 2 && Math.sin(time * 1.4 + i) > 0.35) {
      const cheer = crowdCheers[i % crowdCheers.length];
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.beginPath();
      ctx.roundRect(cx - 20, cy - 36, 40, 13, 6);
      ctx.fill();
      ctx.font = '900 8px sans-serif';
      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'center';
      ctx.fillText(cheer, cx, cy - 27);
    }
  }
}

// Helper: Indonesian Village 17-an Festival Sound System Horeg Speaker Box
function drawSoundSystemSpeaker(ctx: CanvasRenderingContext2D, x: number, y: number, time: number = 0) {
  // Black wooden audio cabinet
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(x, y, 32, 60);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, 32, 60);

  // Dual Subwoofer cones with bass thump
  const thump = Math.abs(Math.sin(time * 8)) * 2.2;
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(x + 16, y + 18, 11 + thump * 0.4, 0, Math.PI * 2);
  ctx.arc(x + 16, y + 42, 11 + thump * 0.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#94A3B8';
  ctx.beginPath();
  ctx.arc(x + 16, y + 18, 3.5 + thump * 0.3, 0, Math.PI * 2);
  ctx.arc(x + 16, y + 42, 3.5 + thump * 0.3, 0, Math.PI * 2);
  ctx.fill();

  // Floating musical notes from the Sound Horeg!
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#FDE047';
  ctx.fillText('🎵', x + 10 + Math.sin(time * 4) * 5, y - 8 - (time * 12) % 16);
}
