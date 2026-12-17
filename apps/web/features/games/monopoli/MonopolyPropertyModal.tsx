'use client';

import React from 'react';
import {
  MonopolyGameState,
  MonopolyColorGroup,
  MONOPOLY_BOARD_TILES,
  MONOPOLY_GROUP_META,
  MONOPOLY_PLAYER_COLOR_META,
  formatRupiah,
  normalizeAvatarId,
} from '@gamehouse/shared';
import { Modal } from '../../../components/ui/Modal';
import { ClimberAvatarIcon } from '../../../components/ui/AvatarSelector';
import { Home, Building2, Landmark, ArrowDownCircle, Crown, Sparkles, MapPin, Info, ShieldCheck } from 'lucide-react';
import { getMonopolyTileMedia, getMonopolyBuildingArt } from './monopolyTileMedia';
import { MONOPOLY_THEME } from './monopolyTheme';
import { Monopoly3DBuildingPreview } from './Monopoly3DBuildingPreview';

interface MonopolyTileInspectorProps {
  tileIndex: number | null;
  gameState: MonopolyGameState;
  myPlayerId: string;
  isMyTurn: boolean;
  onClose: () => void;
  onAction: (payload: any) => void;
}

function canBuildOnLandedTile(
  gameState: MonopolyGameState,
  myPlayerId: string,
  tileIndex: number
): boolean {
  const myPlayer = gameState.players[myPlayerId];
  if (!myPlayer || !myPlayer.hasPassedStart || myPlayer.position !== tileIndex) {
    return false;
  }
  if (gameState.phase === 'build_decision' || gameState.phase === 'turn_end') {
    return true;
  }
  return Boolean(
    gameState.phase === 'roll' &&
      !myPlayer.inJail &&
      gameState.pendingExtraRoll &&
      gameState.lastMove &&
      gameState.lastMove.playerId === myPlayerId &&
      gameState.lastMove.toTile === tileIndex &&
      gameState.lastMove.walkPath.length > 0
  );
}

