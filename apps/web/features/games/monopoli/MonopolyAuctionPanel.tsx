'use client';

import React, { useEffect, useState } from 'react';
import {
  MonopolyGameState,
  MONOPOLY_BOARD_TILES,
  MONOPOLY_GROUP_META,
  MONOPOLY_PLAYER_LIMITS,
  formatRupiah,
  normalizeAvatarId,
} from '@gamehouse/shared';
import { ClimberAvatarIcon } from '../../../components/ui/AvatarSelector';
import { getMonopolyTileMedia } from './monopolyTileMedia';
import { MONOPOLY_THEME } from './monopolyTheme';
import { Gavel, Flame, MapPin } from 'lucide-react';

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
  const [secondsLeft, setSecondsLeft] = useState(MONOPOLY_PLAYER_LIMITS.auctionDurationSeconds);

  useEffect(() => {
    if (!auction) return;
    const update = () => {
      setSecondsLeft(Math.max(0, Math.ceil((auction.expiresAt - Date.now()) / 1000)));
    };
    update();
    const iv = setInterval(update, 200);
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
  const highestBidder = auction.highestBidderId ? gameState.players[auction.highestBidderId] : null;
  const groupColor = tile?.group ? MONOPOLY_GROUP_META[tile.group].hex : '#f59e0b';
  const tileMedia = tile ? getMonopolyTileMedia(tile.index) : null;
  const pct = Math.min(100, Math.max(0, (secondsLeft / MONOPOLY_PLAYER_LIMITS.auctionDurationSeconds) * 100));

  const bidIncrements = [10_000, 25_000, 50_000, 100_000];

  return (
    <div className="w-full rounded-2xl bg-gradient-to-br from-[#203250] via-[#17243D] to-[#183B72]/80 border-2 border-[#FBBF24]/75 p-3.5 shadow-[0_14px_34px_rgba(16,26,53,0.65)]">
      {/* Top Bar with Real Photo */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="relative w-14 h-12 rounded-xl border-2 overflow-hidden shadow-md shrink-0 bg-[#101A35]"
            style={{ borderColor: groupColor }}
          >
            {tileMedia ? (
              <img src={tileMedia.photo} alt={tile?.name || 'Properti'} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Gavel className="w-5 h-5 text-[#F8FAFC]" />
              </div>
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-[#FBBF24]/25 text-[#FDE68A] border border-[#FBBF24]/45">
                🔨 Balai Lelang
              </span>
              <span className="text-[10px] text-[#AFC0D8] truncate">
                Normal: {formatRupiah(tile?.price || 0, true)}
              </span>
            </div>
            <h4 className="text-sm font-black text-[#F8FAFC] truncate mt-0.5">{tile?.name}</h4>
            {tileMedia && (
              <span className="flex items-center gap-1 text-[9px] text-[#AFC0D8] truncate">
                <MapPin className="w-2.5 h-2.5 text-[#FBBF24] shrink-0" /> {tileMedia.locationLabel}
              </span>
            )}
          </div>
        </div>

        <div className="text-right shrink-0">
          <span className="text-base sm:text-lg font-black text-[#16B981] block leading-none">
            {formatRupiah(auction.highestBid, true)}
          </span>
          <span className={`text-[10px] font-black ${secondsLeft <= 4 ? 'text-[#FB7185] animate-pulse' : 'text-[#FBBF24]'}`}>
            ⏱ {secondsLeft}s
          </span>
        </div>
      </div>

      {/* Countdown progress */}
      <div className="w-full h-1.5 rounded-full bg-[#101A35] overflow-hidden mb-2.5">
        <div
          className="h-full bg-gradient-to-r from-[#FBBF24] to-[#FB923C] transition-all duration-200"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Highest bidder pill */}
      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#203250] border border-[#385276] mb-2.5">
        <span className="text-[10px] font-bold text-[#AFC0D8]">Penawar Tertinggi:</span>
        {highestBidder ? (
          <div className="flex items-center gap-1.5">
            <ClimberAvatarIcon avatar={normalizeAvatarId(highestBidder.avatar)} size={20} />
            <span className="text-xs font-black text-[#FBBF24]">{highestBidder.nickname}</span>
            <Flame className="w-3.5 h-3.5 text-[#FB923C]" />
          </div>
        ) : (
          <span className="text-xs font-bold text-[#AFC0D8]/70">Belum ada penawar</span>
        )}
      </div>

      {/* Bid Controls */}
      {isEligible ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {bidIncrements.map((inc) => {
            const targetBid = auction.highestBid === 0 ? inc : auction.highestBid + inc;
            const disabled = isHighestBidder || !myPlayer || myPlayer.cash < targetBid;
            return (
              <button
                key={inc}
                type="button"
                disabled={disabled}
                onClick={() => onBid(targetBid)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black transition-all cursor-pointer ${
                  disabled
                    ? 'bg-[#203250] border border-[#385276] text-[#AFC0D8]/50 cursor-not-allowed'
                    : `${MONOPOLY_THEME.actions.primary} active:scale-95`
                }`}
              >
                {auction.highestBid === 0 ? `Tawar ${formatRupiah(targetBid, true)}` : `+${formatRupiah(inc, true)}`}
              </button>
            );
          })}
          <button
            type="button"
            disabled={isHighestBidder}
            onClick={onPass}
            className={`ml-auto px-3 py-1.5 rounded-xl text-[11px] font-black transition-all cursor-pointer ${
              isHighestBidder
                ? 'bg-[#FBBF24]/20 text-[#FDE68A] border border-[#FBBF24]/45 cursor-default'
                : MONOPOLY_THEME.actions.danger
            }`}
          >
            {isHighestBidder ? '👑 Tertinggi' : 'Mundur'}
          </button>
        </div>
      ) : (
        <p className="text-xs font-bold text-[#AFC0D8] text-center py-1">
          {hasPassed
            ? 'Anda sudah mundur dari lelang ini.'
            : `Menunggu penawaran (min ${formatRupiah(
                auction.highestBid === 0
                  ? MONOPOLY_PLAYER_LIMITS.minAuctionBid
                  : auction.highestBid + MONOPOLY_PLAYER_LIMITS.auctionStep,
                true
              )})...`}
        </p>
      )}
    </div>
  );
};
