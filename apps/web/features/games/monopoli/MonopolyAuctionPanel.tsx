'use client';

import React, { useEffect, useState } from 'react';
import {
  MonopolyGameState,
  MONOPOLY_BOARD_TILES,
  MONOPOLY_GROUP_META,
} from '@gamehouse/shared';
import { Gavel } from 'lucide-react';

interface MonopolyAuctionPanelProps {
  gameState: MonopolyGameState;
  myPlayerId: string;
  onBid: (amount: number) => void;
  onPass: () => void;
}

export const MonopolyAuctionPanel: React.FC<MonopolyAuctionPanelProps> = ({
  gameState,
  myPlayerId,
  onBid,
  onPass,
}) => {
  const auction = gameState.auction;
  const [secondsLeft, setSecondsLeft] = useState(12);

  useEffect(() => {
    if (!auction) return;
    const update = () => {
      setSecondsLeft(Math.max(0, Math.ceil((auction.expiresAt - Date.now()) / 1000)));
    };
    update();
    const iv = setInterval(update, 250);
    return () => clearInterval(iv);
  }, [auction?.expiresAt, auction]);

  if (!auction || gameState.phase !== 'auction') return null;

  const tile = MONOPOLY_BOARD_TILES[auction.tileIndex];
  const myPlayer = gameState.players[myPlayerId];
  const hasPassed = auction.passedPlayerIds.includes(myPlayerId);
  const isHighestBidder = auction.highestBidderId === myPlayerId;
  const isEligible = Boolean(
    myPlayer && !myPlayer.isBankrupt && auction.activeBidderIds.includes(myPlayerId) && !hasPassed
  );
  const minNextBid = auction.highestBid === 0 ? 10 : auction.highestBid + 10;
  const highestName = auction.highestBidderId
    ? gameState.players[auction.highestBidderId]?.nickname || 'Pemain'
    : 'Belum ada penawar';
  const groupColor = tile?.group ? MONOPOLY_GROUP_META[tile.group].hex : '#f59e0b';

  return (
    <div className="w-full rounded-2xl bg-slate-900/95 border-2 border-amber-500/60 p-3.5 shadow-2xl">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-300">
            <Gavel className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: groupColor }} />
              <h4 className="text-xs sm:text-sm font-black text-white">
                Lelang: {tile?.name}
              </h4>
            </div>
            <p className="text-[10px] text-slate-400">
              Harga Normal: ${tile?.price} • Penawar tertinggi: <strong className="text-amber-300">{highestName}</strong>
            </p>
          </div>
        </div>
        <div className="text-right">
          <span className="text-lg font-black text-emerald-400 block leading-none">${auction.highestBid}</span>
          <span className={`text-[10px] font-black ${secondsLeft <= 4 ? 'text-rose-400 animate-pulse' : 'text-slate-400'}`}>
            ⏱ {secondsLeft}s
          </span>
        </div>
      </div>

      {isEligible ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {[10, 25, 50, 100].map((inc) => {
            const targetBid = auction.highestBid === 0 ? Math.max(10, inc) : auction.highestBid + inc;
            const disabled = isHighestBidder || !myPlayer || myPlayer.cash < targetBid;
            return (
              <button
                key={inc}
                type="button"
                disabled={disabled}
                onClick={() => onBid(targetBid)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  disabled
                    ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md active:scale-95'
                }`}
              >
                {auction.highestBid === 0 ? `Bid $${targetBid}` : `+$${inc} ($${targetBid})`}
              </button>
            );
          })}
          <button
            type="button"
            disabled={isHighestBidder}
            onClick={onPass}
            className={`ml-auto px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
              isHighestBidder
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 cursor-default'
                : 'bg-rose-600/25 hover:bg-rose-600/40 text-rose-300 border border-rose-500/40'
            }`}
          >
            {isHighestBidder ? '👑 Penawar Tertinggi' : 'Mundur (Pass)'}
          </button>
        </div>
      ) : (
        <p className="text-xs font-bold text-slate-400">
          {hasPassed ? 'Anda sudah mundur dari lelang ini.' : `Menunggu penawaran (min $${minNextBid})...`}
        </p>
      )}
    </div>
  );
};
