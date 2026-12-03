'use client';

import React, { useState } from 'react';
import {
  MonopolyGameState,
  MONOPOLY_BOARD_TILES,
  MONOPOLY_GROUP_META,
  formatRupiah,
  normalizeAvatarId,
} from '@gamehouse/shared';
import { Modal } from '../../../components/ui/Modal';
import { Button } from '../../../components/ui/Button';
import { ClimberAvatarIcon } from '../../../components/ui/AvatarSelector';
import { getMonopolyTileMedia } from './monopolyTileMedia';
import { ArrowLeftRight, Check, X, Scale } from 'lucide-react';

interface MonopolyTradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameState: MonopolyGameState;
  myPlayerId: string;
  onPropose: (payload: any) => void;
}

export const MonopolyTradeModal: React.FC<MonopolyTradeModalProps> = ({
  isOpen,
  onClose,
  gameState,
  myPlayerId,
  onPropose,
}) => {
  const otherPlayers = gameState.playerOrder
    .map((id) => gameState.players[id])
    .filter((p) => Boolean(p && !p.isBankrupt && p.playerId !== myPlayerId));

  const [targetId, setTargetId] = useState<string>(otherPlayers[0]?.playerId || '');
  const [offerCash, setOfferCash] = useState<number>(0);
  const [requestCash, setRequestCash] = useState<number>(0);
  const [offerProps, setOfferProps] = useState<number[]>([]);
  const [requestProps, setRequestProps] = useState<number[]>([]);
  const [offerJail, setOfferJail] = useState<number>(0);
  const [requestJail, setRequestJail] = useState<number>(0);

  if (!isOpen) return null;

  const activeTargetId = otherPlayers.some((p) => p.playerId === targetId)
    ? targetId
    : otherPlayers[0]?.playerId || '';
  const me = gameState.players[myPlayerId];
  const target = gameState.players[activeTargetId];

  const isTradeableProp = (ownerId: string, tileIndex: number) => {
    const prop = gameState.properties[tileIndex];
    const tile = MONOPOLY_BOARD_TILES[tileIndex];
    if (!prop || !tile || prop.ownerId !== ownerId || prop.houses > 0) return false;
    if (tile.group) {
      return !MONOPOLY_GROUP_META[tile.group].tileIndices.some(
        (idx) => gameState.properties[idx]?.ownerId === ownerId && (gameState.properties[idx]?.houses ?? 0) > 0
      );
    }
    return true;
  };

  const myTradeable = Object.values(gameState.properties).filter((p) => isTradeableProp(myPlayerId, p.tileIndex));
  const targetTradeable = Object.values(gameState.properties).filter((p) =>
    activeTargetId ? isTradeableProp(activeTargetId, p.tileIndex) : false
  );

  const toggleProp = (list: number[], setList: (v: number[]) => void, idx: number) => {
    setList(list.includes(idx) ? list.filter((x) => x !== idx) : [...list, idx]);
  };

  const offerTotalValue =
    offerCash +
    offerJail * 50_000 +
    offerProps.reduce((sum, idx) => sum + (MONOPOLY_BOARD_TILES[idx]?.price || 0), 0);
  const requestTotalValue =
    requestCash +
    requestJail * 50_000 +
    requestProps.reduce((sum, idx) => sum + (MONOPOLY_BOARD_TILES[idx]?.price || 0), 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTargetId) return;
    onPropose({
      action: 'propose-trade',
      toPlayerId: activeTargetId,
      offerCash: Math.max(0, Math.min(me?.cash || 0, offerCash)),
      offerProperties: offerProps,
      offerJailCards: offerJail,
      requestCash: Math.max(0, Math.min(target?.cash || 0, requestCash)),
      requestProperties: requestProps,
      requestJailCards: requestJail,
    });
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="🤝 Meja Negosiasi Trade Aset">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3 max-h-[72vh] overflow-y-auto pr-1">
        {/* Partner Selector */}
        <div className="p-2.5 rounded-2xl bg-slate-900/90 border border-slate-800">
          <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">
            Pilih Lawan Negosiasi
          </label>
          <div className="flex flex-wrap gap-1.5">
            {otherPlayers.map((p) => {
              const selected = p.playerId === activeTargetId;
              return (
                <button
                  key={p.playerId}
                  type="button"
                  onClick={() => {
                    setTargetId(p.playerId);
                    setRequestProps([]);
                    setRequestCash(0);
                    setRequestJail(0);
                  }}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                    selected
                      ? 'bg-amber-500/20 border-amber-400 text-white'
                      : 'bg-surface-elevated border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <ClimberAvatarIcon avatar={normalizeAvatarId(p.avatar)} size={20} />
                  <span>{p.nickname}</span>
                  <span className="text-[10px] text-emerald-400">({formatRupiah(p.cash, true)})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Valuation Balance Meter */}
        <div className="px-3 py-2 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between text-xs">
          <div>
            <span className="text-[9px] text-slate-400 block uppercase font-bold">Total Tawaran Anda</span>
            <strong className="text-emerald-400">{formatRupiah(offerTotalValue)}</strong>
          </div>
          <Scale className="w-4 h-4 text-amber-400" />
          <div className="text-right">
            <span className="text-[9px] text-slate-400 block uppercase font-bold">Total Permintaan</span>
            <strong className="text-amber-300">{formatRupiah(requestTotalValue)}</strong>
          </div>
        </div>

        {/* Two-column Negotiation Table */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* My Offer */}
          <div className="p-3 rounded-2xl bg-emerald-950/25 border border-emerald-500/35 flex flex-col gap-2">
            <div className="flex items-center gap-2 pb-1.5 border-b border-emerald-500/20">
              {me && <ClimberAvatarIcon avatar={normalizeAvatarId(me.avatar)} size={24} />}
              <h4 className="text-xs font-black text-emerald-300">Anda Tawarkan</h4>
            </div>

            <div>
              <span className="text-[10px] text-slate-400">
                Uang Tunai (maks {formatRupiah(me?.cash || 0, true)})
              </span>
              <input
                type="number"
                step={10000}
                min={0}
                max={me?.cash || 0}
                value={offerCash}
                onChange={(e) => setOfferCash(Math.min(me?.cash || 0, Math.max(0, Number(e.target.value) || 0)))}
                className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-bold text-white"
              />
              <div className="flex flex-wrap gap-1 mt-1">
                {[50_000, 100_000, 250_000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setOfferCash(Math.min(me?.cash || 0, offerCash + amt))}
                    className="px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-300 text-[9px] font-black cursor-pointer"
                  >
                    +{formatRupiah(amt, true)}
                  </button>
                ))}
                {offerCash > 0 && (
                  <button
                    type="button"
                    onClick={() => setOfferCash(0)}
                    className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 text-[9px] font-bold cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            {(me?.jailFreeCards || 0) > 0 && (
              <label className="flex items-center gap-2 text-[11px] text-amber-300 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={offerJail > 0}
                  onChange={(e) => setOfferJail(e.target.checked ? 1 : 0)}
                />
                🎫 Kartu Bebas Penjara
              </label>
            )}

            <div className="flex flex-col gap-1 max-h-36 overflow-y-auto pr-0.5">
              {myTradeable.length === 0 ? (
                <span className="text-[10px] text-slate-500 italic">Tidak ada properti bebas bangunan</span>
              ) : (
                myTradeable.map((p) => {
                  const t = MONOPOLY_BOARD_TILES[p.tileIndex];
                  const active = offerProps.includes(p.tileIndex);
                  const hex = t?.group ? MONOPOLY_GROUP_META[t.group].hex : '#64748b';
                  return (
                    <button
                      key={p.tileIndex}
                      type="button"
                      onClick={() => toggleProp(offerProps, setOfferProps, p.tileIndex)}
                      className={`px-2 py-1.5 rounded-xl text-[10px] font-bold text-left border flex items-center justify-between gap-1.5 cursor-pointer ${
                        active
                          ? 'bg-emerald-600/30 border-emerald-400 text-white'
                          : 'bg-slate-900/70 border-slate-800 text-slate-300'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <img
                          src={getMonopolyTileMedia(p.tileIndex).photo}
                          alt={t?.name || ''}
                          className="w-7 h-7 rounded-lg object-cover shrink-0 border"
                          style={{ borderColor: hex }}
                        />
                        <span className="truncate">{t?.name}</span>
                      </span>
                      <span className="shrink-0 text-emerald-300">{formatRupiah(t?.price || 0, true)}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Requested */}
          <div className="p-3 rounded-2xl bg-amber-950/25 border border-amber-500/35 flex flex-col gap-2">
            <div className="flex items-center gap-2 pb-1.5 border-b border-amber-500/20">
              {target && <ClimberAvatarIcon avatar={normalizeAvatarId(target.avatar)} size={24} />}
              <h4 className="text-xs font-black text-amber-300 truncate">Minta dari {target?.nickname}</h4>
            </div>

            <div>
              <span className="text-[10px] text-slate-400">
                Uang Tunai (maks {formatRupiah(target?.cash || 0, true)})
              </span>
              <input
                type="number"
                step={10000}
                min={0}
                max={target?.cash || 0}
                value={requestCash}
                onChange={(e) => setRequestCash(Math.min(target?.cash || 0, Math.max(0, Number(e.target.value) || 0)))}
                className="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-bold text-white"
              />
              <div className="flex flex-wrap gap-1 mt-1">
                {[50_000, 100_000, 250_000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setRequestCash(Math.min(target?.cash || 0, requestCash + amt))}
                    className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 text-amber-300 text-[9px] font-black cursor-pointer"
                  >
                    +{formatRupiah(amt, true)}
                  </button>
                ))}
                {requestCash > 0 && (
                  <button
                    type="button"
                    onClick={() => setRequestCash(0)}
                    className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 text-[9px] font-bold cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            {(target?.jailFreeCards || 0) > 0 && (
              <label className="flex items-center gap-2 text-[11px] text-amber-300 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={requestJail > 0}
                  onChange={(e) => setRequestJail(e.target.checked ? 1 : 0)}
                />
                🎫 Kartu Bebas Penjara
              </label>
            )}

            <div className="flex flex-col gap-1 max-h-36 overflow-y-auto pr-0.5">
              {targetTradeable.length === 0 ? (
                <span className="text-[10px] text-slate-500 italic">Target belum punya properti bebas bangunan</span>
              ) : (
                targetTradeable.map((p) => {
                  const t = MONOPOLY_BOARD_TILES[p.tileIndex];
                  const active = requestProps.includes(p.tileIndex);
                  const hex = t?.group ? MONOPOLY_GROUP_META[t.group].hex : '#64748b';
                  return (
                    <button
                      key={p.tileIndex}
                      type="button"
                      onClick={() => toggleProp(requestProps, setRequestProps, p.tileIndex)}
                      className={`px-2 py-1.5 rounded-xl text-[10px] font-bold text-left border flex items-center justify-between gap-1.5 cursor-pointer ${
                        active
                          ? 'bg-amber-600/30 border-amber-400 text-white'
                          : 'bg-slate-900/70 border-slate-800 text-slate-300'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <img
                          src={getMonopolyTileMedia(p.tileIndex).photo}
                          alt={t?.name || ''}
                          className="w-7 h-7 rounded-lg object-cover shrink-0 border"
                          style={{ borderColor: hex }}
                        />
                        <span className="truncate">{t?.name}</span>
                      </span>
                      <span className="shrink-0 text-amber-300">{formatRupiah(t?.price || 0, true)}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        <Button
          type="submit"
          variant="orange"
          size="md"
          glow
          icon={<ArrowLeftRight className="w-4 h-4" />}
          className="font-black"
        >
          Kirim Tawaran Trade
        </Button>
      </form>
    </Modal>
  );
};

interface IncomingTradeBannerProps {
  gameState: MonopolyGameState;
  myPlayerId: string;
  onRespond: (accept: boolean) => void;
  onCancel: () => void;
}

export const IncomingTradeBanner: React.FC<IncomingTradeBannerProps> = ({
  gameState,
  myPlayerId,
  onRespond,
  onCancel,
}) => {
  const trade = gameState.pendingTrade;
  if (!trade) return null;

  const from = gameState.players[trade.fromPlayerId];
  const to = gameState.players[trade.toPlayerId];
  const isRecipient = trade.toPlayerId === myPlayerId;
  const isSender = trade.fromPlayerId === myPlayerId;

  const formatProps = (ids: number[]) =>
    ids.map((id) => MONOPOLY_BOARD_TILES[id]?.shortName || `#${id}`).join(', ');

  return (
    <div className="w-full rounded-2xl bg-gradient-to-br from-indigo-950/95 to-slate-900 border-2 border-indigo-400/70 p-3.5 shadow-xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="text-xs">
          <span className="font-black text-indigo-300 block">
            🤝 Tawaran Trade: {from?.nickname} ➔ {to?.nickname}
          </span>
          <div className="text-[11px] text-slate-200 mt-1 space-y-0.5">
            <div>
              <strong className="text-emerald-300">Memberi:</strong>{' '}
              {trade.offerCash > 0 ? formatRupiah(trade.offerCash) : ''}
              {trade.offerProperties.length > 0 ? ` ${formatProps(trade.offerProperties)}` : ''}
              {trade.offerJailCards > 0 ? ` 🎫×${trade.offerJailCards}` : ''}
              {trade.offerCash === 0 && trade.offerProperties.length === 0 && trade.offerJailCards === 0 ? '—' : ''}
            </div>
            <div>
              <strong className="text-amber-300">Meminta:</strong>{' '}
              {trade.requestCash > 0 ? formatRupiah(trade.requestCash) : ''}
              {trade.requestProperties.length > 0 ? ` ${formatProps(trade.requestProperties)}` : ''}
              {trade.requestJailCards > 0 ? ` 🎫×${trade.requestJailCards}` : ''}
              {trade.requestCash === 0 && trade.requestProperties.length === 0 && trade.requestJailCards === 0 ? '—' : ''}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isRecipient && (
            <>
              <button
                type="button"
                onClick={() => onRespond(true)}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1 cursor-pointer shadow"
              >
                <Check className="w-3.5 h-3.5" /> Terima
              </button>
              <button
                type="button"
                onClick={() => onRespond(false)}
                className="px-3 py-1.5 rounded-xl bg-rose-600/30 hover:bg-rose-600/50 text-rose-200 border border-rose-500/40 text-xs font-black flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Tolak
              </button>
            </>
          )}
          {isSender && (
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
            >
              Batalkan
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
