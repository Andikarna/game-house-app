export type PawnColorKey = 'red' | 'blue' | 'purple' | 'green' | 'yellow' | 'orange';

export const PAWN_COLORS: Record<
  PawnColorKey,
  { main: string; dark: string; light: string; glow: string }
> = {
  red: { main: '#ef4444', dark: '#991b1b', light: '#fca5a5', glow: 'rgba(239,68,68,0.65)' },
  blue: { main: '#3b82f6', dark: '#1e40af', light: '#93c5fd', glow: 'rgba(59,130,246,0.65)' },
  purple: { main: '#a855f7', dark: '#6b21a8', light: '#d8b4fe', glow: 'rgba(168,85,247,0.65)' },
  green: { main: '#22c55e', dark: '#166534', light: '#86efac', glow: 'rgba(34,197,94,0.65)' },
  yellow: { main: '#eab308', dark: '#854d0e', light: '#fef08a', glow: 'rgba(234,179,8,0.65)' },
  orange: { main: '#f97316', dark: '#9a3412', light: '#fdba74', glow: 'rgba(249,115,22,0.65)' },
};

export interface Character3DProfile {
  torsoLight: string;
  torsoDark: string;
  pantsColor: string;
  shoeColor: string;
  skinColor: string;
  skinLight: string;
  skinShadow: string;
  hairLight: string;
  hairDark: string;
  hairHighlight?: string;
  eyeColor: string;
  accentColor: string;
  handColor?: string;
  capeColor?: string;
  scarfColor?: string;
  headStyle:
    | 'budi'
    | 'ujang'
    | 'rara'
    | 'koko'
    | 'jaya'
    | 'bayu'
    | 'siti'
    | 'jago'
    | 'luna'
    | 'bima'
    | 'nala'
    | 'rama';
}

export const CHARACTER_3D_PROFILES: Record<string, Character3DProfile> = {
  budi: {
    torsoLight: '#ffffff',
    torsoDark: '#cbd5e1',
    pantsColor: '#1d4ed8',
    shoeColor: '#dc2626',
    skinColor: '#e09f70',
    skinLight: '#f6c39b',
    skinShadow: '#b06f42',
    hairLight: '#5c3a28',
    hairDark: '#2c1810',
    eyeColor: '#451a03',
    accentColor: '#ef4444',
    headStyle: 'budi',
  },
  ujang: {
    torsoLight: '#ef4444',
    torsoDark: '#991b1b',
    pantsColor: '#1e293b',
    shoeColor: '#b91c1c',
    skinColor: '#d99163',
    skinLight: '#f0b38a',
    skinShadow: '#a66238',
    hairLight: '#374151',
    hairDark: '#111827',
    eyeColor: '#29150a',
    accentColor: '#ffffff',
    handColor: '#92400e',
    headStyle: 'ujang',
  },
  rara: {
    torsoLight: '#22d3ee',
    torsoDark: '#0e7490',
    pantsColor: '#0f172a',
    shoeColor: '#06b6d4',
    skinColor: '#f1b58d',
    skinLight: '#ffd5b8',
    skinShadow: '#c78358',
    hairLight: '#9a4f25',
    hairDark: '#57260d',
    hairHighlight: '#fbbf24',
    eyeColor: '#0891b2',
    accentColor: '#a5f3fc',
    headStyle: 'rara',
  },
  koko: {
    torsoLight: '#34d399',
    torsoDark: '#047857',
    pantsColor: '#14532d',
    shoeColor: '#f97316',
    skinColor: '#f2b895',
    skinLight: '#ffd8be',
    skinShadow: '#c98660',
    hairLight: '#3f2e28',
    hairDark: '#1c120e',
    eyeColor: '#451a03',
    accentColor: '#fb923c',
    headStyle: 'koko',
  },
  jaya: {
    torsoLight: '#fb923c',
    torsoDark: '#c2410c',
    pantsColor: '#334155',
    shoeColor: '#ea580c',
    skinColor: '#ecc09e',
    skinLight: '#ffdfc4',
    skinShadow: '#bf8c65',
    hairLight: '#c27834',
    hairDark: '#713f12',
    hairHighlight: '#f59e0b',
    eyeColor: '#b45309',
    accentColor: '#fef08a',
    headStyle: 'jaya',
  },
  bayu: {
    torsoLight: '#f97316',
    torsoDark: '#1e293b',
    pantsColor: '#1e1b4b',
    shoeColor: '#facc15',
    skinColor: '#ebb18a',
    skinLight: '#ffd2b2',
    skinShadow: '#bc7d54',
    hairLight: '#334155',
    hairDark: '#0f172a',
    eyeColor: '#0284c7',
    accentColor: '#fde047',
    scarfColor: '#ef4444',
    headStyle: 'bayu',
  },
  siti: {
    torsoLight: '#8b5cf6',
    torsoDark: '#4c1d95',
    pantsColor: '#312e81',
    shoeColor: '#ec4899',
    skinColor: '#f0b690',
    skinLight: '#ffd8bc',
    skinShadow: '#c28359',
    hairLight: '#4b2d26',
    hairDark: '#1f110e',
    eyeColor: '#7c3aed',
    accentColor: '#22d3ee',
    headStyle: 'siti',
  },
  jago: {
    torsoLight: '#dc2626',
    torsoDark: '#1e3a8a',
    pantsColor: '#0f172a',
    shoeColor: '#f59e0b',
    skinColor: '#e2a375',
    skinLight: '#f7c59d',
    skinShadow: '#b07144',
    hairLight: '#334155',
    hairDark: '#0f172a',
    hairHighlight: '#e2e8f0',
    eyeColor: '#1e293b',
    accentColor: '#facc15',
    capeColor: '#ef4444',
    headStyle: 'jago',
  },
  luna: {
    torsoLight: '#9333ea',
    torsoDark: '#4c1d95',
    pantsColor: '#1e1b4b',
    shoeColor: '#c084fc',
    skinColor: '#f4bfa0',
    skinLight: '#ffe0cc',
    skinShadow: '#c78c68',
    hairLight: '#312e81',
    hairDark: '#1e1b4b',
    hairHighlight: '#f472b6',
    eyeColor: '#9333ea',
    accentColor: '#e879f9',
    capeColor: '#6b21a8',
    headStyle: 'luna',
  },
  bima: {
    torsoLight: '#10b981',
    torsoDark: '#064e3b',
    pantsColor: '#0f172a',
    shoeColor: '#34d399',
    skinColor: '#e2a478',
    skinLight: '#f8c6a0',
    skinShadow: '#b27143',
    hairLight: '#27272a',
    hairDark: '#09090b',
    hairHighlight: '#facc15',
    eyeColor: '#854d0e',
    accentColor: '#facc15',
    headStyle: 'bima',
  },
  nala: {
    torsoLight: '#f472b6',
    torsoDark: '#be185d',
    pantsColor: '#3b0764',
    shoeColor: '#fbbf24',
    skinColor: '#ebb08a',
    skinLight: '#ffd2b4',
    skinShadow: '#be7f58',
    hairLight: '#451a03',
    hairDark: '#1c0b02',
    hairHighlight: '#fb7185',
    eyeColor: '#78350f',
    accentColor: '#fde047',
    headStyle: 'nala',
  },
  rama: {
    torsoLight: '#3b82f6',
    torsoDark: '#1e3a8a',
    pantsColor: '#0f172a',
    shoeColor: '#ef4444',
    skinColor: '#e9b28a',
    skinLight: '#ffd6b8',
    skinShadow: '#b97e55',
    hairLight: '#334155',
    hairDark: '#0f172a',
    eyeColor: '#0284c7',
    accentColor: '#fbbf24',
    scarfColor: '#ef4444',
    headStyle: 'rama',
  },
};