export const MonopolyTileInspectorModal: React.FC<MonopolyTileInspectorProps> = ({
  tileIndex,
  gameState,
  myPlayerId,
  isMyTurn,
  onClose,
  onAction,
}) => {
  if (tileIndex === null) return null;
  const tile = MONOPOLY_BOARD_TILES[tileIndex];
  if (!tile) return null;

  const prop = gameState.properties[tileIndex];
  const owner = prop?.ownerId ? gameState.players[prop.ownerId] : null;
  const myPlayer = gameState.players[myPlayerId];
  const isOwner = Boolean(prop && prop.ownerId === myPlayerId);
  const canManage =
    isOwner &&
    isMyTurn &&
    (gameState.phase === 'build_decision' ||
      gameState.phase === 'turn_end' ||
      gameState.phase === 'roll' ||
      gameState.phase === 'debt_resolution');
  const groupMeta = tile.group ? MONOPOLY_GROUP_META[tile.group] : null;

  const ownerOwnsFullGroup = Boolean(
    owner &&
      tile.group &&
      MONOPOLY_GROUP_META[tile.group].tileIndices.every((idx) => gameState.properties[idx]?.ownerId === owner.playerId)
  );
  const isOwnableWithBuild = Boolean(tile.type === 'property' && tile.houseCost);
  const canBuildHere = Boolean(
    isOwner &&
      isMyTurn &&
      canBuildOnLandedTile(gameState, myPlayerId, tileIndex)
  );

  const canBuildHouse = Boolean(
    canBuildHere &&
      isOwnableWithBuild &&
      prop &&
      !prop.isMortgaged &&
      prop.houses < 4 &&
      tile.houseCost &&
      myPlayer &&
      myPlayer.cash >= tile.houseCost &&
      gameState.availableHouses > 0
  );
  const canUpgradeHotel = Boolean(
    canBuildHere &&
      isOwnableWithBuild &&
      prop &&
      !prop.isMortgaged &&
      prop.houses === 4 &&
      !gameState.builtTilesThisTurn?.includes(tileIndex) &&
      tile.houseCost &&
      myPlayer &&
      myPlayer.cash >= tile.houseCost &&
      gameState.availableHotels > 0
  );

  // Compute live rent paid if another player lands here right now
  const liveVisitorRentInfo = (() => {
    if (tile.type !== 'property' && tile.type !== 'railroad' && tile.type !== 'utility') {
      return null;
    }
    if (prop?.isMortgaged) {
      return { amountLabel: 'Rp 0 (Gratis)', note: 'Sedang Digadaikan — Bebas Sewa', isMuted: true };
    }
    if (tile.type === 'property' && tile.rent) {
      const houses = prop?.houses ?? 0;
      if (houses === 5) {
        return { amountLabel: formatRupiah(tile.rent[5]), note: 'Tarif Hotel Mewah 3D Aktif', isMuted: false };
      }
      if (houses > 0) {
        return { amountLabel: formatRupiah(tile.rent[houses]), note: `Tarif ${houses} Rumah Aktif`, isMuted: false };
      }
      if (owner && ownerOwnsFullGroup) {
        return { amountLabel: formatRupiah(tile.rent[0] * 2), note: 'Tarif 1 Set Warna Lengkap (2×)', isMuted: false };
      }
      return {
        amountLabel: formatRupiah(tile.rent[0]),
        note: owner ? 'Tarif Dasar Tanah Kosong' : 'Tarif Dasar (Setelah Dibeli)',
        isMuted: !owner,
      };
    }
    if (tile.type === 'railroad') {
      const cnt = owner
        ? [5, 15, 25, 35].filter(
            (idx) => gameState.properties[idx]?.ownerId === owner.playerId && !gameState.properties[idx]?.isMortgaged
          ).length
        : 1;
      const amt = 25_000 * Math.pow(2, Math.max(0, cnt - 1));
      return {
        amountLabel: formatRupiah(amt),
        note: owner ? `Pemilik punya ${cnt} Stasiun` : 'Tarif Dasar 1 Stasiun (Setelah Dibeli)',
        isMuted: !owner,
      };
    }
    const utilCnt = owner
      ? [12, 28].filter(
          (idx) => gameState.properties[idx]?.ownerId === owner.playerId && !gameState.properties[idx]?.isMortgaged
        ).length
      : 1;
    return {
      amountLabel: utilCnt >= 2 ? '10 × Angka Dadu (× Rp 1.000)' : '4 × Angka Dadu (× Rp 1.000)',
      note: owner ? `Pemilik punya ${utilCnt} Utilitas (Contoh dadu 7 = ${formatRupiah(utilCnt >= 2 ? 70_000 : 28_000)})` : 'Tarif Dasar 1 Utilitas (Setelah Dibeli)',
      isMuted: !owner,
    };
  })();

  const canSell = Boolean(canManage && isOwnableWithBuild && prop && prop.houses > 0);
  const canSellProperty = Boolean(canManage && prop && prop.ownerId === myPlayerId);
  const sellPropertyValue = (() => {
    if (!prop || !tile.price) return 0;
    const houseRefund = prop.houses > 0 && tile.houseCost ? prop.houses * Math.floor(tile.houseCost / 2) : 0;
    const baseSale = Math.floor(tile.price * 0.75);
    const landRefund = prop.isMortgaged ? Math.max(0, baseSale - (tile.mortgageValue || 0)) : baseSale;
    return houseRefund + landRefund;
  })();
  const canMortgage = Boolean(canManage && prop && !prop.isMortgaged && prop.houses === 0);
  const unmortgageCost = tile.mortgageValue ? Math.ceil(tile.mortgageValue * 1.1) : 0;
  const canUnmortgage =
    canManage &&
    gameState.phase !== 'debt_resolution' &&
    prop &&
    prop.isMortgaged &&
    Boolean(myPlayer && myPlayer.cash >= unmortgageCost);

  const activeTier = prop?.houses ?? 0;
  const media = getMonopolyTileMedia(tile.index);
  const buildingArt = getMonopolyBuildingArt(tile.index);

  return (
    <Modal isOpen={tileIndex !== null} onClose={onClose} title="📜 Detail Kota & Sertifikat Properti">
      <div className="space-y-3 pb-1">
        {/* Luxury Title Deed Certificate Card with Real Landmark Photo */}
        <div className="rounded-2xl overflow-hidden border-2 border-[#385276] bg-gradient-to-b from-[#203250] to-[#17243D] shadow-2xl">
          {/* Colored Group Accent Bar */}
          <div
            className="h-2 w-full"
            style={{
              background: groupMeta
                ? `linear-gradient(90deg, ${groupMeta.hex}, ${groupMeta.border})`
                : tile.type === 'railroad'
                ? 'linear-gradient(90deg, #64748b, #1e293b)'
                : tile.type === 'utility'
                ? 'linear-gradient(90deg, #eab308, #854d0e)'
                : 'linear-gradient(90deg, #10b981, #047857)',
            }}
          />

          {/* Top Real City / Tile Hero Photo */}
          <div className="relative h-36 sm:h-40 w-full overflow-hidden border-b border-white/15 bg-slate-900">
            <img
              src={media.photo}
              alt={tile.name}
              className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/55 to-black/25" />

            {/* Top Badges */}
            <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
              <span
                className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider text-white border border-white/25 shadow-lg backdrop-blur-md"
                style={{
                  backgroundColor: groupMeta ? `${groupMeta.hex}dd` : 'rgba(15, 23, 42, 0.85)',
                }}
              >
                {groupMeta
                  ? `Kompleks ${groupMeta.label}`
                  : tile.type === 'railroad'
                  ? 'Stasiun Kereta Api'
                  : tile.type === 'utility'
                  ? 'Utilitas Publik'
                  : 'Petak Papan Nusantara'}
              </span>

              <span className="w-9 h-9 rounded-xl bg-slate-950/80 border border-white/20 backdrop-blur-md flex items-center justify-center text-xl shadow-lg">
                {tile.cityBadge || '🏛️'}
              </span>
            </div>

            {/* Bottom Title Overlay */}
            <div className="absolute bottom-3 left-3.5 right-3.5">
              <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
                {tile.name}
              </h3>
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-200 drop-shadow mt-0.5">
                <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">{media.locationLabel}</span>
              </div>
            </div>
          </div>

          <div className="p-3.5 space-y-3">
            {/* Real Location Trivia / Description */}
            <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-slate-900/75 border border-slate-800/90 text-[11px] text-slate-300 leading-relaxed">
              <Info className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <span>{media.description}</span>
            </div>

            {/* Bespoke Level-5 Hotel Preview (City Property Tiles Only — live 3D canvas matching board model) */}
            {tile.type === 'property' && buildingArt && (
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-gradient-to-r from-amber-950/35 via-slate-900/90 to-slate-900/90 border border-amber-500/30">
                <div className="w-16 h-16 rounded-xl bg-[#0F1B33] border border-amber-400/35 p-0.5 flex items-center justify-center shrink-0 overflow-hidden shadow-inner">
                  <Monopoly3DBuildingPreview
                    tileIndex={tile.index}
                    ownerColor={owner?.color}
                    className="w-full h-full"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/30">
                      Hotel 3D Ikonik Lv.5
                    </span>
                    {activeTier === 5 && (
                      <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 flex items-center gap-0.5">
                        <ShieldCheck className="w-2.5 h-2.5" /> Kebal Akuisisi
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-black text-white truncate mt-1">{buildingArt.label}</p>
                  <p className="text-[10px] text-slate-400">
                    {activeTier === 5
                      ? 'Hotel 3D sudah berdiri megah! Tidak bisa diambil alih lawan.'
                      : `Model arsitektur Hotel 3D eksklusif ${tile.shortName}.`}
                  </p>
                </div>
              </div>
            )}

            {/* Non-City Tile Rule Notice (Railroads & Utilities cannot build houses or be acquired) */}
            {(tile.type === 'railroad' || tile.type === 'utility') && (
              <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-400/35 text-[11px] font-semibold text-emerald-200">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  Lahan Non-Kota: Tidak dapat dibangun rumah/hotel dan <strong>kebal dari pengambilalihan lawan</strong>.
                </span>
              </div>
            )}

            {/* Ownership & Price Header */}
            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 min-w-0">
                {owner ? (
                  <>
                    <ClimberAvatarIcon avatar={normalizeAvatarId(owner.avatar)} size={28} />
                    <div className="min-w-0">
                      <span className="text-[9px] font-bold uppercase text-slate-400 block">Pemilik Sah</span>
                      <span className="text-xs font-black text-white truncate block">
                        {owner.nickname}{' '}
                        {prop?.isMortgaged && <span className="text-rose-400">(DIGADAI)</span>}
                      </span>
                    </div>
                  </>
                ) : (
                  <div>
                    <span className="text-[9px] font-bold uppercase text-slate-400 block">Status Lahan</span>
                    <span className="text-xs font-black text-emerald-300">
                      {tile.price ? 'Tersedia Dibeli' : 'Petak Umum'}
                    </span>
                  </div>
                )}
              </div>

              {tile.price && (
                <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col justify-center text-right">
                  <span className="text-[9px] font-bold uppercase text-slate-400 block">Harga Sertifikat</span>
                  <span className="text-sm font-black text-amber-300">{formatRupiah(tile.price)}</span>
                </div>
              )}
            </div>

            {/* Live Rent Showcase: Explicitly show rent RECEIVED on my own land/building, or rent PAID on opponent land */}
            {liveVisitorRentInfo && (
              <div
                className={`p-3 rounded-xl border flex items-center justify-between gap-2 shadow-inner ${
                  isOwner
                    ? 'bg-gradient-to-r from-emerald-500/20 via-slate-900/90 to-teal-500/20 border-emerald-400/60'
                    : owner
                    ? 'bg-gradient-to-r from-rose-500/15 via-slate-900/90 to-amber-500/15 border-amber-400/45'
                    : 'bg-gradient-to-r from-slate-800/70 via-slate-900/90 to-slate-800/70 border-slate-700'
                }`}
              >
                <div className="min-w-0">
                  <span
                    className={`text-[9px] font-black uppercase tracking-wider block ${
                      isOwner ? 'text-emerald-300' : owner ? 'text-amber-300' : 'text-sky-300'
                    }`}
                  >
                    {isOwner
                      ? '💰 Sewa Diterima Jika Pemain Lain Singgah'
                      : owner
                      ? '💸 Harga Sewa Jika Anda / Lawan Singgah'
                      : '📋 Estimasi Sewa Dasar (Setelah Dibeli)'}
                  </span>
                  <span className="text-[11px] text-slate-300 block truncate mt-0.5">
                    {liveVisitorRentInfo.note}
                  </span>
                </div>
                <strong
                  className={`text-sm sm:text-base font-black shrink-0 ${
                    liveVisitorRentInfo.isMuted
                      ? 'text-slate-300'
                      : isOwner
                      ? 'text-emerald-300'
                      : 'text-amber-300'
                  }`}
                >
                  {isOwner && !prop?.isMortgaged && tile.type !== 'utility' ? `+${liveVisitorRentInfo.amountLabel}` : liveVisitorRentInfo.amountLabel}
                </strong>
              </div>
            )}

            {/* Rent Breakdown Table */}
            {tile.type === 'property' && tile.rent && (
              <div className="rounded-xl bg-slate-900/60 border border-slate-800 overflow-hidden text-xs">
                <div className="px-3 py-1.5 bg-slate-800/70 text-[10px] font-black uppercase tracking-wider text-slate-300 flex justify-between">
                  <span>Tingkat Bangunan</span>
                  <span>Tarif Sewa</span>
                </div>
                <div className="divide-y divide-slate-800/70">
                  <div
                    className={`px-3 py-1.5 flex justify-between items-center ${
                      owner && activeTier === 0 && !ownerOwnsFullGroup ? 'bg-emerald-500/15 text-emerald-300 font-black' : 'text-slate-300'
                    }`}
                  >
                    <span>Tanah Kosong</span>
                    <strong>{formatRupiah(tile.rent[0])}</strong>
                  </div>
                  <div
                    className={`px-3 py-1.5 flex justify-between items-center ${
                      owner && activeTier === 0 && ownerOwnsFullGroup ? 'bg-emerald-500/15 text-emerald-300 font-black' : 'text-slate-300'
                    }`}
                  >
                    <span className="flex items-center gap-1">
                      <Crown className="w-3 h-3 text-amber-400" /> 1 Set Warna Lengkap (2×)
                    </span>
                    <strong>{formatRupiah(tile.rent[0] * 2)}</strong>
                  </div>
                  {[1, 2, 3, 4].map((h) => (
                    <div
                      key={h}
                      className={`px-3 py-1.5 flex justify-between items-center ${
                        owner && activeTier === h ? 'bg-emerald-500/20 text-emerald-300 font-black' : 'text-slate-300'
                      }`}
                    >
                      <span>{'🏠'.repeat(h)} {h} Rumah</span>
                      <strong>{formatRupiah(tile.rent![h])}</strong>
                    </div>
                  ))}
                  <div
                    className={`px-3 py-2 flex justify-between items-center ${
                      owner && activeTier === 5 ? 'bg-amber-500/25 text-amber-200 font-black' : 'text-amber-300 font-bold'
                    }`}
                  >
                    <span>🏨 HOTEL MEWAH</span>
                    <strong>{formatRupiah(tile.rent[5])}</strong>
                  </div>
                </div>
              </div>
            )}

            {tile.type === 'railroad' && (
              <div className="rounded-xl bg-slate-900/60 border border-slate-800 overflow-hidden divide-y divide-slate-800/70 text-xs">
                <div className="px-3 py-1.5 bg-slate-800/70 text-[10px] font-black uppercase tracking-wider text-slate-300 flex justify-between">
                  <span>Kepemilikan Stasiun</span>
                  <span>Tarif Sewa</span>
                </div>
                {[1, 2, 3, 4].map((cnt) => {
                  const ownedStations = owner
                    ? [5, 15, 25, 35].filter(
                        (idx) => gameState.properties[idx]?.ownerId === owner.playerId && !gameState.properties[idx]?.isMortgaged
                      ).length
                    : 0;
                  const isActiveRow = Boolean(owner && !prop?.isMortgaged && ownedStations === cnt);
                  return (
                    <div
                      key={cnt}
                      className={`px-3 py-1.5 flex justify-between items-center ${
                        isActiveRow ? 'bg-emerald-500/20 text-emerald-300 font-black' : 'text-slate-300'
                      }`}
                    >
                      <span>{'🚂'.repeat(cnt)} {cnt} Stasiun {isActiveRow ? '✓' : ''}</span>
                      <strong className={isActiveRow ? 'text-emerald-300' : 'text-emerald-400'}>
                        {formatRupiah(25_000 * Math.pow(2, cnt - 1))}
                      </strong>
                    </div>
                  );
                })}
              </div>
            )}

            {tile.type === 'utility' && (
              <div className="rounded-xl bg-slate-900/60 border border-slate-800 overflow-hidden divide-y divide-slate-800/70 text-xs">
                <div className="px-3 py-1.5 bg-slate-800/70 text-[10px] font-black uppercase tracking-wider text-slate-300 flex justify-between">
                  <span>Kepemilikan Utilitas</span>
                  <span>Tarif Sewa</span>
                </div>
                {(() => {
                  const ownedUtils = owner
                    ? [12, 28].filter(
                        (idx) => gameState.properties[idx]?.ownerId === owner.playerId && !gameState.properties[idx]?.isMortgaged
                      ).length
                    : 0;
                  return (
                    <>
                      <div
                        className={`px-3 py-1.5 flex justify-between ${
                          owner && !prop?.isMortgaged && ownedUtils === 1
                            ? 'bg-emerald-500/20 text-emerald-300 font-black'
                            : 'text-slate-300'
                        }`}
                      >
                        <span>1 Utilitas dimiliki {owner && !prop?.isMortgaged && ownedUtils === 1 ? '✓' : ''}</span>
                        <strong className="text-emerald-400">4 × Dadu (× Rp 1.000)</strong>
                      </div>
                      <div
                        className={`px-3 py-1.5 flex justify-between ${
                          owner && !prop?.isMortgaged && ownedUtils >= 2
                            ? 'bg-emerald-500/20 text-emerald-300 font-black'
                            : 'text-slate-300'
                        }`}
                      >
                        <span>2 Utilitas (PLN + PDAM) {owner && !prop?.isMortgaged && ownedUtils >= 2 ? '✓' : ''}</span>
                        <strong className="text-amber-300">10 × Dadu (× Rp 1.000)</strong>
                      </div>
                    </>
                  );
                })()}
              </div>
            )}

            {tile.type !== 'property' && tile.type !== 'railroad' && tile.type !== 'utility' && (
              <div className="rounded-xl bg-slate-900/65 border border-slate-800 p-3 text-xs flex items-center justify-between gap-2">
                <span className="text-slate-300 font-semibold">
                  {tile.type === 'go'
                    ? '🏁 Gaji Melewati / Berhenti'
                    : tile.type === 'tax'
                    ? '💸 Kewajiban Setor Pajak'
                    : tile.type === 'jail'
                    ? '🔒 Biaya Jaminan Bebas'
                    : tile.type === 'free-parking'
                    ? '🅿️ Pot Parkir Saat Ini'
                    : tile.type === 'go-to-jail'
                    ? '🚓 Sanksi Pelanggaran'
                    : '🎴 Efek Kartu Acak'}
                </span>
                <strong
                  className={
                    tile.type === 'tax' || tile.type === 'go-to-jail'
                      ? 'text-rose-400'
                      : 'text-emerald-400'
                  }
                >
                  {tile.type === 'go'
                    ? `+${formatRupiah(200_000)}`
                    : tile.type === 'tax'
                    ? `-${formatRupiah(tile.taxAmount || 100_000)}`
                    : tile.type === 'jail'
                    ? formatRupiah(50_000)
                    : tile.type === 'free-parking'
                    ? formatRupiah(gameState.freeParkingPot || 0)
                    : tile.type === 'go-to-jail'
                    ? 'Langsung Masuk Penjara'
                    : '16 Kartu Unik'}
                </strong>
              </div>
            )}

            {/* Mortgage & Build Cost Footer */}
            {(tile.mortgageValue || isOwnableWithBuild) && (
              <div className={`grid ${isOwnableWithBuild ? 'grid-cols-2' : 'grid-cols-1'} gap-2 text-[11px]`}>
                {tile.mortgageValue && (
                  <div className="p-2 rounded-xl bg-slate-900/80 border border-slate-800 text-center">
                    <span className="text-slate-400 block text-[9px] uppercase font-bold">Nilai Gadai / Tebus</span>
                    <strong className="text-amber-300">
                      {formatRupiah(tile.mortgageValue, true)} / {formatRupiah(unmortgageCost, true)}
                    </strong>
                  </div>
                )}
                {isOwnableWithBuild && tile.houseCost && (
                  <div className="p-2 rounded-xl bg-slate-900/80 border border-slate-800 text-center">
                    <span className="text-slate-400 block text-[9px] uppercase font-bold">Biaya Bangun 1 Rumah</span>
                    <strong className="text-sky-300">{formatRupiah(tile.houseCost)}</strong>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Owner Quick Actions */}
        {isOwner && (
          <div className="space-y-2">
            {isOwnableWithBuild && !canBuildHere && isMyTurn && (prop?.houses ?? 0) < 5 && (
              <div className="px-3 py-2 rounded-xl bg-slate-900/80 border border-amber-500/30 text-[11px] font-semibold text-amber-200">
                {!myPlayer?.hasPassedStart
                  ? 'Putaran #1: Lewati START 1× dulu sebelum membangun rumah/gedung.'
                  : 'Aturan Bangun: Bidak Anda harus berada tepat di petak ini untuk membangun.'}
              </div>
            )}
            {canBuildHere && isOwner && isOwnableWithBuild && prop && prop.houses < 4 && gameState.availableHouses <= 0 && (
              <div className="px-3 py-2 rounded-xl bg-slate-900/80 border border-rose-400/30 text-[11px] font-semibold text-rose-200">
                Semua 32 rumah sedang dipakai di papan. Jual bangunan dari properti lain untuk mengembalikan rumah ke stok.
              </div>
            )}
            {canBuildHere && isOwner && isOwnableWithBuild && prop && prop.houses === 4 && gameState.availableHotels <= 0 && (
              <div className="px-3 py-2 rounded-xl bg-slate-900/80 border border-rose-400/30 text-[11px] font-semibold text-rose-200">
                Semua hotel sedang dipakai di papan. Jual hotel dari properti lain untuk mengembalikan hotel ke stok.
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              {isOwnableWithBuild && (
                <>
                  <button
                    type="button"
                    disabled={!canBuildHouse}
                    onClick={() => onAction({ action: 'build-house', tileIndex })}
                    className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                      canBuildHouse
                        ? MONOPOLY_THEME.actions.primary
                        : 'bg-[#203250] border border-[#385276] text-[#AFC0D8]/50 cursor-not-allowed'
                    }`}
                  >
                    <Home className="w-4 h-4" />
                    {(prop?.houses ?? 0) >= 4
                      ? 'Maks 4 Rumah'
                      : `+1 Rumah (${formatRupiah(tile.houseCost || 0, true)})`}
                  </button>
                  <button
                    type="button"
                    disabled={!canUpgradeHotel}
                    onClick={() => onAction({ action: 'upgrade-hotel', tileIndex })}
                    className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                      canUpgradeHotel
                        ? MONOPOLY_THEME.actions.purple
                        : 'bg-[#203250] border border-[#385276] text-[#AFC0D8]/50 cursor-not-allowed'
                    }`}
                  >
                    <Building2 className="w-4 h-4" />
                    {prop?.houses === 5
                      ? 'Hotel Aktif'
                      : prop?.houses === 4
                      ? `Bangun Hotel (${formatRupiah(tile.houseCost || 0, true)})`
                      : 'Bangun Hotel'}
                  </button>
                  <button
                    type="button"
                    disabled={!canSell}
                    onClick={() => onAction({ action: 'sell-house', tileIndex })}
                    className={`col-span-2 py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                      canSell
                        ? MONOPOLY_THEME.actions.warning
                        : 'bg-[#203250] border border-[#385276] text-[#AFC0D8]/50 cursor-not-allowed'
                    }`}
                  >
                    <ArrowDownCircle className="w-4 h-4" />
                    Jual 1 Bangunan (+{formatRupiah(Math.floor((tile.houseCost || 0) / 2), true)})
                  </button>
                </>
              )}
              {!prop?.isMortgaged ? (
                <button
                  type="button"
                  disabled={!canMortgage}
                  onClick={() => onAction({ action: 'mortgage-property', tileIndex })}
                  className={`col-span-2 py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                    canMortgage
                      ? MONOPOLY_THEME.actions.danger
                      : 'bg-[#203250] border border-[#385276] text-[#AFC0D8]/50 cursor-not-allowed'
                  }`}
                >
                  <Landmark className="w-4 h-4" />
                  Gadaikan (+{formatRupiah(tile.mortgageValue || 0)})
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!canUnmortgage}
                  onClick={() => onAction({ action: 'unmortgage-property', tileIndex })}
                  className={`col-span-2 py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                    canUnmortgage
                      ? MONOPOLY_THEME.actions.secondary
                      : 'bg-[#203250] border border-[#385276] text-[#AFC0D8]/50 cursor-not-allowed'
                  }`}
                >
                  <Landmark className="w-4 h-4" />
                  Tebus Gadai (-{formatRupiah(unmortgageCost)})
                </button>
              )}
              {sellPropertyValue > 0 && (
                <button
                  type="button"
                  disabled={!canSellProperty}
                  onClick={() => {
                    onAction({ action: 'sell-property', tileIndex });
                    onClose();
                  }}
                  className={`col-span-2 py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                    canSellProperty
                      ? MONOPOLY_THEME.actions.warning
                      : 'bg-[#203250] border border-[#385276] text-[#AFC0D8]/50 cursor-not-allowed'
                  }`}
                >
                  🏷️ Jual Properti ke Bank (+{formatRupiah(sellPropertyValue)})
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};

interface MonopolyPortfolioModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameState: MonopolyGameState;
  myPlayerId: string;
  isMyTurn: boolean;
  onAction: (payload: any) => void;
}

export const MonopolyPortfolioModal: React.FC<MonopolyPortfolioModalProps> = ({
  isOpen,
  onClose,
  gameState,
  myPlayerId,
  isMyTurn,
  onAction,
}) => {
  if (!isOpen) return null;

  const myProps = Object.values(gameState.properties)
    .filter((p) => p.ownerId === myPlayerId)
    .sort((a, b) => a.tileIndex - b.tileIndex);

  const myPlayer = gameState.players[myPlayerId];
  const canManage =
    isMyTurn &&
    (gameState.phase === 'build_decision' ||
      gameState.phase === 'turn_end' ||
      gameState.phase === 'roll' ||
      gameState.phase === 'debt_resolution');

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="🏘️ Portofolio Properti & Bangunan">
      <div className="space-y-3 pb-1">
        {/* Top Summary Strip */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="px-3 py-2.5 rounded-xl bg-emerald-950/40 border border-emerald-500/30">
            <span className="text-[10px] text-slate-400 font-bold block">Uang Tunai Anda</span>
            <strong className="text-sm text-emerald-400">{formatRupiah(myPlayer?.cash || 0)}</strong>
          </div>
          <div className="px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
            <div>
              <span className="text-[10px] text-slate-400 font-bold block">Stok Bank</span>
              <strong className="text-xs text-amber-300">
                🏠 {gameState.availableHouses} • 🏨 {gameState.availableHotels}
              </strong>
            </div>
            <Sparkles className="w-4 h-4 text-amber-400/60" />
          </div>
        </div>

        {myProps.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-slate-900/60 border border-slate-800 text-xs text-slate-400">
            Anda belum memiliki sertifikat properti apa pun.
          </div>
        ) : (
          myProps.map((prop) => {
            const tile = MONOPOLY_BOARD_TILES[prop.tileIndex];
            if (!tile) return null;
            const groupMeta = tile.group ? MONOPOLY_GROUP_META[tile.group] : null;
            const groupHex = groupMeta ? groupMeta.hex : '#475569';
            const myGroupIndices = groupMeta
              ? groupMeta.tileIndices.filter((idx) => gameState.properties[idx]?.ownerId === myPlayerId)
              : [];
            const ownedInGroup = myGroupIndices.length;
            const ownsFull = Boolean(groupMeta && ownedInGroup === groupMeta.tileIndices.length);
            const isOwnableWithBuild = Boolean(tile.type === 'property' && tile.houseCost);
            const canBuildHere = Boolean(
              isMyTurn &&
                canBuildOnLandedTile(gameState, myPlayerId, prop.tileIndex)
            );
            const canBuildHouse = Boolean(
              canBuildHere &&
                isOwnableWithBuild &&
                !prop.isMortgaged &&
                prop.houses < 4 &&
                tile.houseCost &&
                myPlayer &&
                myPlayer.cash >= tile.houseCost &&
                gameState.availableHouses > 0
            );
            const canUpgradeHotel = Boolean(
              canBuildHere &&
                isOwnableWithBuild &&
                !prop.isMortgaged &&
                prop.houses === 4 &&
                !gameState.builtTilesThisTurn?.includes(prop.tileIndex) &&
                tile.houseCost &&
                myPlayer &&
                myPlayer.cash >= tile.houseCost &&
                gameState.availableHotels > 0
            );

            const canSell = Boolean(canManage && isOwnableWithBuild && prop.houses > 0);
            const canSellProperty = Boolean(canManage && prop.ownerId === myPlayerId);
            const sellPropertyValue = (() => {
              if (!tile.price) return 0;
              const houseRefund = prop.houses > 0 && tile.houseCost ? prop.houses * Math.floor(tile.houseCost / 2) : 0;
              const baseSale = Math.floor(tile.price * 0.75);
              const landRefund = prop.isMortgaged ? Math.max(0, baseSale - (tile.mortgageValue || 0)) : baseSale;
              return houseRefund + landRefund;
            })();
            const canMortgage = Boolean(canManage && !prop.isMortgaged && prop.houses === 0);
            const unmortgageCost = tile.mortgageValue ? Math.ceil(tile.mortgageValue * 1.1) : 0;
            const canUnmortgage =
              canManage &&
              gameState.phase !== 'debt_resolution' &&
              prop.isMortgaged &&
              Boolean(myPlayer && myPlayer.cash >= unmortgageCost);
            const tileMedia = getMonopolyTileMedia(prop.tileIndex);
            const buildingArt = getMonopolyBuildingArt(prop.tileIndex);
            const portfolioRentText = (() => {
              if (prop.isMortgaged) return 'Rp 0 (Digadai)';
              if (tile.type === 'property' && tile.rent) {
                const r =
                  prop.houses > 0
                    ? tile.rent[Math.min(5, prop.houses)]
                    : ownsFull
                    ? tile.rent[0] * 2
                    : tile.rent[0];
                return `+${formatRupiah(r)}`;
              }
              if (tile.type === 'railroad') {
                const cnt = [5, 15, 25, 35].filter(
                  (idx) => gameState.properties[idx]?.ownerId === myPlayerId && !gameState.properties[idx]?.isMortgaged
                ).length;
                return `+${formatRupiah(25_000 * Math.pow(2, Math.max(0, cnt - 1)))}`;
              }
              const uCnt = [12, 28].filter(
                (idx) => gameState.properties[idx]?.ownerId === myPlayerId && !gameState.properties[idx]?.isMortgaged
              ).length;
              return uCnt >= 2 ? '10× Dadu' : '4× Dadu';
            })();

            return (
              <div
                key={prop.tileIndex}
                className="p-3 rounded-2xl bg-[#17243D] border border-[#385276] flex items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="relative w-12 h-12 rounded-xl overflow-hidden border-2 shrink-0 shadow-md bg-[#203250]"
                    style={{ borderColor: groupHex }}
                  >
                    <img
                      src={tileMedia.photo}
                      alt={tile.name}
                      className="w-full h-full object-cover"
                    />
                    <span
                      className="absolute bottom-0 inset-x-0 h-1.5"
                      style={{ backgroundColor: groupHex }}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-black text-white truncate">{tile.name}</span>
                      {groupMeta && (
                        <span
                          className={`text-[8px] font-black px-1.5 py-0.5 rounded border ${
                            ownsFull
                              ? 'bg-amber-500/25 text-amber-200 border-amber-400/50'
                              : 'bg-slate-800 text-slate-400 border-slate-700'
                          }`}
                        >
                          {ownsFull ? '👑 1 SET' : `${ownedInGroup}/${groupMeta.tileIndices.length}`}
                        </span>
                      )}
                      {prop.isMortgaged && (
                        <span className="text-[8px] font-black px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
                          GADAI
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400 flex items-center gap-2 mt-0.5 flex-wrap">
                      <span>
                        {prop.houses === 5
                          ? `🏨 ${buildingArt?.label || 'Hotel / Landmark'}`
                          : prop.houses > 0
                          ? `${'🏠'.repeat(prop.houses)} (${prop.houses}/4)`
                          : tile.type === 'property'
                          ? 'Tanah kosong'
                          : tile.type === 'railroad'
                          ? '🚂 Stasiun'
                          : '⚡ Utilitas'}
                      </span>
                      <span className="text-emerald-300 font-bold">
                        • Sewa diterima: {portfolioRentText}
                      </span>
                      {isOwnableWithBuild && tile.houseCost && (
                        <span className="text-sky-300 font-bold">• Bangun: {formatRupiah(tile.houseCost, true)}</span>
                      )}
                      {prop.houses === 5 && (
                        <span className="text-emerald-300 font-bold">• Kebal Akuisisi</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {isOwnableWithBuild && (
                    <>
                      <button
                        type="button"
                        disabled={prop.houses === 4 ? !canUpgradeHotel : !canBuildHouse}
                        onClick={() =>
                          onAction({
                            action: prop.houses === 4 ? 'upgrade-hotel' : 'build-house',
                            tileIndex: prop.tileIndex,
                          })
                        }
                        title={
                          !canBuildHere
                            ? 'Hanya bisa dibangun saat bidak berada di petak ini (setelah lewat START 1x)'
                            : prop.houses === 4
                            ? `Bangun Hotel 3D (${buildingArt?.label || 'Hotel'})`
                            : 'Tambah 1 Rumah (Maks 4)'
                        }
                        className={`px-2.5 py-1.5 rounded-xl text-[10px] font-black cursor-pointer ${
                          (prop.houses === 4 ? canUpgradeHotel : canBuildHouse)
                            ? MONOPOLY_THEME.actions.primary
                            : 'bg-[#203250] border border-[#385276] text-[#AFC0D8]/50 cursor-not-allowed'
                        }`}
                      >
                        {prop.houses === 4 ? <Building2 className="w-3.5 h-3.5" /> : <Home className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        disabled={!canSell}
                        onClick={() => onAction({ action: 'sell-house', tileIndex: prop.tileIndex })}
                        title="Jual 1 Bangunan"
                        className={`px-2 py-1.5 rounded-xl text-[10px] font-black cursor-pointer ${
                          canSell
                            ? MONOPOLY_THEME.actions.warning
                            : 'bg-[#203250] border border-[#385276] text-[#AFC0D8]/50 cursor-not-allowed'
                        }`}
                      >
                        -🏠
                      </button>
                    </>
                  )}
                  {!prop.isMortgaged ? (
                    <button
                      type="button"
                      disabled={!canMortgage}
                      onClick={() => onAction({ action: 'mortgage-property', tileIndex: prop.tileIndex })}
                      className={`px-2.5 py-1.5 rounded-xl text-[10px] font-black cursor-pointer ${
                        canMortgage
                          ? MONOPOLY_THEME.actions.danger
                          : 'bg-[#203250] border border-[#385276] text-[#AFC0D8]/50 cursor-not-allowed'
                      }`}
                    >
                      Gadai
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canUnmortgage}
                      onClick={() => onAction({ action: 'unmortgage-property', tileIndex: prop.tileIndex })}
                      className={`px-2.5 py-1.5 rounded-xl text-[10px] font-black cursor-pointer ${
                        canUnmortgage
                          ? MONOPOLY_THEME.actions.secondary
                          : 'bg-[#203250] border border-[#385276] text-[#AFC0D8]/50 cursor-not-allowed'
                      }`}
                    >
                      Tebus {formatRupiah(unmortgageCost, true)}
                    </button>
                  )}
                  {sellPropertyValue > 0 && (
                    <button
                      type="button"
                      disabled={!canSellProperty}
                      onClick={() => onAction({ action: 'sell-property', tileIndex: prop.tileIndex })}
                      title={`Jual Properti (+${formatRupiah(sellPropertyValue)})`}
                      className={`px-2 py-1.5 rounded-xl text-[10px] font-black cursor-pointer ${
                        canSellProperty
                          ? MONOPOLY_THEME.actions.warning
                          : 'bg-[#203250] border border-[#385276] text-[#AFC0D8]/50 cursor-not-allowed'
                      }`}
                    >
                      Jual {formatRupiah(sellPropertyValue, true)}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </Modal>
  );
};
