'use client';

import React from 'react';
import {
  MonopolyGameState,
  MonopolyColorGroup,
  MONOPOLY_BOARD_TILES,
  MONOPOLY_GROUP_META,
} from '@gamehouse/shared';
import { Modal } from '../../../components/ui/Modal';
import { Home, Building2, Landmark, ArrowUpCircle, ArrowDownCircle } from 'lucide-react';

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
  const canManage = isOwner && isMyTurn && (gameState.phase === 'turn_end' || gameState.phase === 'roll' || gameState.phase === 'debt_resolution');
  const groupMeta = tile.group ? MONOPOLY_GROUP_META[tile.group] : null;

  const ownsFullGroup = Boolean(
    tile.group &&
      MONOPOLY_GROUP_META[tile.group].tileIndices.every((idx) => gameState.properties[idx]?.ownerId === myPlayerId)
  );
  const groupHasMortgage = Boolean(
    tile.group &&
      MONOPOLY_GROUP_META[tile.group].tileIndices.some((idx) => gameState.properties[idx]?.isMortgaged)
  );
  const groupHasHouses = Boolean(
    tile.group &&
      MONOPOLY_GROUP_META[tile.group].tileIndices.some((idx) => (gameState.properties[idx]?.houses ?? 0) > 0)
  );
  const minGroupHouses = tile.group
    ? Math.min(...MONOPOLY_GROUP_META[tile.group].tileIndices.map((idx) => gameState.properties[idx]?.houses ?? 0))
    : 0;
  const maxGroupHouses = tile.group
    ? Math.max(...MONOPOLY_GROUP_META[tile.group].tileIndices.map((idx) => gameState.properties[idx]?.houses ?? 0))
    : 0;

  const canBuild =
    canManage &&
    tile.type === 'property' &&
    ownsFullGroup &&
    !groupHasMortgage &&
    prop &&
    prop.houses < 5 &&
    prop.houses <= minGroupHouses &&
    Boolean(tile.houseCost && myPlayer && myPlayer.cash >= tile.houseCost) &&
    (prop.houses < 4 ? gameState.availableHouses > 0 : gameState.availableHotels > 0);

  const canSell = canManage && tile.type === 'property' && prop && prop.houses > 0 && prop.houses >= maxGroupHouses;
  const canMortgage = canManage && prop && !prop.isMortgaged && !groupHasHouses;
  const unmortgageCost = tile.mortgageValue ? Math.ceil(tile.mortgageValue * 1.1) : 0;
  const canUnmortgage =
    canManage &&
    gameState.phase !== 'debt_resolution' &&
    prop &&
    prop.isMortgaged &&
    Boolean(myPlayer && myPlayer.cash >= unmortgageCost);

  return (
    <Modal isOpen={tileIndex !== null} onClose={onClose} title={tile.name}>
      <div className="flex flex-col gap-3">
        {groupMeta && (
          <div
            className="w-full h-7 rounded-xl border border-white/20 flex items-center justify-center text-xs font-black text-white uppercase tracking-wider shadow"
            style={{ backgroundColor: groupMeta.hex }}
          >
            Kompleks {groupMeta.label}
          </div>
        )}

        <div className="p-3 rounded-xl bg-surface-elevated border border-slate-700/70 text-xs flex flex-col gap-1.5">
          <div className="flex justify-between">
            <span className="text-slate-400">Status Kepemilikan</span>
            <span className="font-black text-white">
              {owner ? `${owner.nickname}${prop?.isMortgaged ? ' (DIGADAI)' : ''}` : tile.price ? 'Belum Dimiliki' : 'Petak Khusus'}
            </span>
          </div>
          {tile.price && (
            <div className="flex justify-between">
              <span className="text-slate-400">Harga Beli</span>
              <span className="font-black text-emerald-400">${tile.price}</span>
            </div>
          )}
          {tile.mortgageValue && (
            <div className="flex justify-between">
              <span className="text-slate-400">Nilai Gadai / Tebus (+10%)</span>
              <span className="font-bold text-amber-300">
                ${tile.mortgageValue} / ${unmortgageCost}
              </span>
            </div>
          )}
          {tile.houseCost && (
            <div className="flex justify-between">
              <span className="text-slate-400">Harga Bangun 1 Rumah / Hotel</span>
              <span className="font-bold text-sky-300">${tile.houseCost}</span>
            </div>
          )}
        </div>

        {tile.type === 'property' && tile.rent && (
          <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 text-xs space-y-1">
            <div className="flex justify-between text-slate-300">
              <span>Sewa Tanah Kosong (2x jika 1 set)</span>
              <strong className="text-white">${tile.rent[0]} (${tile.rent[0] * 2})</strong>
            </div>
            {[1, 2, 3, 4].map((h) => (
              <div key={h} className="flex justify-between text-slate-300">
                <span>Dengan {h} Rumah</span>
                <strong className="text-emerald-400">${tile.rent![h]}</strong>
              </div>
            ))}
            <div className="flex justify-between text-amber-300 font-bold pt-1 border-t border-slate-800">
              <span>Dengan HOTEL 🏨</span>
              <strong>${tile.rent[5]}</strong>
            </div>
          </div>
        )}

        {tile.type === 'railroad' && (
          <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 text-xs space-y-1">
            {[1, 2, 3, 4].map((cnt) => (
              <div key={cnt} className="flex justify-between text-slate-300">
                <span>Jika punya {cnt} Stasiun</span>
                <strong className="text-emerald-400">${25 * Math.pow(2, cnt - 1)}</strong>
              </div>
            ))}
          </div>
        )}

        {tile.type === 'utility' && (
          <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 text-xs space-y-1">
            <div className="flex justify-between text-slate-300">
              <span>1 Utilitas dimiliki</span>
              <strong className="text-emerald-400">4 × Angka Dadu</strong>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>2 Utilitas dimiliki (PLN + PDAM)</span>
              <strong className="text-emerald-400">10 × Angka Dadu</strong>
            </div>
          </div>
        )}

        {isOwner && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            {tile.type === 'property' && (
              <>
                <button
                  type="button"
                  disabled={!canBuild}
                  onClick={() => onAction({ action: 'build-house', tileIndex })}
                  className={`py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                    canBuild
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <ArrowUpCircle className="w-3.5 h-3.5" />
                  {prop?.houses === 4 ? `Hotel ($${tile.houseCost})` : `Rumah ($${tile.houseCost})`}
                </button>
                <button
                  type="button"
                  disabled={!canSell}
                  onClick={() => onAction({ action: 'sell-house', tileIndex })}
                  className={`py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                    canSell
                      ? 'bg-amber-600 hover:bg-amber-500 text-white'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <ArrowDownCircle className="w-3.5 h-3.5" />
                  Jual (+${Math.floor((tile.houseCost || 0) / 2)})
                </button>
              </>
            )}
            {!prop?.isMortgaged ? (
              <button
                type="button"
                disabled={!canMortgage}
                onClick={() => onAction({ action: 'mortgage-property', tileIndex })}
                className={`col-span-2 py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                  canMortgage
                    ? 'bg-rose-600/25 hover:bg-rose-600/40 text-rose-200 border border-rose-500/40'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                <Landmark className="w-3.5 h-3.5" />
                Gadaikan (+${tile.mortgageValue})
              </button>
            ) : (
              <button
                type="button"
                disabled={!canUnmortgage}
                onClick={() => onAction({ action: 'unmortgage-property', tileIndex })}
                className={`col-span-2 py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                  canUnmortgage
                    ? 'bg-sky-600 hover:bg-sky-500 text-white'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                <Landmark className="w-3.5 h-3.5" />
                Tebus Gadai (-${unmortgageCost})
              </button>
            )}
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
  const canManage = isMyTurn && (gameState.phase === 'turn_end' || gameState.phase === 'roll' || gameState.phase === 'debt_resolution');

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="🏘️ Kelola Properti & Bangunan">
      <div className="flex flex-col gap-3 max-h-[65vh] overflow-y-auto pr-1">
        <div className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-slate-900 border border-slate-800">
          <span className="text-slate-300">
            Uang Tunai: <strong className="text-emerald-400">${myPlayer?.cash || 0}</strong>
          </span>
          <span className="text-slate-400">
            🏠 {gameState.availableHouses} • 🏨 {gameState.availableHotels}
          </span>
        </div>

        {myProps.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">
            Anda belum memiliki properti apa pun.
          </div>
        ) : (
          myProps.map((prop) => {
            const tile = MONOPOLY_BOARD_TILES[prop.tileIndex];
            if (!tile) return null;
            const groupHex = tile.group ? MONOPOLY_GROUP_META[tile.group].hex : '#475569';
            const ownsFull =
              tile.group &&
              MONOPOLY_GROUP_META[tile.group].tileIndices.every(
                (idx) => gameState.properties[idx]?.ownerId === myPlayerId
              );
            const groupMortgaged =
              tile.group &&
              MONOPOLY_GROUP_META[tile.group].tileIndices.some((idx) => gameState.properties[idx]?.isMortgaged);
            const groupHouses =
              tile.group &&
              MONOPOLY_GROUP_META[tile.group].tileIndices.some((idx) => (gameState.properties[idx]?.houses ?? 0) > 0);
            const minH = tile.group
              ? Math.min(...MONOPOLY_GROUP_META[tile.group].tileIndices.map((idx) => gameState.properties[idx]?.houses ?? 0))
              : 0;
            const maxH = tile.group
              ? Math.max(...MONOPOLY_GROUP_META[tile.group].tileIndices.map((idx) => gameState.properties[idx]?.houses ?? 0))
              : 0;

            const canBuild =
              canManage &&
              tile.type === 'property' &&
              ownsFull &&
              !groupMortgaged &&
              prop.houses < 5 &&
              prop.houses <= minH &&
              Boolean(tile.houseCost && myPlayer && myPlayer.cash >= tile.houseCost) &&
              (prop.houses < 4 ? gameState.availableHouses > 0 : gameState.availableHotels > 0);

            const canSell = canManage && tile.type === 'property' && prop.houses > 0 && prop.houses >= maxH;
            const canMortgage = canManage && !prop.isMortgaged && !groupHouses;
            const unmortgageCost = tile.mortgageValue ? Math.ceil(tile.mortgageValue * 1.1) : 0;
            const canUnmortgage =
              canManage &&
              gameState.phase !== 'debt_resolution' &&
              prop.isMortgaged &&
              Boolean(myPlayer && myPlayer.cash >= unmortgageCost);

            return (
              <div
                key={prop.tileIndex}
                className="p-2.5 rounded-xl bg-surface-elevated border border-slate-700/80 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-3 h-9 rounded-md shrink-0" style={{ backgroundColor: groupHex }} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-black text-white truncate">{tile.name}</span>
                      {ownsFull && (
                        <span className="text-[8px] font-black px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          1 SET
                        </span>
                      )}
                      {prop.isMortgaged && (
                        <span className="text-[8px] font-black px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
                          GADAI
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400 flex items-center gap-2">
                      <span>
                        {prop.houses === 5
                          ? '🏨 1 Hotel'
                          : prop.houses > 0
                          ? `🏠 ${prop.houses} Rumah`
                          : tile.type === 'property'
                          ? 'Tanah kosong'
                          : tile.type === 'railroad'
                          ? '🚂 Stasiun'
                          : '⚡ Utilitas'}
                      </span>
                      {tile.houseCost && <span>• Bangun: ${tile.houseCost}</span>}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {tile.type === 'property' && (
                    <>
                      <button
                        type="button"
                        disabled={!canBuild}
                        onClick={() => onAction({ action: 'build-house', tileIndex: prop.tileIndex })}
                        title={prop.houses === 4 ? 'Upgrade Hotel' : 'Tambah Rumah'}
                        className={`px-2 py-1.5 rounded-lg text-[10px] font-black cursor-pointer ${
                          canBuild
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            : 'bg-slate-800 text-slate-600 cursor-not-allowed'
                        }`}
                      >
                        {prop.houses === 4 ? <Building2 className="w-3.5 h-3.5" /> : <Home className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        disabled={!canSell}
                        onClick={() => onAction({ action: 'sell-house', tileIndex: prop.tileIndex })}
                        title="Jual 1 Bangunan"
                        className={`px-2 py-1.5 rounded-lg text-[10px] font-black cursor-pointer ${
                          canSell
                            ? 'bg-amber-600 hover:bg-amber-500 text-white'
                            : 'bg-slate-800 text-slate-600 cursor-not-allowed'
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
                      className={`px-2 py-1.5 rounded-lg text-[10px] font-black cursor-pointer ${
                        canMortgage
                          ? 'bg-rose-600/25 hover:bg-rose-600/40 text-rose-200 border border-rose-500/40'
                          : 'bg-slate-800 text-slate-600 cursor-not-allowed'
                      }`}
                    >
                      Gadai
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canUnmortgage}
                      onClick={() => onAction({ action: 'unmortgage-property', tileIndex: prop.tileIndex })}
                      className={`px-2 py-1.5 rounded-lg text-[10px] font-black cursor-pointer ${
                        canUnmortgage
                          ? 'bg-sky-600 hover:bg-sky-500 text-white'
                          : 'bg-slate-800 text-slate-600 cursor-not-allowed'
                      }`}
                    >
                      Tebus ${unmortgageCost}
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
