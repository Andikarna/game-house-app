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
import { Home, Building2, Landmark, ArrowUpCircle, ArrowDownCircle, Crown, Sparkles, MapPin, Info, ShieldCheck } from 'lucide-react';
import { getMonopolyTileMedia, getMonopolyBuildingArt } from './monopolyTileMedia';
import { MONOPOLY_THEME } from './monopolyTheme';

interface MonopolyTileInspectorProps {
  tileIndex: number | null;
  gameState: MonopolyGameState;
  myPlayerId: string;
  isMyTurn: boolean;
  onClose: () => void;
  onAction: (payload: any) => void;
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
  const isOwnableWithBuild = Boolean(
    tile.houseCost && (tile.type === 'property' || tile.type === 'railroad' || tile.type === 'utility')
  );
  const canBuildHere = Boolean(
    isOwner &&
      isMyTurn &&
      (gameState.phase === 'build_decision' || gameState.phase === 'turn_end') &&
      myPlayer?.hasPassedStart &&
      myPlayer?.position === tileIndex
  );

  const canBuild = Boolean(
    canBuildHere &&
      isOwnableWithBuild &&
      prop &&
      !prop.isMortgaged &&
      prop.houses < 5 &&
      tile.houseCost &&
      myPlayer &&
      myPlayer.cash >= tile.houseCost &&
      (prop.houses < 4 ? gameState.availableHouses > 0 : gameState.availableHotels > 0)
  );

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
      <div className="flex flex-col gap-3 max-h-[75vh] overflow-y-auto pr-1">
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
          <div className="relative h-44 sm:h-48 w-full overflow-hidden border-b border-white/15 bg-slate-900">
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

