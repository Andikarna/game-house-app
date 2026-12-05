'use client';

import React, { useEffect, useRef } from 'react';
import { MonopolyColor } from '@gamehouse/shared';
import { draw3DHotelModel, DEFAULT_HOUSE_PALETTE } from './monopoly3DBuildings';
import { getMonopolyPlayerPalette } from './monopolyTheme';

interface Monopoly3DBuildingPreviewProps {
  tileIndex: number;
  ownerColor?: MonopolyColor | string | null;
  className?: string;
}

export const Monopoly3DBuildingPreview: React.FC<Monopoly3DBuildingPreviewProps> = ({
  tileIndex,
  ownerColor,
  className = 'w-14 h-14',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 140;
    if (canvas.width !== size || canvas.height !== size) {
      canvas.width = size;
      canvas.height = size;
    }

    ctx.clearRect(0, 0, size, size);

    // Subtle radial podium spotlight behind the 3D hotel model
    const bg = ctx.createRadialGradient(size * 0.5, size * 0.55, 8, size * 0.5, size * 0.55, size * 0.5);
    bg.addColorStop(0, 'rgba(251, 191, 36, 0.22)');
    bg.addColorStop(0.6, 'rgba(32, 50, 80, 0.45)');
    bg.addColorStop(1, 'rgba(16, 26, 53, 0)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    const pal = ownerColor ? getMonopolyPlayerPalette(ownerColor) : null;
    const buildingPalette = pal
      ? { main: pal.hex, dark: pal.dark, light: pal.light, glow: pal.glow }
      : DEFAULT_HOUSE_PALETTE;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    draw3DHotelModel(ctx, tileIndex, 64, 114, 1.82, buildingPalette);
    ctx.restore();
  }, [tileIndex, ownerColor]);

  return (
    <canvas
      ref={canvasRef}
      className={`block object-contain ${className}`}
      aria-label={`Model Hotel 3D petak ${tileIndex}`}
    />
  );
};
