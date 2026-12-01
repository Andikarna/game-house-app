'use client';

import React, { useState } from 'react';
import {
  MonopolyGameState,
  MONOPOLY_BOARD_TILES,
  MONOPOLY_GROUP_META,
} from '@gamehouse/shared';
import { Modal } from '../../../components/ui/Modal';
import { Button } from '../../../components/ui/Button';
import { ArrowLeftRight, Check, X } from 'lucide-react';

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
      return !MONOPOLY_GROUP_META[tile.group].tileIndices.some((idx) => (gameState.properties[idx]?.houses ?? 0) > 0);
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
    <Modal isOpen={isOpen} onClose={onClose} title="🤝 Negosiasi Trade Aset">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3 max-h-[70vh] overflow-y-auto pr-1">
        <div>
          <label className="text-[11px] font-bold uppercase text-slate-400 block mb-1">Partner Trade</label>
          <select
            value={activeTargetId}
            onChange={(e) => {
              setTargetId(e.target.value);
              setRequestProps([]);
              setRequestCash(0);
              setRequestJail(0);
            }}
            className="w-full px-3 py-2 rounded-xl bg-surface-elevated border border-slate-700 text-xs font-bold text-white"
          >
            {otherPlayers.map((p) => (
              <option key={p.playerId} value={p.playerId}>
                {p.nickname} (${p.cash})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* My Offer */}
          <div className="p-3 rounded-xl bg-emerald-950/25 border border-emerald-500/30 flex flex-col gap-2">
            <h4 className="text-xs font-black text-emerald-300">Anda Tawarkan:</h4>
            <div>
              <span className="text-[10px] text-slate-400">Uang Tunai (maks ${me?.cash || 0})</span>
              <input
                type="number"
                min={0}
                max={me?.cash || 0}
                value={offerCash}
                onChange={(e) => setOfferCash(Number(e.target.value) || 0)}
                className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-bold text-white"
              />
            </div>
            {(me?.jailFreeCards || 0) > 0 && (
              <label className="flex items-center gap-2 text-[11px] text-amber-300 font-bold">
                <input
                  type="checkbox"
                  checked={offerJail > 0}
                  onChange={(e) => setOfferJail(e.target.checked ? 1 : 0)}
                />
                🎫 Kartu Bebas Penjara
              </label>
            )}
            <div className="flex flex-col gap-1 max-h-32 overflow-y-auto">
              {myTradeable.length === 0 ? (
                <span className="text-[10px] text-slate-500">Tidak ada properti bebas bangunan</span>
              ) : (
                myTradeable.map((p) => {
                  const t = MONOPOLY_BOARD_TILES[p.tileIndex];
                  const active = offerProps.includes(p.tileIndex);
                  return (
                    <button
                      key={p.tileIndex}
                      type="button"
                      onClick={() => toggleProp(offerProps, setOfferProps, p.tileIndex)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold text-left border flex justify-between ${
                        active
                          ? 'bg-emerald-600/30 border-emerald-400 text-white'
                          : 'bg-slate-900/70 border-slate-800 text-slate-300'
                      }`}
                    >
                      <span className="truncate">{t?.name}</span>
                      <span>${t?.price}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Requested */}
          <div className="p-3 rounded-xl bg-amber-950/25 border border-amber-500/30 flex flex-col gap-2">
            <h4 className="text-xs font-black text-amber-300">Anda Minta dari {target?.nickname}:</h4>
            <div>
              <span className="text-[10px] text-slate-400">Uang Tunai (maks ${target?.cash || 0})</span>
              <input
                type="number"
                min={0}
                max={target?.cash || 0}
                value={requestCash}
                onChange={(e) => setRequestCash(Number(e.target.value) || 0)}
                className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-bold text-white"
              />
            </div>
            {(target?.jailFreeCards || 0) > 0 && (
              <label className="flex items-center gap-2 text-[11px] text-amber-300 font-bold">
                <input
                  type="checkbox"
                  checked={requestJail > 0}
                  onChange={(e) => setRequestJail(e.target.checked ? 1 : 0)}
                />
                🎫 Kartu Bebas Penjara
              </label>
            )}
            <div className="flex flex-col gap-1 max-h-32 overflow-y-auto">
              {targetTradeable.length === 0 ? (
                <span className="text-[10px] text-slate-500">Target belum punya properti bebas bangunan</span>
              ) : (
                targetTradeable.map((p) => {
                  const t = MONOPOLY_BOARD_TILES[p.tileIndex];
                  const active = requestProps.includes(p.tileIndex);
                  return (
                    <button
                      key={p.tileIndex}
                      type="button"
                      onClick={() => toggleProp(requestProps, setRequestProps, p.tileIndex)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold text-left border flex justify-between ${
                        active
                          ? 'bg-amber-600/30 border-amber-400 text-white'
                          : 'bg-slate-900/70 border-slate-800 text-slate-300'
                      }`}
                    >
                      <span className="truncate">{t?.name}</span>
                      <span>${t?.price}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        <Button type="submit" variant="orange" size="md" glow icon={<ArrowLeftRight className="w-4 h-4" />} className="font-black">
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
    <div className="w-full rounded-2xl bg-indigo-950/90 border-2 border-indigo-400/70 p-3 shadow-xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="text-xs">
          <span className="font-black text-indigo-300 block">
            🤝 Tawaran Trade: {from?.nickname} ➔ {to?.nickname}
          </span>
          <div className="text-[11px] text-slate-200 mt-1 space-y-0.5">
            <div>
              <strong className="text-emerald-300">Memberi:</strong>{' '}
              {trade.offerCash > 0 ? `$${trade.offerCash}` : ''}
              {trade.offerProperties.length > 0 ? ` ${formatProps(trade.offerProperties)}` : ''}
              {trade.offerJailCards > 0 ? ` 🎫×${trade.offerJailCards}` : ''}
              {trade.offerCash === 0 && trade.offerProperties.length === 0 && trade.offerJailCards === 0 ? '—' : ''}
            </div>
            <div>
              <strong className="text-amber-300">Meminta:</strong>{' '}
              {trade.requestCash > 0 ? `$${trade.requestCash}` : ''}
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
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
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