            {/* Bespoke Level-5 Landmark / Station / Utility Artwork Preview */}
            {buildingArt && (
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-gradient-to-r from-amber-950/35 via-slate-900/90 to-slate-900/90 border border-amber-500/30">
                <div className="w-14 h-14 rounded-xl bg-slate-950/90 border border-amber-400/30 p-1 flex items-center justify-center shrink-0 overflow-hidden shadow-inner">
                  <img
                    src={buildingArt.src}
                    alt={buildingArt.label}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/30">
                      Bangunan Ikonik Lv.5
                    </span>
                    {(activeTier === 5 || tile.type === 'railroad' || tile.type === 'utility') && (
                      <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 flex items-center gap-0.5">
                        <ShieldCheck className="w-2.5 h-2.5" />{' '}
                        {tile.type !== 'property' ? 'Non-Kota: Kebal Akuisisi' : 'Kebal Akuisisi'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-black text-white truncate mt-1">{buildingArt.label}</p>
                  <p className="text-[10px] text-slate-400">
                    {activeTier === 5
                      ? 'Sudah berdiri megah! Tidak bisa diambil alih lawan.'
                      : `Bangun 4 unit terlebih dahulu lalu upgrade (${activeTier}/4).`}
                  </p>
                </div>
              </div>
            )}

            {/* Ownership & Price Header */}
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-900/90 border border-slate-800">
              <div className="flex items-center gap-2 min-w-0">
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
                      {tile.price ? 'Tersedia untuk Dibeli' : 'Petak Umum'}
                    </span>
                  </div>
                )}
              </div>

              {tile.price && (
                <div className="text-right shrink-0">
                  <span className="text-[9px] font-bold uppercase text-slate-400 block">Harga Sertifikat</span>
                  <span className="text-sm font-black text-amber-300">{formatRupiah(tile.price)}</span>
                </div>
              )}
            </div>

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
              <div className="rounded-xl bg-slate-900/60 border border-slate-800 divide-y divide-slate-800/70 text-xs">
                <div className="px-3 py-1.5 bg-slate-800/70 text-[10px] font-black uppercase tracking-wider text-slate-300 flex justify-between">
                  <span>Tingkat Stasiun</span>
                  <span>Tarif Sewa</span>
                </div>
                {[1, 2, 3, 4].map((cnt) => (
                  <div key={cnt} className="px-3 py-1.5 flex justify-between text-slate-300">
                    <span>{'🚂'.repeat(cnt)} Dasar ({cnt} Stasiun)</span>
                    <strong className="text-emerald-400">{formatRupiah(25_000 * Math.pow(2, cnt - 1))}</strong>
                  </div>
                ))}
                {[
                  { tier: 1, rent: 120_000, label: '🏠 1 Unit Peron' },
                  { tier: 2, rent: 240_000, label: '🏠🏠 2 Unit Peron' },
                  { tier: 3, rent: 380_000, label: '🏠🏠🏠 3 Unit Peron' },
                  { tier: 4, rent: 550_000, label: '🏠🏠🏠🏠 4 Unit Peron' },
                  { tier: 5, rent: 800_000, label: `🏛️ ${buildingArt?.label || 'Terminal Stasiun Megah'}` },
                ].map((row) => (
                  <div
                    key={row.tier}
                    className={`px-3 py-1.5 flex justify-between items-center ${
                      owner && activeTier === row.tier
                        ? 'bg-amber-500/20 text-amber-200 font-black'
                        : row.tier === 5
                        ? 'text-amber-300 font-bold'
                        : 'text-slate-300'
                    }`}
                  >
                    <span>{row.label}</span>
                    <strong>{formatRupiah(row.rent)}</strong>
                  </div>
                ))}
              </div>
            )}

            {tile.type === 'utility' && (
              <div className="rounded-xl bg-slate-900/60 border border-slate-800 divide-y divide-slate-800/70 text-xs">
                <div className="px-3 py-1.5 bg-slate-800/70 text-[10px] font-black uppercase tracking-wider text-slate-300 flex justify-between">
                  <span>Tingkat Utilitas</span>
                  <span>Tarif Sewa</span>
                </div>
                <div className="px-3 py-1.5 flex justify-between text-slate-300">
                  <span>1 Utilitas dimiliki (kosong)</span>
                  <strong className="text-emerald-400">4 × Dadu (× Rp 1.000)</strong>
                </div>
                <div className="px-3 py-1.5 flex justify-between text-slate-300">
                  <span>2 Utilitas (PLN + PDAM)</span>
                  <strong className="text-amber-300">10 × Dadu (× Rp 1.000)</strong>
                </div>
                {[
                  { tier: 1, rent: 100_000, label: '🏠 1 Unit Gardu/Instalasi' },
                  { tier: 2, rent: 200_000, label: '🏠🏠 2 Unit Instalasi' },
                  { tier: 3, rent: 320_000, label: '🏠🏠🏠 3 Unit Instalasi' },
                  { tier: 4, rent: 480_000, label: '🏠🏠🏠🏠 4 Unit Instalasi' },
                  { tier: 5, rent: 700_000, label: `⚡ ${buildingArt?.label || 'Pembangkit Utama Megah'}` },
                ].map((row) => (
                  <div
                    key={row.tier}
                    className={`px-3 py-1.5 flex justify-between items-center ${
                      owner && activeTier === row.tier
                        ? 'bg-amber-500/20 text-amber-200 font-black'
                        : row.tier === 5
                        ? 'text-amber-300 font-bold'
                        : 'text-slate-300'
                    }`}
                  >
                    <span>{row.label}</span>
                    <strong>{formatRupiah(row.rent)}</strong>
                  </div>
                ))}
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
            {(tile.mortgageValue || tile.houseCost) && (
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                {tile.mortgageValue && (
                  <div className="p-2 rounded-xl bg-slate-900/80 border border-slate-800 text-center">
                    <span className="text-slate-400 block text-[9px] uppercase font-bold">Nilai Gadai / Tebus</span>
                    <strong className="text-amber-300">
                      {formatRupiah(tile.mortgageValue, true)} / {formatRupiah(unmortgageCost, true)}
                    </strong>
                  </div>
                )}
                {tile.houseCost && (
                  <div className="p-2 rounded-xl bg-slate-900/80 border border-slate-800 text-center">
                    <span className="text-slate-400 block text-[9px] uppercase font-bold">Biaya Bangun 1 Unit</span>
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
            <div className="grid grid-cols-2 gap-2">
              {isOwnableWithBuild && (
                <>
                  <button
                    type="button"
                    disabled={!canBuild}
                    onClick={() => onAction({ action: 'build-house', tileIndex })}
                    className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                      canBuild
                        ? MONOPOLY_THEME.actions.primary
                        : 'bg-[#203250] border border-[#385276] text-[#AFC0D8]/50 cursor-not-allowed'
                    }`}
                  >
                    <ArrowUpCircle className="w-4 h-4" />
                    {prop?.houses === 4
                      ? `Upgrade Ikonik (${formatRupiah(tile.houseCost || 0, true)})`
                      : `Bangun Unit (${formatRupiah(tile.houseCost || 0, true)})`}
                  </button>
                  <button
                    type="button"
                    disabled={!canSell}
                    onClick={() => onAction({ action: 'sell-house', tileIndex })}
                    className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                      canSell
                        ? MONOPOLY_THEME.actions.warning
                        : 'bg-[#203250] border border-[#385276] text-[#AFC0D8]/50 cursor-not-allowed'
                    }`}
                  >
                    <ArrowDownCircle className="w-4 h-4" />
                    Jual (+{formatRupiah(Math.floor((tile.houseCost || 0) / 2), true)})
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
      <div className="flex flex-col gap-3 max-h-[68vh] overflow-y-auto pr-1">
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
            const isOwnableWithBuild = Boolean(
              tile.houseCost && (tile.type === 'property' || tile.type === 'railroad' || tile.type === 'utility')
            );
            const canBuildHere = Boolean(
              isMyTurn &&
                (gameState.phase === 'build_decision' || gameState.phase === 'turn_end') &&
                myPlayer?.hasPassedStart &&
                myPlayer?.position === prop.tileIndex
            );
            const canBuild = Boolean(
              canBuildHere &&
                isOwnableWithBuild &&
                !prop.isMortgaged &&
                prop.houses < 5 &&
                tile.houseCost &&
                myPlayer &&
                myPlayer.cash >= tile.houseCost &&
                (prop.houses < 4 ? gameState.availableHouses > 0 : gameState.availableHotels > 0)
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
                      {tile.houseCost && (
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
                        disabled={!canBuild}
                        onClick={() => onAction({ action: 'build-house', tileIndex: prop.tileIndex })}
                        title={
                          !canBuildHere
                            ? 'Hanya bisa dibangun saat bidak berada di petak ini (setelah lewat START 1x)'
                            : prop.houses === 4
                            ? `Upgrade ke ${buildingArt?.label || 'Hotel'}`
                            : 'Tambah Unit Bangunan'
                        }
                        className={`px-2.5 py-1.5 rounded-xl text-[10px] font-black cursor-pointer ${
                          canBuild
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