export interface DrawnPawnData {
  playerId: string;
  x: number;
  y: number;
  z: number;
  spin: number;
  scale: number;
  facing: 1 | -1;
  walkCycle: number;
  isWalking: boolean;
  isClimbing: boolean;
  isCelebrating: boolean;
  stepBadge?: string;
  isTurn: boolean;
  isMe: boolean;
  hidePedestal?: boolean;
  color: PawnColorKey;
  avatarId: string;
  nickname: string;
}

export function draw3DCharacterPawn(
  ctx: CanvasRenderingContext2D,
  pawn: DrawnPawnData,
  timeSec: number
) {
  const palette = PAWN_COLORS[pawn.color] || PAWN_COLORS.red;
  const char3D = CHARACTER_3D_PROFILES[pawn.avatarId] || CHARACTER_3D_PROFILES.budi;
  const px = pawn.x;
  const py = pawn.y - pawn.z;

  // 1. Cast ground shadow & 3D Base Pedestal (hidden in Panjat Pinang pole climbing)
  if (!pawn.hidePedestal) {
    const shadowScale = Math.max(0.45, 1 - pawn.z / 75);
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
    ctx.beginPath();
    ctx.ellipse(
      px + 5 + pawn.z * 0.25,
      pawn.y + 11 + pawn.z * 0.2,
      21 * shadowScale * pawn.scale,
      11 * shadowScale * pawn.scale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();

    // "YOU" floor aura or active turn pulsing ring
    if (pawn.isMe) {
      const pulse = 0.65 + 0.35 * Math.sin(timeSec * 4.5);
      ctx.save();
      ctx.strokeStyle = `rgba(52, 211, 153, ${0.85 * pulse})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(px, pawn.y + 7, 25 + pulse * 3, 14 + pulse * 2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (pawn.isTurn) {
      const pulse = 0.6 + 0.4 * Math.sin(timeSec * 5.5);
      ctx.save();
      ctx.strokeStyle = `rgba(250, 204, 21, ${0.9 * pulse})`;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(px, pawn.y + 7, 28 + pulse * 5, 16 + pulse * 3, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 2. Transform into Pawn Figurine Space
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(pawn.scale, pawn.scale);
  if (pawn.spin !== 0) {
    ctx.rotate(pawn.spin);
  }

  // 3D Metallic/Glossy Pedestal Disc under the character's feet
  if (!pawn.hidePedestal) {
    ctx.fillStyle = palette.dark;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 7, 19, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const plinthGrad = ctx.createLinearGradient(-18, -2, 18, 9);
    plinthGrad.addColorStop(0, palette.light);
    plinthGrad.addColorStop(0.5, palette.main);
    plinthGrad.addColorStop(1, palette.dark);
    ctx.fillStyle = plinthGrad;
    ctx.beginPath();
    ctx.ellipse(0, 3.5, 19, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pawn.isMe ? '#6ee7b7' : '#ffffff';
    ctx.lineWidth = pawn.isMe ? 2.6 : 1.8;
    ctx.stroke();
  }

  // Compute natural human walking / climbing / celebration limb kinematics
  const phase = pawn.isWalking
    ? pawn.walkCycle * Math.PI * 2
    : pawn.isClimbing
    ? timeSec * 16
    : 0;
  const strideX = pawn.isWalking ? Math.sin(phase) * 10.5 : 0;
  // Foot only lifts slightly while swinging forward, stays planted flat on push-back
  const legLiftL = pawn.isWalking
    ? Math.max(0, -Math.cos(phase)) * 3.5
    : pawn.isClimbing
    ? Math.max(0, Math.sin(phase)) * 5
    : 0;
  const legLiftR = pawn.isWalking
    ? Math.max(0, Math.cos(phase)) * 3.5
    : pawn.isClimbing
    ? Math.max(0, -Math.sin(phase)) * 5
    : 0;
  const bodyBob = pawn.isWalking
    ? Math.abs(Math.sin(phase)) * 2.2
    : pawn.isCelebrating
    ? Math.abs(Math.sin(timeSec * 8)) * 3
    : Math.sin(timeSec * 3.2) * 1.1;

  // Orient 3D body left/right along travel direction
  ctx.save();
  ctx.scale(pawn.facing, 1);
  if (pawn.isWalking) {
    ctx.rotate(0.06); // Natural forward walking posture
  }

  // Flowing 3D Cape or Scarf (Jago, Luna, Bayu, Rama)
  if (char3D.capeColor || char3D.scarfColor) {
    const flutter = Math.sin(timeSec * 9 + (pawn.isWalking ? 4 : 0)) * 3;
    ctx.fillStyle = char3D.capeColor || char3D.scarfColor!;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    if (char3D.capeColor) {
      ctx.moveTo(-4, -18 - bodyBob);
      ctx.quadraticCurveTo(-18, -10 - bodyBob + flutter, -16, 2 - bodyBob + flutter * 0.6);
      ctx.lineTo(-4, 0 - bodyBob);
    } else {
      ctx.moveTo(-3, -18 - bodyBob);
      ctx.quadraticCurveTo(-17, -20 - bodyBob + flutter, -19, -12 - bodyBob + flutter);
      ctx.quadraticCurveTo(-11, -13 - bodyBob, -3, -14 - bodyBob);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 3. Back Arm (shaded darker for 3D depth)
  const backArmAngle = pawn.isCelebrating
    ? -2.35
    : pawn.isClimbing
    ? -1.8 + Math.sin(phase) * 0.5
    : pawn.isWalking
    ? -Math.sin(phase) * 0.88
    : 0.25;
  draw3DLimb(
    ctx,
    -7,
    -16 - bodyBob,
    backArmAngle,
    11,
    4.6,
    char3D.torsoDark,
    char3D.handColor || char3D.skinColor
  );

  // 4. Back & Front 3D Legs + Sneakers (heel-to-toe walking stride)
  const drawLeg = (hipX: number, liftY: number, swingX: number, isBack: boolean) => {
    const footX = hipX + swingX;
    const footY = 2.5 - liftY;
    const footTilt = pawn.isWalking ? -liftY * 0.06 : 0;
    ctx.save();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 7.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hipX, -6 - bodyBob);
    ctx.lineTo(footX, footY);
    ctx.stroke();

    ctx.strokeStyle = isBack ? '#0f172a' : char3D.pantsColor;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(hipX, -6 - bodyBob);
    ctx.lineTo(footX, footY);
    ctx.stroke();

    // 3D Sneaker with white sole highlight
    ctx.translate(footX + 2.2, footY + 1.5);
    ctx.rotate(footTilt);
    ctx.fillStyle = char3D.shoeColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 5.4, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0.3, 1.6, 4.5, 1.1, 0, 0, Math.PI);
    ctx.fill();
    ctx.restore();
  };

  drawLeg(-4.2, legLiftL, -strideX, true);
  drawLeg(4.2, legLiftR, strideX, false);

  // 5. 3D Sculpted Torso / Outfit
  ctx.save();
  const torsoGrad = ctx.createLinearGradient(-10, -21 - bodyBob, 11, -4 - bodyBob);
  torsoGrad.addColorStop(0, char3D.torsoLight);
  torsoGrad.addColorStop(0.65, char3D.torsoLight);
  torsoGrad.addColorStop(1, char3D.torsoDark);
  ctx.fillStyle = torsoGrad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.2;
  roundRect(ctx, -9.5, -21 - bodyBob, 19, 17, 7);
  ctx.fill();
  ctx.stroke();

  // Outfit accent stripe / belt / chest emblem
  ctx.fillStyle = char3D.accentColor;
  if (pawn.avatarId === 'ujang') {
    // Classic red-white Madura stripes
    ctx.fillRect(-8, -16 - bodyBob, 16, 3);
    ctx.fillRect(-8, -10 - bodyBob, 16, 3);
  } else if (pawn.avatarId === 'bima' || pawn.avatarId === 'jago') {
    // Belt / Cyber trim
    ctx.fillRect(-8.5, -8.5 - bodyBob, 17, 3.5);
  } else {
    // Center emblem / zipper highlight
    ctx.beginPath();
    ctx.arc(2, -13.5 - bodyBob, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 6. Front 3D Arm
  const frontArmAngle = pawn.isCelebrating
    ? -2.45
    : pawn.isClimbing
    ? -1.8 - Math.sin(phase) * 0.5
    : pawn.isWalking
    ? Math.sin(phase) * 0.9
    : -0.22;
  draw3DLimb(
    ctx,
    7.5,
    -16 - bodyBob,
    frontArmAngle,
    11,
    4.8,
    char3D.torsoLight,
    char3D.handColor || char3D.skinColor
  );

  ctx.restore(); // End facing flip

  // 7. True 3D Sculpted Toy Character Head (No circular photo cutout!)
  const headY = -36 - bodyBob;
  draw3DSculptedHead(ctx, char3D, pawn, headY, timeSec);

  ctx.restore(); // End pawn transform
}

function draw3DSculptedHead(
  ctx: CanvasRenderingContext2D,
  char3D: Character3DProfile,
  pawn: DrawnPawnData,
  headY: number,
  timeSec: number
) {
  const headR = 15.5;
  const dir = pawn.facing;

  ctx.save();
  ctx.translate(dir * (pawn.isWalking ? 1.5 : 0), headY);

  // Subtle neck with chin shadow
  ctx.fillStyle = char3D.skinShadow;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.8;
  ctx.fillRect(-3.6, headR - 3, 7.2, 5.5);

  // A. Back Hair / Ponytail / Space Buns / Caping Back Layer (respecting facing)
  ctx.save();
  ctx.scale(dir, 1);
  if (char3D.headStyle === 'rara') {
    // High glossy ponytail flowing backward
    const sway = Math.sin(timeSec * 6 + (pawn.isWalking ? 3 : 0)) * 2.5;
    const pGrad = ctx.createLinearGradient(-18, -12, -8, 12);
    pGrad.addColorStop(0, char3D.hairLight);
    pGrad.addColorStop(1, char3D.hairDark);
    ctx.fillStyle = pGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, -11);
    ctx.quadraticCurveTo(-24, -14 + sway, -22, 2 + sway);
    ctx.quadraticCurveTo(-18, 12 + sway, -12, 8 + sway);
    ctx.quadraticCurveTo(-15, -2, -8, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Golden hair streak in ponytail
    ctx.strokeStyle = char3D.hairHighlight || '#fbbf24';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-12, -9);
    ctx.quadraticCurveTo(-19, -5 + sway, -17, 6 + sway);
    ctx.stroke();
  } else if (char3D.headStyle === 'siti') {
    // Long back hair strands under bamboo caping
    ctx.fillStyle = char3D.hairDark;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-13, 0);
    ctx.lineTo(-17, 13);
    ctx.lineTo(-9, 11);
    ctx.moveTo(13, 0);
    ctx.lineTo(17, 13);
    ctx.lineTo(9, 11);
    ctx.fill();
    ctx.stroke();
  } else if (char3D.headStyle === 'nala') {
    // Double 3D Space Buns (odango)
    for (const bx of [-12, 12]) {
      const bunGrad = ctx.createRadialGradient(bx - 2, -17, 1, bx, -15, 8);
      bunGrad.addColorStop(0, char3D.hairHighlight || '#fb7185');
      bunGrad.addColorStop(0.55, char3D.hairLight);
      bunGrad.addColorStop(1, char3D.hairDark);
      ctx.fillStyle = bunGrad;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, -15, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (char3D.headStyle === 'bayu') {
    // Swept-back wind spikes
    ctx.fillStyle = char3D.hairDark;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-10, -10);
    ctx.lineTo(-22, -12);
    ctx.lineTo(-15, -4);
    ctx.lineTo(-22, 0);
    ctx.lineTo(-12, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // B. 3D Ears on both sides
  for (const ex of [-headR + 0.5, headR - 0.5]) {
    ctx.fillStyle = char3D.skinColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(ex, 1, 3.3, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // C. 3D Sculpted Spherical Face (warm Pixar-3D radial shading)
  const faceGrad = ctx.createRadialGradient(-4.5, -5, 2, 0, 1, headR * 1.15);
  faceGrad.addColorStop(0, char3D.skinLight);
  faceGrad.addColorStop(0.6, char3D.skinColor);
  faceGrad.addColorStop(1, char3D.skinShadow);
  ctx.fillStyle = faceGrad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, headR, headR * 0.96, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rosy 3D Cheek Blushes
  ctx.fillStyle = 'rgba(244, 63, 94, 0.25)';
  ctx.beginPath();
  ctx.ellipse(-7.5, 4.2, 3.6, 2.1, 0, 0, Math.PI * 2);
  ctx.ellipse(7.5, 4.2, 3.6, 2.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // D. Expressive 3D Eyes, Brows & Mouth
  const lookShift = dir * 1.1;
  const blinkPhase = Math.sin(timeSec * 1.4 + pawn.avatarId.charCodeAt(0) * 1.7);
  const isBlinking = blinkPhase > 0.965 && !pawn.isCelebrating;

  // Eyebrows
  ctx.strokeStyle = char3D.hairDark;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8.5, -4.5);
  ctx.quadraticCurveTo(-5.5, -6.2, -2.5, -4.8);
  ctx.moveTo(2.5, -4.8);
  ctx.quadraticCurveTo(5.5, -6.2, 8.5, -4.5);
  ctx.stroke();

  // Eyes (unless covered by Jago's dark sunglasses)
  if (char3D.headStyle === 'jago') {
    // Cool Golden Aviator Sunglasses
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.9;
    roundRect(ctx, -11.5, -3.5, 10, 7, 2.5);
    ctx.fill();
    ctx.stroke();
    roundRect(ctx, 1.5, -3.5, 10, 7, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-1.5, -1);
    ctx.lineTo(1.5, -1);
    ctx.stroke();
    // Glass shine
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-9.5, -2);
    ctx.lineTo(-6.5, 1.5);
    ctx.moveTo(3.5, -2);
    ctx.lineTo(6.5, 1.5);
    ctx.stroke();
  } else {
    for (const ex of [-5.2, 5.2]) {
      if (isBlinking) {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ex, 0.2, 3, 0.1, Math.PI - 0.1);
        ctx.stroke();
      } else {
        // Sclera
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(ex, 0, 3.6, 3.9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Colored Iris + Pupil
        ctx.fillStyle = char3D.eyeColor;
        ctx.beginPath();
        ctx.arc(ex + lookShift * 0.7, 0.3, 2.35, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(ex + lookShift * 0.75, 0.4, 1.25, 0, Math.PI * 2);
        ctx.fill();

        // Glossy eye sparkle
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex + lookShift * 0.4 - 0.8, -1.0, 0.95, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Translucent Cyan / Emerald Cyber Visor (Rara & Bima)
  if (char3D.headStyle === 'rara' || char3D.headStyle === 'bima') {
    const isBima = char3D.headStyle === 'bima';
    ctx.save();
    ctx.fillStyle = isBima ? 'rgba(16, 185, 129, 0.35)' : 'rgba(34, 211, 238, 0.38)';
    ctx.strokeStyle = isBima ? '#6ee7b7' : '#a5f3fc';
    ctx.lineWidth = 1.6;
    roundRect(ctx, -12, -3.8, 24, 7.6, 3.2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(-9, -2.6, 7, 1.4);
    ctx.restore();
  }

  // Cute Nose Dot & Cheerful Smile
  ctx.fillStyle = char3D.skinShadow;
  ctx.beginPath();
  ctx.arc(lookShift * 0.5, 3.5, 1.2, 0, Math.PI * 2);
  ctx.fill();

  if (pawn.isCelebrating || char3D.headStyle === 'koko' || char3D.headStyle === 'jaya' || char3D.headStyle === 'nala') {
    // Happy open smile
    ctx.fillStyle = '#7f1d1d';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(lookShift * 0.4, 6.2, 3.8, 0.05, Math.PI - 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(lookShift * 0.4 - 2.4, 6.4, 4.8, 1.2);
  } else {
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(lookShift * 0.4, 6.0, 3.6, 0.25, Math.PI - 0.25);
    ctx.stroke();
  }

  // E. Front Sculpted 3D Hair & Character Signature Headgear
  ctx.save();
  ctx.scale(dir, 1);

  if (char3D.headStyle === 'siti') {
    // 1. Cyber Neko Headphones (Purple Neon Cat Ears)
    for (const earX of [-11, 11]) {
      ctx.fillStyle = '#3b0764';
      ctx.strokeStyle = '#d8b4fe';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(earX - 5, -14);
      ctx.lineTo(earX + (earX < 0 ? -3 : 3), -24);
      ctx.lineTo(earX + 5, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f0abfc';
      ctx.beginPath();
      ctx.moveTo(earX - 2.5, -15);
      ctx.lineTo(earX + (earX < 0 ? -1.5 : 1.5), -21);
      ctx.lineTo(earX + 2.5, -15);
      ctx.closePath();
      ctx.fill();
    }
    // Headphone ear-cups
    for (const cupX of [-headR - 0.5, headR + 0.5]) {
      ctx.fillStyle = '#4c1d95';
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.8;
      roundRect(ctx, cupX - 3, -4, 6, 9, 2.5);
      ctx.fill();
      ctx.stroke();
    }
    // Conical Woven Bamboo Caping Hat
    const hatGrad = ctx.createLinearGradient(-18, -18, 18, -6);
    hatGrad.addColorStop(0, '#fde68a');
    hatGrad.addColorStop(0.55, '#d97706');
    hatGrad.addColorStop(1, '#78350f');
    ctx.fillStyle = hatGrad;
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-22, -6);
    ctx.lineTo(0, -21);
    ctx.lineTo(22, -6);
    ctx.quadraticCurveTo(0, -3, -22, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (char3D.headStyle === 'luna') {
    // Front bangs + Tall Magician Neon Top Hat
    drawSculptedHairCap(ctx, char3D.hairLight, char3D.hairDark, char3D.hairHighlight, 'swoop');
    // Hat cylinder
    const topHatGrad = ctx.createLinearGradient(-10, -29, 10, -11);
    topHatGrad.addColorStop(0, '#4c1d95');
    topHatGrad.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = topHatGrad;
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 1.8;
    roundRect(ctx, -10.5, -28, 21, 17, 3);
    ctx.fill();
    ctx.stroke();
    // Hat brim
    ctx.fillStyle = '#3b0764';
    ctx.beginPath();
    ctx.ellipse(0, -11, 18, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Neon Star Emblem on hat
    ctx.fillStyle = '#f0abfc';
    drawStar(ctx, 0, -20, 5, 4.6, 2.1);
    ctx.fill();
  } else if (char3D.headStyle === 'koko') {
    // Bangs + Orange/Green Visor Cap with Star
    drawSculptedHairCap(ctx, char3D.hairLight, char3D.hairDark, undefined, 'round');
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, -4, headR + 0.5, Math.PI + 0.25, -0.25);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Green cap visor bill
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.ellipse(2, -7.5, 16, 3.5, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    drawStar(ctx, 1, -13.5, 5, 3.6, 1.7);
    ctx.fill();
  } else if (char3D.headStyle === 'budi' || char3D.headStyle === 'ujang') {
    // Spiky hair + Iconic Red-White Headband + Tied Tails
    drawSculptedHairCap(ctx, char3D.hairLight, char3D.hairDark, undefined, 'spiky');
    // Tied ribbon knot on back of head
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-14, -7);
    ctx.lineTo(-21, -11);
    ctx.lineTo(-19, -5);
    ctx.lineTo(-22, -2);
    ctx.lineTo(-14, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Red & White Headband wrap
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    roundRect(ctx, -15.5, -10.5, 31, 3.4, 1.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, -15.2, -7.4, 30.4, 2.8, 1.2);
    ctx.fill();
    ctx.stroke();
  } else if (char3D.headStyle === 'bayu') {
    // Swept spiky hair + Orange Racing Goggles on forehead
    drawSculptedHairCap(ctx, char3D.hairLight, char3D.hairDark, undefined, 'spiky');
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    roundRect(ctx, -13, -12, 26, 6.2, 2.6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f97316';
    roundRect(ctx, -10.5, -11, 9, 4.2, 1.6);
    roundRect(ctx, 1.5, -11, 9, 4.2, 1.6);
    ctx.fill();
  } else if (char3D.headStyle === 'nala') {
    // Bangs + Rose-Gold Headphones + Star Sunglasses on Forehead
    drawSculptedHairCap(ctx, char3D.hairLight, char3D.hairDark, char3D.hairHighlight, 'swoop');
    // Headphone band
    ctx.strokeStyle = '#fda4af';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, -1, headR + 1.5, Math.PI + 0.35, -0.35);
    ctx.stroke();
    // Ear cups
    for (const cupX of [-headR - 0.5, headR + 0.5]) {
      ctx.fillStyle = '#fb7185';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      roundRect(ctx, cupX - 2.6, -3.5, 5.2, 8.5, 2.4);
      ctx.fill();
      ctx.stroke();
    }
    // Star sunglasses perched on forehead
    ctx.fillStyle = '#be185d';
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.4;
    drawStar(ctx, -5, -10.5, 5, 4.5, 2.4);
    ctx.fill();
    ctx.stroke();
    drawStar(ctx, 5, -10.5, 5, 4.5, 2.4);
    ctx.fill();
    ctx.stroke();
  } else if (char3D.headStyle === 'jago' || char3D.headStyle === 'bima' || char3D.headStyle === 'jaya') {
    drawSculptedHairCap(ctx, char3D.hairLight, char3D.hairDark, char3D.hairHighlight, 'spiky');
  } else {
    // Rara & Rama sculpted swoop hair
    drawSculptedHairCap(ctx, char3D.hairLight, char3D.hairDark, char3D.hairHighlight, 'swoop');
  }
  ctx.restore();

  // Golden Crown when celebrating victory at tile 100!
  if (pawn.isCelebrating) {
    const crownY = char3D.headStyle === 'luna' ? -30 : -headR - 4;
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-9.5, crownY + 2);
    ctx.lineTo(-11.5, crownY - 10);
    ctx.lineTo(-4, crownY - 4);
    ctx.lineTo(0, crownY - 12);
    ctx.lineTo(4, crownY - 4);
    ctx.lineTo(11.5, crownY - 10);
    ctx.lineTo(9.5, crownY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore(); // End head
}

function drawSculptedHairCap(
  ctx: CanvasRenderingContext2D,
  hairLight: string,
  hairDark: string,
  highlight: string | undefined,
  style: 'spiky' | 'swoop' | 'round'
) {
  const hGrad = ctx.createLinearGradient(-12, -24, 12, -6);
  hGrad.addColorStop(0, hairLight);
  hGrad.addColorStop(1, hairDark);

  ctx.fillStyle = hGrad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.beginPath();

  if (style === 'spiky') {
    ctx.moveTo(-15.5, -4);
    ctx.quadraticCurveTo(-17, -14, -12, -16);
    ctx.lineTo(-13, -22);
    ctx.lineTo(-6, -18.5);
    ctx.lineTo(-2, -25);
    ctx.lineTo(4, -19);
    ctx.lineTo(10, -23);
    ctx.lineTo(12, -15);
    ctx.quadraticCurveTo(17, -11, 15.5, -4);
    ctx.quadraticCurveTo(9, -10, 4, -8);
    ctx.lineTo(0, -5);
    ctx.lineTo(-3, -8.5);
    ctx.quadraticCurveTo(-9, -10, -15.5, -4);
  } else if (style === 'swoop') {
    ctx.moveTo(-15.5, -3);
    ctx.quadraticCurveTo(-17, -16, -6, -20);
    ctx.quadraticCurveTo(6, -23, 14, -14);
    ctx.quadraticCurveTo(17.5, -9, 15, -2);
    ctx.quadraticCurveTo(10, -9, 3, -7);
    ctx.quadraticCurveTo(-2, -11, -10, -7);
    ctx.quadraticCurveTo(-13, -6, -15.5, -3);
  } else {
    ctx.arc(0, -4, 15.8, Math.PI + 0.15, -0.15);
    ctx.quadraticCurveTo(6, -10, 0, -7);
    ctx.quadraticCurveTo(-8, -10, -15.5, -4);
  }

  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (highlight) {
    ctx.strokeStyle = highlight;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-2, -20);
    ctx.quadraticCurveTo(3, -15, 2, -9.5);
    ctx.stroke();
  }
}

function draw3DLimb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  length: number,
  thickness: number,
  sleeveColor: string,
  handColor: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineCap = 'round';

  // Dark silhouette outline
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = thickness + 3.2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, length);
  ctx.stroke();

  // Colored 3D arm
  ctx.strokeStyle = sleeveColor;
  ctx.lineWidth = thickness;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, length);
  ctx.stroke();

  // Hand / Glove sphere
  ctx.fillStyle = handColor;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, length + 1.5, thickness * 0.68, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawActiveStepPill(ctx: CanvasRenderingContext2D, pawn: DrawnPawnData) {
  if (!pawn.stepBadge) return;
  const x = Math.max(40, Math.min(960, pawn.x));
  const y = Math.max(24, pawn.y - pawn.z - 74);

  ctx.save();
  ctx.font = '900 14px system-ui, sans-serif';
  const text = `\u{1F463} ${pawn.stepBadge}`;
  const w = ctx.measureText(text).width + 16;
  const h = 24;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  roundRect(ctx, x - w / 2, y - h / 2, w, h, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

export function drawYouArrow(ctx: CanvasRenderingContext2D, pawn: DrawnPawnData, timeSec: number) {
  const bob = Math.sin(timeSec * 4.5) * 4.5;
  const baseX = Math.max(36, Math.min(964, pawn.x));
  const tipOffset = pawn.isCelebrating ? 82 : pawn.stepBadge ? 92 : 68;
  const tipY = Math.max(42, pawn.y - pawn.z - tipOffset + bob);

  ctx.save();
  ctx.shadowColor = 'rgba(16, 185, 129, 0.85)';
  ctx.shadowBlur = 10;

  // Crisp "YOU" Pill above arrow
  const pillW = 46;
  const pillH = 21;
  const pillY = tipY - 26;
  const pillGrad = ctx.createLinearGradient(baseX, pillY, baseX, pillY + pillH);
  pillGrad.addColorStop(0, '#34d399');
  pillGrad.addColorStop(1, '#059669');
  ctx.fillStyle = pillGrad;
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 2.2;
  roundRect(ctx, baseX - pillW / 2, pillY, pillW, pillH, 10.5);
  ctx.fill();
  ctx.stroke();

  // Downward Triangle Pointer Arrow aimed directly at player's character
  ctx.fillStyle = '#10b981';
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(baseX - 8, pillY + pillH - 1);
  ctx.lineTo(baseX + 8, pillY + pillH - 1);
  ctx.lineTo(baseX, tipY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // "YOU" Label Text
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#022c22';
  ctx.font = '900 12.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('YOU', baseX, pillY + pillH / 2 + 0.5);
  ctx.restore();
}

export function drawPawnChatBubble(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  message: string,
  nickname: string,
  accentColor: string,
  timeSec: number,
  boardWidth = 1000
) {
  ctx.save();
  ctx.font = '700 12px system-ui, -apple-system, sans-serif';

  // Word-wrap into at most 2 compact lines
  const maxContentW = 148;
  const words = message.trim().split(/\s+/);
  const lines: string[] = [];
  let curLine = '';
  for (const w of words) {
    const test = curLine ? `${curLine} ${w}` : w;
    if (ctx.measureText(test).width > maxContentW && curLine) {
      lines.push(curLine);
      curLine = w;
      if (lines.length >= 2) break;
    } else {
      curLine = test;
    }
  }
  if (lines.length < 2 && curLine) lines.push(curLine);
  if (lines.length === 2 && words.join(' ').length > lines.join(' ').length + 2) {
    lines[1] = `${lines[1].slice(0, 16)}...`;
  }

  let widest = ctx.measureText(nickname).width;
  lines.forEach((ln) => {
    widest = Math.max(widest, ctx.measureText(ln).width);
  });

  const padX = 12;
  const boxW = Math.max(82, Math.min(maxContentW + padX * 2, widest + padX * 2));
  const boxH = 22 + lines.length * 15;
  const bob = Math.sin(timeSec * 5.2) * 2.5;
  const clampedX = Math.max(boxW / 2 + 8, Math.min(boardWidth - boxW / 2 - 8, anchorX));
  const topY = Math.max(12, anchorY - boxH - 14 + bob);

  ctx.shadowColor = 'rgba(16, 26, 53, 0.72)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;

  ctx.fillStyle = 'rgba(16, 26, 53, 0.96)';
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.4;
  roundRect(ctx, clampedX - boxW / 2, topY, boxW, boxH, 12);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.stroke();

  // Pointer tail aimed at character
  const tailX = Math.max(clampedX - boxW / 2 + 14, Math.min(clampedX + boxW / 2 - 14, anchorX));
  ctx.fillStyle = 'rgba(16, 26, 53, 0.96)';
  ctx.beginPath();
  ctx.moveTo(tailX - 6, topY + boxH - 1);
  ctx.lineTo(tailX + 6, topY + boxH - 1);
  ctx.lineTo(tailX, topY + boxH + 8);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(tailX - 6, topY + boxH);
  ctx.lineTo(tailX, topY + boxH + 8);
  ctx.lineTo(tailX + 6, topY + boxH);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '900 9.5px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = accentColor;
  ctx.fillText(nickname, clampedX - boxW / 2 + padX, topY + 11, boxW - padX * 2);

  ctx.font = '700 11.5px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#F8FAFC';
  lines.forEach((ln, idx) => {
    ctx.fillText(ln, clampedX - boxW / 2 + padX, topY + 25 + idx * 14, boxW - padX * 2);
  });

  ctx.restore();
}

const PAWN_EMOTE_SPRITE_CACHE: Record<string, HTMLImageElement> = {};

export function getOrLoadEmoteSprite(emoteId: string): HTMLImageElement | null {
  if (typeof window === 'undefined') return null;
  if (!PAWN_EMOTE_SPRITE_CACHE[emoteId]) {
    const img = new Image();
    img.src = `/assets/emotes/${emoteId}.png`;
    PAWN_EMOTE_SPRITE_CACHE[emoteId] = img;
  }
  const cached = PAWN_EMOTE_SPRITE_CACHE[emoteId];
  return cached && cached.complete && cached.naturalWidth > 0 ? cached : null;
}

export function drawPawnEmoteBubble(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  emoteId: string,
  label: string,
  accentColor: string,
  timeSec: number,
  boardWidth = 1000
) {
  const emoteImg = getOrLoadEmoteSprite(emoteId);
  if (!emoteImg) return;

  ctx.save();
  const boxW = 68;
  const boxH = 66;
  const bob = Math.sin(timeSec * 6.5) * 3;
  const tilt = Math.sin(timeSec * 8) * 0.08;
  const clampedX = Math.max(boxW / 2 + 8, Math.min(boardWidth - boxW / 2 - 8, anchorX));
  const topY = Math.max(12, anchorY - boxH - 14 + bob);

  ctx.shadowColor = 'rgba(16, 26, 53, 0.78)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;

  ctx.fillStyle = 'rgba(16, 26, 53, 0.96)';
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.6;
  roundRect(ctx, clampedX - boxW / 2, topY, boxW, boxH, 14);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.stroke();

  // Pointer tail aimed directly at pawn head
  const tailX = Math.max(clampedX - boxW / 2 + 16, Math.min(clampedX + boxW / 2 - 16, anchorX));
  ctx.fillStyle = 'rgba(16, 26, 53, 0.96)';
  ctx.beginPath();
  ctx.moveTo(tailX - 6, topY + boxH - 1);
  ctx.lineTo(tailX + 6, topY + boxH - 1);
  ctx.lineTo(tailX, topY + boxH + 8);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(tailX - 6, topY + boxH);
  ctx.lineTo(tailX, topY + boxH + 8);
  ctx.lineTo(tailX + 6, topY + boxH);
  ctx.stroke();

  // Animated tilted sticker
  ctx.save();
  ctx.translate(clampedX, topY + 27);
  ctx.rotate(tilt);
  ctx.drawImage(emoteImg, -21, -21, 42, 42);
  ctx.restore();

  // Compact label pill inside bottom of bubble
  ctx.font = '900 9.5px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#FBBF24';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, clampedX, topY + boxH - 9, boxW - 10);

  ctx.restore();
}

export function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number
) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.lineTo(cx, cy - outerR);
  ctx.closePath();
}

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
