import { PAWN_COLORS } from '../shared/Character3DPawnRenderer';

export interface BuildingPalette {
  main: string;
  dark: string;
  light: string;
  glow: string;
}

export interface HouseTileRect {
  x: number;
  y: number;
  w: number;
  h: number;
  side: 'bottom' | 'left' | 'top' | 'right' | 'corner';
}

function hexAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const n = parseInt(full, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function drawStarShape(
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
  ctx.closePath();
}

export function drawIsoPrism(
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
  const lw = colors.lineWidth ?? 0.95;

  // Top Terrace / Roof Cap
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

  // Sunlit Corner Highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(rx - 0.4, topY + 0.5);
  ctx.lineTo(rx - 0.4, by - 0.5);
  ctx.stroke();
}

function drawIsoHipRoof(
  ctx: CanvasRenderingContext2D,
  bx: number,
  baseY: number,
  w: number,
  h: number,
  dx: number,
  dy: number,
  frontTop: string,
  frontBot: string,
  sideColor: string,
  overhang = 1.6
) {
  const lx = bx - w / 2 - overhang;
  const rx = bx + w / 2 + overhang;
  const apexX = bx + dx * 0.5;
  const apexY = baseY - h;

  const frontGrad = ctx.createLinearGradient(0, apexY, 0, baseY);
  frontGrad.addColorStop(0, frontTop);
  frontGrad.addColorStop(1, frontBot);
  ctx.fillStyle = frontGrad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.moveTo(lx, baseY);
  ctx.lineTo(rx, baseY);
  ctx.lineTo(apexX, apexY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = sideColor;
  ctx.beginPath();
  ctx.moveTo(rx, baseY);
  ctx.lineTo(rx + dx, baseY + dy);
  ctx.lineTo(apexX, apexY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawIsoDome(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  rx: number,
  ry: number,
  cTop: string,
  cMid: string,
  cBot: string
) {
  const g = ctx.createRadialGradient(cx - rx * 0.3, baseY - ry * 0.55, 1, cx, baseY - ry * 0.3, Math.max(rx, ry) * 1.15);
  g.addColorStop(0, cTop);
  g.addColorStop(0.55, cMid);
  g.addColorStop(1, cBot);
  ctx.fillStyle = g;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.ellipse(cx, baseY, rx, 3.2, 0, 0, Math.PI);
  ctx.ellipse(cx, baseY, rx, ry, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawFrontAndSideWindows(
  ctx: CanvasRenderingContext2D,
  bx: number,
  topY: number,
  w: number,
  dx: number,
  dy: number,
  cols: number,
  rows: number,
  rowGap: number,
  litA = '#FDE047',
  litB = '#BAE6FD'
) {
  const colSpan = w - 5;
  const colStep = cols > 1 ? colSpan / (cols - 1) : 0;
  for (let r = 0; r < rows; r++) {
    const wy = topY + 2.8 + r * rowGap;
    for (let c = 0; c < cols; c++) {
      const wx = cols === 1 ? bx - 1.4 : bx - colSpan / 2 + c * colStep - 1.3;
      ctx.fillStyle = (r + c) % 2 === 0 ? litA : litB;
      ctx.fillRect(wx, wy, 2.5, 2.7);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 0.45;
      ctx.strokeRect(wx, wy, 2.5, 2.7);
    }
  }

  const slope = dy / Math.max(1, dx);
  const rxEdge = bx + w / 2;
  const sideCols = dx >= 8 ? 2 : 1;
  for (let r = 0; r < rows; r++) {
    const wy = topY + 2.8 + r * rowGap;
    for (let sc = 0; sc < sideCols; sc++) {
      const sx1 = rxEdge + 1.8 + sc * 3.8;
      const sx2 = sx1 + 2.1;
      const y1 = wy + (sx1 - rxEdge) * slope;
      const y2 = wy + (sx2 - rxEdge) * slope;
      ctx.fillStyle = (r + sc) % 2 === 0 ? litA : litB;
      ctx.beginPath();
      ctx.moveTo(sx1, y1);
      ctx.lineTo(sx2, y2);
      ctx.lineTo(sx2, y2 + 2.4);
      ctx.lineTo(sx1, y1 + 2.4);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawGroundBaseShadow(ctx: CanvasRenderingContext2D, ownerPalette: BuildingPalette, radius = 23) {
  ctx.fillStyle = hexAlpha(ownerPalette.main, 0.28);
  ctx.beginPath();
  ctx.ellipse(2, 2, radius, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.beginPath();
  ctx.moveTo(-19, 2);
  ctx.lineTo(18, 2);
  ctx.lineTo(30, -5.5);
  ctx.lineTo(16, -9);
  ctx.lineTo(-11, -6);
  ctx.closePath();
  ctx.fill();
}

function drawSpireCrown(ctx: CanvasRenderingContext2D, x: number, y: number, h = 6.5) {
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - h);
  ctx.stroke();
  ctx.fillStyle = '#FACC15';
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 0.85;
  drawStarShape(ctx, x, y - h - 1, 5, 3.4, 1.6);
  ctx.fill();
  ctx.stroke();
}

/**
 * Draws bespoke regional 3D Architectural Hotel Models tailored to each of the 22 Nusantara city tiles!
 */
export function draw3DHotelModel(
  ctx: CanvasRenderingContext2D,
  tileIndex: number,
  bx: number,
  by: number,
  scale: number,
  ownerPalette: BuildingPalette
) {
  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(scale, scale);

  drawGroundBaseShadow(ctx, ownerPalette);

  // Common marble podium foundation
  drawIsoPrism(ctx, 0, 1, 35, 3.6, 10, -5.6, {
    frontTop: '#F8FAFC',
    frontBot: '#CBD5E1',
    sideTop: '#94A3B8',
    sideBot: '#64748B',
    roof: '#FFFBEB',
    lineWidth: 0.9,
  });

  switch (tileIndex) {
    // =========================================================================
    // BROWN: 1 Blok M (Modern Transit Mall) • 3 Pasar Baru (Batavia Heritage)
    // =========================================================================
    case 1: {
      // Blok M Plaza Hotel: twin-volume transit retail + sleek amber glass tower + skybridge
      drawIsoPrism(ctx, 0, -2.6, 33, 10, 9, -5, {
        frontTop: '#E2E8F0',
        frontBot: '#94A3B8',
        sideTop: '#64748B',
        sideBot: '#475569',
        roof: ownerPalette.main,
      });
      drawIsoPrism(ctx, -6, -12.6, 13, 24, 7.5, -4.3, {
        frontTop: '#FDBA74',
        frontBot: '#C2410C',
        sideTop: '#9A3412',
        sideBot: '#431407',
        roof: '#FDE047',
      });
      drawIsoPrism(ctx, 8, -12.6, 12, 30, 8, -4.6, {
        frontTop: '#FEF08A',
        frontBot: '#B45309',
        sideTop: '#78350F',
        sideBot: '#451A03',
        roof: '#38BDF8',
      });
      // Transit skybridge connecting both towers
      drawIsoPrism(ctx, 1, -24, 14, 4, 5, -2.8, {
        frontTop: '#7DD3FC',
        frontBot: '#0284C7',
        sideTop: '#0369A1',
        sideBot: '#075985',
        roof: '#E0F2FE',
      });
      drawFrontAndSideWindows(ctx, -6, -36, 13, 7.5, -4.3, 2, 4, 4.4);
      drawFrontAndSideWindows(ctx, 8, -42, 12, 8, -4.6, 2, 5, 4.4);
      drawSpireCrown(ctx, 11.5, -45, 5.5);
      break;
    }

    case 3: {
      // Pasar Baru (Batavia Heritage): wide neoclassical mansion, white triple arches & crimson pitched roof
      drawIsoPrism(ctx, 0, -2.6, 32, 22, 10.5, -6, {
        frontTop: '#FFFFFF',
        frontBot: '#F1F5F9',
        sideTop: '#CBD5E1',
        sideBot: '#94A3B8',
        roof: '#FFF7ED',
      });
      drawIsoHipRoof(ctx, 0, -24.6, 32, 12.5, 10.5, -6, '#FB7185', '#E11D48', '#881337', 2);
      // Stepped Dutch colonial front gable clock facade
      drawIsoPrism(ctx, 0, -24.6, 10, 9.5, 4, -2.4, {
        frontTop: '#FFFBEB',
        frontBot: '#FDE68A',
        sideTop: '#D97706',
        sideBot: '#92400E',
        roof: '#FACC15',
      });
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(0, -29.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      // White arcade arches on ground lobby
      ctx.fillStyle = '#0F172A';
      [-9, -3, 3, 9].forEach((ax) => {
        ctx.fillRect(ax - 1.4, -10.5, 2.8, 7.5);
      });
      drawFrontAndSideWindows(ctx, 0, -23, 30, 10.5, -6, 4, 2, 5.2, '#FEF08A', '#7DD3FC');
      break;
    }

    // =========================================================================
    // LIGHT BLUE: 6 Kemang (Rooftop Resort) • 8 Menteng (Mansion) • 9 Cikini (Planetarium)
    // =========================================================================
    case 6: {
      // Kemang Rooftop Resort: teak louvers, modern balconies + green rooftop pergola & pool deck
      drawIsoPrism(ctx, 0, -2.6, 30, 27, 10, -5.8, {
        frontTop: '#FFFBEB',
        frontBot: '#E2E8F0',
        sideTop: '#B45309',
        sideBot: '#78350F',
        roof: '#10B981',
      });
      // Rooftop teal pool strip + warm teak pergola
      drawIsoPrism(ctx, 0, -29.6, 20, 4.5, 7, -4, {
        frontTop: '#92400E',
        frontBot: '#78350F',
        sideTop: '#451A03',
        sideBot: '#290E02',
        roof: '#38BDF8',
      });
      // Green rooftop garden overhang trees
      ctx.fillStyle = '#22C55E';
      [-10, -5, 6, 11].forEach((tx) => {
        ctx.beginPath();
        ctx.arc(tx, -30.5, 2.8, 0, Math.PI * 2);
        ctx.fill();
      });
      drawFrontAndSideWindows(ctx, 0, -28, 29, 10, -5.8, 4, 4, 5.0, '#FDE047', '#38BDF8');
      break;
    }

    case 8: {
      // Menteng Colonial Mansion: white villa + 4 Ionic pillars + triangular Greek pediment + hipped copper roof
      drawIsoPrism(ctx, 0, -2.6, 33, 21, 10.5, -5.8, {
        frontTop: '#FFFFFF',
        frontBot: '#E2E8F0',
        sideTop: '#CBD5E1',
        sideBot: '#94A3B8',
        roof: '#166534',
      });
      drawIsoHipRoof(ctx, 0, -23.6, 33, 10, 10.5, -5.8, '#22C55E', '#15803D', '#14532D', 2);
      // Center Ionic portico & pediment
      ctx.fillStyle = '#FFFDF7';
      [-7.5, -2.5, 2.5, 7.5].forEach((px) => {
        ctx.fillRect(px - 1.1, -22.5, 2.2, 20);
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 0.6;
        ctx.strokeRect(px - 1.1, -22.5, 2.2, 20);
      });
      drawIsoHipRoof(ctx, 0, -22.5, 19, 6.8, 4, -2.3, '#FFFFFF', '#E2E8F0', '#94A3B8', 1);
      drawFrontAndSideWindows(ctx, 0, -21, 28, 10.5, -5.8, 3, 2, 6, '#FEF08A', '#86EFAC');
      break;
    }

    case 9: {
      // Cikini Planetarium & Arts: futuristic observatory dome next to cultural hotel tower
      drawIsoPrism(ctx, -7, -2.6, 17, 30, 8, -4.6, {
        frontTop: '#F8FAFC',
        frontBot: '#CBD5E1',
        sideTop: '#94A3B8',
        sideBot: '#475569',
        roof: ownerPalette.main,
      });
      drawFrontAndSideWindows(ctx, -7, -31, 17, 8, -4.6, 3, 4, 5.2, '#FDE047', '#38BDF8');
      // Right cylindrical base + gleaming Planetarium Dome
      drawIsoPrism(ctx, 9, -2.6, 15, 13, 6.5, -3.8, {
        frontTop: '#E0F2FE',
        frontBot: '#7DD3FC',
        sideTop: '#0284C7',
        sideBot: '#075985',
        roof: '#BAE6FD',
      });
      drawIsoDome(ctx, 11, -17.5, 10.5, 12.5, '#FFFFFF', '#38BDF8', '#1D4ED8');
      drawSpireCrown(ctx, 11, -30, 5.5);
      break;
    }

    // =========================================================================
    // PINK: 11 Dago (Highland Chalet) • 13 Braga (Art-Deco) • 14 Cihampelas (Skywalk)
    // =========================================================================
    case 11: {
      // Dago Highland Villa: grey mountain stone base + steep cedar A-frame chalet roof + chimney
      drawIsoPrism(ctx, 0, -2.6, 31, 16, 10, -5.8, {
        frontTop: '#E2E8F0',
        frontBot: '#64748B',
        sideTop: '#475569',
        sideBot: '#334155',
        roof: '#92400E',
      });
      // Brick mountain fireplace chimney
      drawIsoPrism(ctx, -10, -26, 4.5, 12, 3, -1.8, {
        frontTop: '#DC2626',
        frontBot: '#991B1B',
        sideTop: '#7F1D1D',
        sideBot: '#450A0A',
        roof: '#FDE68A',
      });
      // Steep chalet timber roof
      drawIsoHipRoof(ctx, 0, -18.6, 32, 22, 10, -5.8, '#F59E0B', '#B45309', '#78350F', 2.4);
      // Warm lodge veranda windows + A-frame loft glow
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.moveTo(-4, -22);
      ctx.lineTo(0, -32);
      ctx.lineTo(4, -22);
      ctx.closePath();
      ctx.fill();
      drawFrontAndSideWindows(ctx, 0, -17, 29, 10, -5.8, 3, 2, 5.2, '#FEF08A', '#FDBA74');
      break;
    }

    case 13: {
      // Jalan Braga Art-Deco Hotel: streamlined Savoy-Homann cream tiers + corner turret spire
      drawIsoPrism(ctx, 0, -2.6, 32, 16, 10, -5.8, {
        frontTop: '#FFFDF5',
        frontBot: '#FDE68A',
        sideTop: '#CBD5E1',
        sideBot: '#94A3B8',
        roof: ownerPalette.main,
      });
      // Art-Deco rounded stepped speed-band tower
      drawIsoPrism(ctx, 0, -18.6, 22, 17, 8, -4.6, {
        frontTop: '#FFFBEB',
        frontBot: '#FDE68A',
        sideTop: '#CBD5E1',
        sideBot: '#94A3B8',
        roof: '#F59E0B',
      });
      // Central Deco clock pylon spire
      drawIsoPrism(ctx, -1, -35.6, 9, 11, 4.5, -2.6, {
        frontTop: '#FEF08A',
        frontBot: '#D97706',
        sideTop: '#B45309',
        sideBot: '#78350F',
        roof: '#FFFBEB',
      });
      drawSpireCrown(ctx, 1, -47, 6);
      drawFrontAndSideWindows(ctx, 0, -34, 21, 8, -4.6, 3, 3, 4.5);
      drawFrontAndSideWindows(ctx, 0, -17, 30, 10, -5.8, 4, 2, 5.2);
      break;
    }

    case 14: {
      // Cihampelas Skywalk Plaza: vibrant colorful canopy terraces + sleek atrium mall hotel
      drawIsoPrism(ctx, 0, -2.6, 32, 28, 10, -5.6, {
        frontTop: '#F8FAFC',
        frontBot: '#E2E8F0',
        sideTop: '#CBD5E1',
        sideBot: '#64748B',
        roof: '#F472B6',
      });
      // Signature colorful skywalk awnings jutting across front levels
      ['#38BDF8', '#F472B6', '#FBBF24'].forEach((c, idx) => {
        ctx.fillStyle = c;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 0.7;
        ctx.fillRect(-17.5, -10.5 - idx * 7.5, 35, 3.2);
        ctx.strokeRect(-17.5, -10.5 - idx * 7.5, 35, 3.2);
      });
      drawIsoPrism(ctx, 0, -30.6, 17, 7.5, 6.5, -3.6, {
        frontTop: '#F472B6',
        frontBot: '#DB2777',
        sideTop: '#9D174D',
        sideBot: '#831843',
        roof: '#FBCFE8',
      });
      drawFrontAndSideWindows(ctx, 0, -29, 28, 10, -5.6, 4, 3, 7.4);
      break;
    }

    // =========================================================================
    // ORANGE (YOGYA): 16 Malioboro (Joglo) • 18 Prawirotaman • 19 Keraton (Royal Tajug)
    // =========================================================================
    case 16: {
      // Malioboro Joglo Hotel: carved Javanese teak columns + dramatic 2-tier Joglo pyramid roof
      drawIsoPrism(ctx, 0, -2.6, 31, 15, 10, -5.8, {
        frontTop: '#FFF7ED',
        frontBot: '#FDBA74',
        sideTop: '#9A3412',
        sideBot: '#7C2D12',
        roof: '#B45309',
      });
      // Four carved teak Pendopo pillars
      ctx.fillStyle = '#451A03';
      [-11, -4, 4, 11].forEach((px) => ctx.fillRect(px - 1, -17.5, 2, 15));
      // Lower wide Joglo roof skirt
      drawIsoHipRoof(ctx, 0, -17.6, 34, 9.5, 10.5, -6, '#D97706', '#9A3412', '#451A03', 2.4);
      // Upper steep Brunjung Joglo pyramid crown
      drawIsoHipRoof(ctx, 2, -26.5, 17, 13, 6.5, -3.6, '#F59E0B', '#B45309', '#78350F', 1.4);
      // Warm hanging Malioboro lanterns
      ctx.fillStyle = '#FACC15';
      [-8, 0, 8].forEach((lx) => {
        ctx.beginPath();
        ctx.arc(lx, -14.5, 1.7, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }

    case 18: {
      // Prawirotaman Artisan Villa: warm bohemian terracotta arches, pergola & colorful tiled courtyard
      drawIsoPrism(ctx, -6.5, -2.6, 17, 25, 7.5, -4.4, {
        frontTop: '#FFEDD5',
        frontBot: '#FB923C',
        sideTop: '#EA580C',
        sideBot: '#9A3412',
        roof: '#C2410C',
      });
      drawIsoPrism(ctx, 8.5, -2.6, 15, 19, 6.5, -3.8, {
        frontTop: '#FEF3C7',
        frontBot: '#F59E0B',
        sideTop: '#B45309',
        sideBot: '#78350F',
        roof: '#0D9488',
      });
      drawIsoHipRoof(ctx, -6.5, -27.6, 17, 9, 7.5, -4.4, '#FB7185', '#E11D48', '#881337', 1.8);
      drawFrontAndSideWindows(ctx, -6.5, -26, 16, 7.5, -4.4, 2, 3, 5.6);
      drawFrontAndSideWindows(ctx, 8.5, -20, 14, 6.5, -3.8, 2, 2, 5.6);
      break;
    }

    case 19: {
      // Keraton Grand Pavilion: Sultanate triple-tiered golden-trimmed royal Tajug palace roof!
      drawIsoPrism(ctx, 0, -2.6, 33, 15.5, 10.5, -5.8, {
        frontTop: '#FFFBEB',
        frontBot: '#FDE68A',
        sideTop: '#B45309',
        sideBot: '#78350F',
        roof: '#FACC15',
      });
      // Royal crimson & gold pillars
      ctx.fillStyle = '#991B1B';
      [-11.5, -5.5, 5.5, 11.5].forEach((px) => ctx.fillRect(px - 1, -18, 2, 15.5));
      // Tier 1, 2, 3 Tajug Royal Roofs
      drawIsoHipRoof(ctx, 0, -18.1, 34, 8, 10.5, -5.8, '#EF4444', '#991B1B', '#450A0A', 2.2);
      drawIsoHipRoof(ctx, 1.5, -25.2, 23, 7.5, 8, -4.4, '#F59E0B', '#B45309', '#78350F', 1.8);
      drawIsoHipRoof(ctx, 3, -32, 13, 9.5, 5, -2.8, '#FDE047', '#D97706', '#92400E', 1.2);
      drawSpireCrown(ctx, 5.5, -41.5, 6);
      break;
    }

    // =========================================================================
    // RED (SURABAYA): 21 Tunjungan (Clock) • 23 Pakuwon (Twin) • 24 Gubeng (Sail)
    // =========================================================================
    case 21: {
      // Tunjungan Heritage Clock Tower: red-gold colonial Surabaya hotel with clock belfry & copper spire
      drawIsoPrism(ctx, 0, -2.6, 32, 20, 10, -5.6, {
        frontTop: '#FFF1F2',
        frontBot: '#FECDD3',
        sideTop: '#E11D48',
        sideBot: '#881337',
        roof: '#F59E0B',
      });
      drawIsoPrism(ctx, 0, -22.6, 13, 18, 6.5, -3.8, {
        frontTop: '#FFFBEB',
        frontBot: '#FDE68A',
        sideTop: '#D97706',
        sideBot: '#78350F',
        roof: '#0D9488',
      });
      // Illuminated Clock Face
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, -33.5, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawIsoHipRoof(ctx, 0, -40.6, 13, 8.5, 6.5, -3.8, '#2DD4BF', '#0D9488', '#134E4A', 1.4);
      drawFrontAndSideWindows(ctx, 0, -21, 30, 10, -5.6, 4, 2, 5.8);
      break;
    }

    case 23: {
      // Pakuwon Twin Towers: Mall podium + symmetrical tall pearl-gold twin skyscrapers + skybridge
      drawIsoPrism(ctx, 0, -2.6, 34, 8.5, 10, -5.6, {
        frontTop: '#E2E8F0',
        frontBot: '#94A3B8',
        sideTop: '#64748B',
        sideBot: '#475569',
        roof: ownerPalette.main,
      });
      drawIsoPrism(ctx, -8.5, -11.1, 11.5, 31, 6, -3.5, {
        frontTop: '#FFFDF5',
        frontBot: '#CBD5E1',
        sideTop: '#94A3B8',
        sideBot: '#475569',
        roof: '#FBBF24',
      });
      drawIsoPrism(ctx, 8.5, -11.1, 11.5, 31, 6.5, -3.8, {
        frontTop: '#FFFDF5',
        frontBot: '#CBD5E1',
        sideTop: '#94A3B8',
        sideBot: '#475569',
        roof: '#FBBF24',
      });
      drawIsoPrism(ctx, 0, -26, 10, 3.5, 4.5, -2.5, {
        frontTop: '#38BDF8',
        frontBot: '#0284C7',
        sideTop: '#0369A1',
        sideBot: '#075985',
        roof: '#BAE6FD',
      });
      drawFrontAndSideWindows(ctx, -8.5, -40, 11, 6, -3.5, 2, 5, 4.8);
      drawFrontAndSideWindows(ctx, 8.5, -40, 11, 6.5, -3.8, 2, 5, 4.8);
      drawSpireCrown(ctx, -6, -42, 4.8);
      drawSpireCrown(ctx, 11, -42, 4.8);
      break;
    }

    case 24: {
      // Gubeng Raya Landmark: sleek silver-cyan stepped waterfront sail skyscraper
      drawIsoPrism(ctx, -3, -2.6, 25, 20, 9.5, -5.4, {
        frontTop: '#E0F2FE',
        frontBot: '#0284C7',
        sideTop: '#0369A1',
        sideBot: '#1E3A8A',
        roof: '#FDE047',
      });
      drawIsoPrism(ctx, 1, -22.6, 16, 18, 7.5, -4.2, {
        frontTop: '#F0F9FF',
        frontBot: '#38BDF8',
        sideTop: '#0284C7',
        sideBot: '#075985',
        roof: '#FACC15',
      });
      drawIsoHipRoof(ctx, 2, -40.6, 15, 10, 7.5, -4.2, '#FDE047', '#D97706', '#92400E', 1);
      drawSpireCrown(ctx, 5, -50.6, 5.5);
      drawFrontAndSideWindows(ctx, -3, -21, 23, 9.5, -5.4, 4, 3, 5.2, '#FEF08A', '#E0F2FE');
      drawFrontAndSideWindows(ctx, 1, -39, 14, 7.5, -4.2, 2, 3, 4.8, '#FEF08A', '#FFFFFF');
      break;
    }

    // =========================================================================
    // YELLOW (BALI): 26 Seminyak (Beach Club) • 27 Canggu (Bamboo) • 29 Ubud (Meru)
    // =========================================================================
    case 26: {
      // Seminyak Beach Club: teak pavilion + alang thatch roof + glowing turquoise pool terrace + parasol
      // Foreground turquoise infinity pool deck
      drawIsoPrism(ctx, -2, -2.6, 26, 4.5, 9, -5, {
        frontTop: '#06B6D4',
        frontBot: '#0E7490',
        sideTop: '#155E75',
        sideBot: '#164E63',
        roof: '#22D3EE',
      });
      drawIsoPrism(ctx, 3, -7.1, 24, 17, 8, -4.6, {
        frontTop: '#FFFBEB',
        frontBot: '#FDE68A',
        sideTop: '#B45309',
        sideBot: '#78350F',
        roof: '#F59E0B',
      });
      drawIsoHipRoof(ctx, 3, -24.1, 26, 12.5, 8, -4.6, '#F59E0B', '#92400E', '#451A03', 2.4);
      // Striped beach parasol on front pool deck
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-12, -7);
      ctx.lineTo(-12, -16);
      ctx.stroke();
      drawIsoHipRoof(ctx, -12, -15, 9, 4.2, 1.5, -0.8, '#FB7185', '#E11D48', '#9F1239', 0.4);
      drawFrontAndSideWindows(ctx, 3, -22, 21, 8, -4.6, 3, 2, 5.5);
      break;
    }

    case 27: {
      // Canggu Sunset Eco Villa: twin soaring bamboo & teak A-frame cathedral roofs on surf deck
      drawIsoPrism(ctx, 0, -2.6, 33, 10, 9.5, -5.4, {
        frontTop: '#FDE68A',
        frontBot: '#B45309',
        sideTop: '#92400E',
        sideBot: '#451A03',
        roof: '#F59E0B',
      });
      drawIsoHipRoof(ctx, -7, -12.6, 16, 23, 7, -4, '#FBBF24', '#B45309', '#78350F', 1.6);
      drawIsoHipRoof(ctx, 8, -12.6, 17, 27, 7.5, -4.3, '#FDE047', '#D97706', '#78350F', 1.6);
      // Warm sunset glass triangle inserts
      ctx.fillStyle = '#FB923C';
      ctx.beginPath();
      ctx.moveTo(-10, -14);
      ctx.lineTo(-5, -27);
      ctx.lineTo(0, -14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.moveTo(4, -14);
      ctx.lineTo(10, -30);
      ctx.lineTo(15, -14);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 29: {
      // Ubud Puri Sanctuary: Balinese sandstone sanctuary + 3-tier Meru pagoda roof!
      drawIsoPrism(ctx, 0, -2.6, 29, 14, 9.5, -5.4, {
        frontTop: '#FEF3C7',
        frontBot: '#D97706',
        sideTop: '#92400E',
        sideBot: '#451A03',
        roof: '#334155',
      });
      // Balinese Candi Bentar split gate pillars in front
      ctx.fillStyle = '#B45309';
      ctx.fillRect(-13, -15, 3, 12.5);
      ctx.fillRect(10, -15, 3, 12.5);
      // 3 stacked black Ijuk Meru pagoda tiers!
      drawIsoHipRoof(ctx, 0, -16.6, 30, 7.5, 9.5, -5.4, '#475569', '#1E293B', '#0F172A', 2.4);
      drawIsoHipRoof(ctx, 1.5, -23.5, 21, 7.5, 7, -4, '#475569', '#1E293B', '#0F172A', 2);
      drawIsoHipRoof(ctx, 3, -30.5, 13, 9.5, 5, -2.8, '#64748B', '#1E293B', '#0F172A', 1.5);
      drawSpireCrown(ctx, 5.5, -40, 6);
      break;
    }

    // =========================================================================
    // GREEN (BISNIS JAKARTA): 31 Kuningan • 32 Senopati • 34 SCBD Twin Diagonal
    // =========================================================================
    case 31: {
      // Mega Kuningan Towers: sapphire curtain-wall skyscraper with beveled diagonal glass top
      drawIsoPrism(ctx, 0, -2.6, 26, 35, 10, -5.8, {
        frontTop: '#38BDF8',
        frontBot: '#1E3A8A',
        sideTop: '#1D4ED8',
        sideBot: '#0F172A',
        roof: '#7DD3FC',
      });
      // Angled sleek diagonal crown fin
      drawIsoHipRoof(ctx, 0, -37.6, 26, 12, 10, -5.8, '#BAE6FD', '#0284C7', '#1E3A8A', 0.4);
      drawSpireCrown(ctx, 5, -49.6, 6.5);
      drawFrontAndSideWindows(ctx, 0, -35, 24, 10, -5.8, 4, 5, 5.2, '#FDE047', '#E0F2FE');
      break;
    }

    case 32: {
      // Senopati Atelier Hotel: black-gold Parisian Mansard boutique skyscraper
      drawIsoPrism(ctx, 0, -2.6, 28, 30, 10, -5.6, {
        frontTop: '#FFFDF5',
        frontBot: '#E2E8F0',
        sideTop: '#475569',
        sideBot: '#1E293B',
        roof: '#0F172A',
      });
      // Gold horizontal cornice + dark slate French Mansard roof
      drawIsoPrism(ctx, 0, -32.6, 29, 2.5, 10.5, -5.8, {
        frontTop: '#FDE047',
        frontBot: '#D97706',
        sideTop: '#B45309',
        sideBot: '#78350F',
        roof: '#FEF9C3',
      });
      drawIsoHipRoof(ctx, 0, -35.1, 27, 10, 9.5, -5.4, '#334155', '#0F172A', '#020617', 0.8);
      drawSpireCrown(ctx, 4.5, -45.1, 5.5);
      drawFrontAndSideWindows(ctx, 0, -30, 25, 10, -5.6, 3, 5, 4.8, '#FACC15', '#CBD5E1');
      break;
    }

    case 34: {
      // SCBD Twin Financial Towers: futuristic twin cyan-silver skyscrapers with mid-air golden skydeck
      drawIsoPrism(ctx, -8.5, -2.6, 12.5, 38, 6.5, -3.8, {
        frontTop: '#7DD3FC',
        frontBot: '#0369A1',
        sideTop: '#1E40AF',
        sideBot: '#0F172A',
        roof: '#E0F2FE',
      });
      drawIsoPrism(ctx, 8.5, -2.6, 12.5, 40, 7, -4, {
        frontTop: '#A7F3D0',
        frontBot: '#0F766E',
        sideTop: '#115E59',
        sideBot: '#042F2E',
        roof: '#ECFDF5',
      });
      // Mid-air golden executive skydeck
      drawIsoPrism(ctx, 0, -23, 12, 4.2, 5, -2.8, {
        frontTop: '#FDE047',
        frontBot: '#D97706',
        sideTop: '#B45309',
        sideBot: '#78350F',
        roof: '#FEF08A',
      });
      drawFrontAndSideWindows(ctx, -8.5, -38, 11.5, 6.5, -3.8, 2, 6, 5.2);
      drawFrontAndSideWindows(ctx, 8.5, -40, 11.5, 7, -4, 2, 6, 5.4);
      drawSpireCrown(ctx, -5, -42, 5.5);
      drawSpireCrown(ctx, 12, -44, 5.5);
      break;
    }

    // =========================================================================
    // DARK BLUE (ELITE): 37 Pondok Indah (Grand Estate) • 39 Bundaran HI (Welcome Tower)
    // =========================================================================
    case 37: {
      // Pondok Indah Grand Estate: palatial white neoclassical palace mansion with central turquoise dome!
      drawIsoPrism(ctx, -10.5, -2.6, 10, 18, 6, -3.4, {
        frontTop: '#FFFFFF',
        frontBot: '#E2E8F0',
        sideTop: '#CBD5E1',
        sideBot: '#94A3B8',
        roof: '#16A34A',
      });
      drawIsoPrism(ctx, 10.5, -2.6, 10, 18, 6.5, -3.8, {
        frontTop: '#FFFFFF',
        frontBot: '#E2E8F0',
        sideTop: '#94A3B8',
        sideBot: '#64748B',
        roof: '#16A34A',
      });
      drawIsoPrism(ctx, 0, -2.6, 18, 25, 8.5, -4.8, {
        frontTop: '#FFFFFF',
        frontBot: '#F1F5F9',
        sideTop: '#CBD5E1',
        sideBot: '#64748B',
        roof: '#FACC15',
      });
      drawIsoDome(ctx, 3, -28, 8.5, 11, '#A5F3FC', '#0EA5E9', '#1E3A8A');
      drawSpireCrown(ctx, 3, -39, 5.5);
      drawFrontAndSideWindows(ctx, 0, -25, 16, 8.5, -4.8, 3, 3, 5.5, '#FDE047', '#BAE6FD');
      break;
    }

    case 39:
    default: {
      // Bundaran HI Grand Tower: iconic white tiered crescent Hotel Indonesia + Welcome Monument Fountain!
      drawIsoPrism(ctx, -11, -2.6, 10, 21, 6, -3.5, {
        frontTop: '#FFFFFF',
        frontBot: '#CBD5E1',
        sideTop: '#94A3B8',
        sideBot: '#64748B',
        roof: ownerPalette.main,
      });
      drawIsoPrism(ctx, 11, -2.6, 10, 21, 6.5, -3.8, {
        frontTop: '#FFFFFF',
        frontBot: '#CBD5E1',
        sideTop: '#94A3B8',
        sideBot: '#64748B',
        roof: ownerPalette.main,
      });
      drawIsoPrism(ctx, 0, -2.6, 19, 36, 9, -5.2, {
        frontTop: '#FFFFFF',
        frontBot: '#E2E8F0',
        sideTop: '#BAE6FD',
        sideBot: '#0284C7',
        roof: '#FDE047',
      });
      drawFrontAndSideWindows(ctx, 0, -36, 17, 9, -5.2, 3, 6, 4.8, '#FDE047', '#38BDF8');
      drawSpireCrown(ctx, 4.5, -40, 7);

      // Iconic Foreground Bundaran HI Turquoise Fountain & Golden Monumen Selamat Datang!
      ctx.fillStyle = '#06B6D4';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(-2, 1.5, 9.5, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-3.2, -7.5, 2.4, 9);
      ctx.beginPath();
      ctx.arc(-2, -9, 2.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

/**
 * Draws crisp 3D isometric miniature houses (1..4) along the city color band.
 */
export function draw3DOwnerHouses(
  ctx: CanvasRenderingContext2D,
  r: HouseTileRect,
  houses: number,
  bandThickness: number,
  ownerPalette: BuildingPalette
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

    // 3. Front Sunlit Stucco Wall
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

    // 5. Brick Chimney on Back Roof Slope
    ctx.fillStyle = '#B45309';
    ctx.fillRect(1.5, -h - 6.8, 2.5, 4.2);
    ctx.strokeRect(1.5, -h - 6.8, 2.5, 4.2);
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(1.1, -h - 7.4, 3.3, 1.1);

    // 6. 3D Pitched Gable Roof in Owner Palette
    const apexY = -h - 5.8;
    const eaveY = -h + 0.6;

    ctx.fillStyle = '#FEF3C7';
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h);
    ctx.lineTo(0, apexY + 1);
    ctx.lineTo(w / 2, -h);
    ctx.closePath();
    ctx.fill();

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

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(0, apexY);
    ctx.lineTo(dx, apexY + dy);
    ctx.stroke();

    // 7. Timber Door & Illuminated Windows
    ctx.fillStyle = '#7C2D12';
    ctx.fillRect(-1.4, -4.6, 2.8, 4.6);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(0.6, -2.5, 0.6, 0.6);

    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(-4.1, -6.2, 2.1, 2.3);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 0.45;
    ctx.strokeRect(-4.1, -6.2, 2.1, 2.3);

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

export const DEFAULT_HOUSE_PALETTE: BuildingPalette = PAWN_COLORS.green;
