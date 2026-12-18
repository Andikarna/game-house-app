'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore } from '../../../stores/useGameStore';
import {
  MonopolyGameState,
  MONOPOLY_BOARD_TILES,
  MONOPOLY_GROUP_META,
  MONOPOLY_PLAYER_LIMITS,
  formatRupiah,
} from '@gamehouse/shared';
import { MONOPOLY_THEME, getMonopolyPlayerPalette } from './monopolyTheme';
import { MonopolyBackdrop } from './MonopolyBackdrop';
import { Monopoly3DBuildingPreview } from './Monopoly3DBuildingPreview';
import { MonopolyBoard25D } from './MonopolyBoard25D';
import { MonopolyDice } from './MonopolyDice';
import { MonopolyTurnHUD, MonopolySkillArt, MONOPOLY_SKILL_DETAILS } from './MonopolyTurnHUD';
import { MonopolyTileInspectorModal, MonopolyPortfolioModal } from './MonopolyPropertyModal';
import { MonopolyResultModal } from './MonopolyResultModal';
import { MonopolyEventPopup } from './MonopolyEventPopup';
import { LudoChatBox } from '../ludo/LudoChatBox';
import { VoteKickModal, ActiveVoteKickBanner } from '../ludo/VoteKickModal';
import { EmotePicker } from '../../../components/emotes/EmotePicker';
import { FloatingEmoteLayer } from '../../../components/emotes/FloatingEmoteLayer';
import { soundManager } from '../../../components/audio/SoundManager';
import { getMonopolyTileMedia, getMonopolyBuildingArt } from './monopolyTileMedia';
import { MusicControl } from '../../../components/audio/MusicControl';
import { getGlobalSocket } from '../../../hooks/useSocket';
import {
  LogOut,
  UserMinus,
  Building2,
  AlertTriangle,
  Sparkles,
  Eye,
  MapPin,
  Crown,
  Hammer,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';

export const MonopolyView: React.FC = () => {
  const {
    socket,
    room,
    playerId,
    gameState,
    gameResults,
    setGameResults,
  } = useGameStore();

  const isHost = room?.hostId === playerId;
  const [isVoteKickModalOpen, setIsVoteKickModalOpen] = useState(false);
  const [isAnimatingBoard, setIsAnimatingBoard] = useState(false);
  const [completedMoveSeq, setCompletedMoveSeq] = useState(0);
  const [selectedTileIndex, setSelectedTileIndex] = useState<number | null>(null);
  const [isPortfolioOpen, setIsPortfolioOpen] = useState(false);

  const rawMonoState = gameState?.gameId === 'monopoli' ? (gameState as MonopolyGameState) : null;
  const latestMoveSeq = rawMonoState?.lastMove?.seq || 0;

  useEffect(() => {
    if (!rawMonoState?.lastMove) {
      setCompletedMoveSeq(0);
    }
  }, [rawMonoState?.lastMove]);

  const handleBoardBusyChange = (busy: boolean) => {
    setIsAnimatingBoard(busy);
    if (!busy && latestMoveSeq > 0) {
      setCompletedMoveSeq(latestMoveSeq);
    }
  };

  const effectiveAnimBusy = isAnimatingBoard || latestMoveSeq > completedMoveSeq;

  useEffect(() => {
    soundManager.playMonopolyBGM();
  }, []);

  const activeSocket = socket || getGlobalSocket();

  const sendAction = (payload: any) => {
    if (activeSocket) {
      activeSocket.emit('game:input', payload);
    }
  };

  const handlePlayAgain = () => {
    if (activeSocket && isHost) {
      activeSocket.emit('game:restart');
      setGameResults(null);
    }
  };

  const handleLeaveRoom = () => {
    if (activeSocket) {
      activeSocket.emit('room:leave');
      window.location.href = '/';
    }
  };

  if (!gameState || gameState.gameId !== 'monopoli') {
    return (
      <div
        className="flex flex-col items-center justify-center min-h-screen text-[#AFC0D8] gap-3"
        style={{
          backgroundColor: MONOPOLY_THEME.bg.midnightNavy,
          backgroundImage: 'linear-gradient(155deg, #101A35 0%, #183B72 52%, #101A35 100%)',
        }}
      >
        <span className="text-4xl animate-bounce">🎩</span>
        <span className="font-bold text-sm text-[#F8FAFC]">Menyiapkan Papan Monopoli Nusantara...</span>
      </div>
    );
  }

  const monoState = gameState as MonopolyGameState;
  const isMyTurn = monoState.currentTurnPlayerId === playerId;
  const myPlayer = monoState.players[playerId];
  const currentTurnPlayer = monoState.players[monoState.currentTurnPlayerId];
  const activeColorPalette = getMonopolyPlayerPalette(monoState.currentTurnColor);

  const pendingTile =
    monoState.pendingTileIndex !== null ? MONOPOLY_BOARD_TILES[monoState.pendingTileIndex] : null;
  const pendingGroupMeta = pendingTile?.group ? MONOPOLY_GROUP_META[pendingTile.group] : null;
  const pendingMedia = pendingTile ? getMonopolyTileMedia(pendingTile.index) : null;
  const canAffordPending = Boolean(pendingTile?.price && myPlayer && myPlayer.cash >= pendingTile.price);

  const buildTileIdx =
    monoState.phase === 'build_decision'
      ? (monoState.buildableTileIndex ?? myPlayer?.position ?? null)
      : null;
  const buildTile = buildTileIdx !== null ? MONOPOLY_BOARD_TILES[buildTileIdx] : null;
  const buildProp = buildTileIdx !== null ? monoState.properties[buildTileIdx] : null;
  const buildMedia = buildTile ? getMonopolyTileMedia(buildTile.index) : null;
  const buildLandmark = buildTile ? getMonopolyBuildingArt(buildTile.index) : null;
  const canAffordHouse = Boolean(
    buildTile?.type === 'property' &&
      buildTile?.houseCost &&
      myPlayer &&
      myPlayer.cash >= buildTile.houseCost &&
      buildProp &&
      buildProp.houses < 4 &&
      monoState.availableHouses > 0
  );
  const canUpgradeHotel = Boolean(
    buildTile?.type === 'property' &&
      buildTile?.houseCost &&
      myPlayer &&
      myPlayer.cash >= buildTile.houseCost &&
      buildProp &&
      buildProp.houses === 4 &&
      !monoState.builtTilesThisTurn?.includes(buildTile.index) &&
      monoState.availableHotels > 0
  );

  const takeoverTileIdx =
    monoState.phase === 'takeover_decision'
      ? (monoState.pendingTileIndex ?? myPlayer?.position ?? null)
      : null;
  const takeoverTile = takeoverTileIdx !== null ? MONOPOLY_BOARD_TILES[takeoverTileIdx] : null;
  const takeoverProp = takeoverTileIdx !== null ? monoState.properties[takeoverTileIdx] : null;
  const takeoverOwner = takeoverProp?.ownerId ? monoState.players[takeoverProp.ownerId] : null;
  const takeoverMedia = takeoverTile ? getMonopolyTileMedia(takeoverTile.index) : null;
  const takeoverCost =
    monoState.takeoverCost ??
    (takeoverTile?.price
      ? takeoverTile.price + (takeoverProp?.houses || 0) * (takeoverTile.houseCost || 0)
      : 0);
  const canAffordTakeover = Boolean(
    takeoverCost > 0 && myPlayer && myPlayer.cash >= takeoverCost && takeoverProp && takeoverProp.houses < 5
  );

  const showCenterBuy = Boolean(isMyTurn && monoState.phase === 'buy_decision' && pendingTile && !effectiveAnimBusy);
  const showCenterBuild = Boolean(isMyTurn && monoState.phase === 'build_decision' && buildTile && buildProp && !effectiveAnimBusy);
  const showCenterTakeover = Boolean(
    isMyTurn && monoState.phase === 'takeover_decision' && takeoverTile && takeoverProp && !effectiveAnimBusy
  );
  const myStandTile = myPlayer ? MONOPOLY_BOARD_TILES[myPlayer.position] : null;
  const showCenterDrawCard = Boolean(
    isMyTurn &&
      monoState.phase === 'draw_card_decision' &&
      monoState.pendingCardDeck &&
      myStandTile &&
      myStandTile.type === monoState.pendingCardDeck &&
      !effectiveAnimBusy
  );
  const showCenterCardSwap = Boolean(
    isMyTurn && monoState.phase === 'card_swap_decision' && monoState.pendingHeldCard && !effectiveAnimBusy
  );
  const showCenterSkillCardDecision = Boolean(isMyTurn && monoState.phase === 'skill_card_decision' && monoState.pendingSkillCard && !effectiveAnimBusy);
  const showCenterSkillTarget = Boolean(isMyTurn && monoState.phase === 'skill_target_decision' && monoState.pendingSkillChoice && !effectiveAnimBusy);
  const showOptionalSkill = Boolean(isMyTurn && monoState.phase === 'skill_use_decision' && !effectiveAnimBusy);
  const showCenterFineDecision = Boolean(
    isMyTurn && monoState.phase === 'fine_decision' && monoState.pendingFine && !effectiveAnimBusy
  );
  const isMyDebt = monoState.phase === 'debt_resolution' && monoState.debt?.debtorId === playerId;
  const showCenterDebt = Boolean(isMyDebt && !effectiveAnimBusy);
  const showCenterTurnEnd = Boolean(isMyTurn && monoState.phase === 'turn_end' && !effectiveAnimBusy);
  const turnEndTile =
    showCenterTurnEnd && myPlayer?.hasPassedStart && !myPlayer.inJail
      ? MONOPOLY_BOARD_TILES[myPlayer.position]
      : null;
  const turnEndProp = turnEndTile ? monoState.properties[turnEndTile.index] : null;
  const canTurnEndBuildHouse = Boolean(
    turnEndTile?.type === 'property' &&
      turnEndTile.houseCost &&
      turnEndProp?.ownerId === playerId &&
      !turnEndProp.isMortgaged &&
      turnEndProp.houses < 4 &&
      myPlayer &&
      myPlayer.cash >= turnEndTile.houseCost &&
      monoState.availableHouses > 0
  );
  const canTurnEndUpgradeHotel = Boolean(
    turnEndTile?.type === 'property' &&
      turnEndTile.houseCost &&
      turnEndProp?.ownerId === playerId &&
      !turnEndProp.isMortgaged &&
      turnEndProp.houses === 4 &&
      !monoState.builtTilesThisTurn?.includes(turnEndTile.index) &&
      myPlayer &&
      myPlayer.cash >= turnEndTile.houseCost &&
      monoState.availableHotels > 0
  );
  const hasBlockingDecisionCard =
    showCenterSkillCardDecision ||
    showCenterSkillTarget ||
    showOptionalSkill ||
    showCenterBuy ||
    showCenterBuild ||
    showCenterTakeover ||
    showCenterDrawCard ||
    showCenterCardSwap ||
    showCenterFineDecision ||
    showCenterDebt;

  const centerFeltOverlay = (
    <div
      className={`w-full h-full flex flex-col items-center justify-between gap-1 sm:gap-2 p-1 sm:p-4 ${
        hasBlockingDecisionCard ? 'overflow-y-auto scrollbar-none' : 'overflow-visible'
      }`}
    >
      {/* Top Felt Banner: Active Turn & Last Move Notice */}
      <div className="w-full max-w-[340px] shrink-0 rounded-lg sm:rounded-xl bg-[#17243D]/90 backdrop-blur-md border border-[#385276] px-2 py-1 sm:px-3 sm:py-1.5 shadow-[0_8px_22px_rgba(16,26,53,0.45)] text-center">
        <div className="flex items-center justify-center gap-1.5 text-[9px] sm:text-[11px] font-black uppercase tracking-wider">
          <span
            className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full shrink-0"
            style={{ backgroundColor: activeColorPalette.hex }}
          />
          <span className={isMyTurn ? 'text-[#FBBF24]' : 'text-[#F8FAFC]'}>
            {isMyTurn ? 'Giliran Anda!' : `Giliran ${currentTurnPlayer?.nickname || 'Pemain'}`}
          </span>
          {monoState.turnTimeRemaining > 0 && (
            <span
              className={`text-[9px] sm:text-[10px] font-mono ${
                monoState.turnTimeRemaining <= 10 ? 'text-[#FB7185] animate-pulse font-black' : 'text-[#AFC0D8]'
              }`}
            >
              • {monoState.turnTimeRemaining}s
            </span>
          )}
        </div>
        <p className="text-[9px] sm:text-[11px] text-[#AFC0D8] leading-tight sm:leading-snug line-clamp-2 mt-0.5">
          {monoState.lastMoveNotice}
        </p>
      </div>

      {/* Middle Felt Arena: Tossed 3D Dice OR Centered Action / Decision Cards */}
      <div className="w-full flex-1 flex flex-col items-center justify-center min-h-0">
        {/* Keep MonopolyDice mounted continuously (hidden during decision modals) so self-POV dice roll animation never resets! */}
        <div
          className={`w-full max-w-[300px] flex-col items-center gap-2 ${
            hasBlockingDecisionCard ? 'hidden' : 'flex'
          }`}
        >
          <MonopolyDice
            dice={monoState.dice}
            moveSeq={monoState.lastMove?.seq || 0}
            isCardMove={Boolean(monoState.lastMove?.cardDrawn)}
            canRoll={monoState.phase === 'roll'}
            isMyTurn={isMyTurn}
            turnColor={monoState.currentTurnColor}
            turnTimeRemaining={monoState.turnTimeRemaining}
            isBusy={effectiveAnimBusy}
            onRoll={() => sendAction({ action: 'roll-dice' })}
            label={myPlayer?.inJail && monoState.phase === 'roll' ? 'LEMPAR (CARI KEMBAR)' : undefined}
          />

          {isMyTurn && monoState.gameMode === 'monopoli-card-exclusive' && ((myPlayer?.skillCards?.length || 0) > 0 || monoState.phase === 'skill_target_decision') && (
            <section className="w-full rounded-xl border border-amber-400/40 bg-[#13243a]/95 p-2.5 shadow-lg">
              <div className="mb-2 flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-amber-200">
                <span>🃏 Skill Otomatis</span><span>{myPlayer.skillCards.length}/2</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {myPlayer.skillCards.map((skill, idx) => {
                  const meta = MONOPOLY_SKILL_DETAILS[skill];
                  return (
                    <motion.span
                      key={`${skill}-${idx}`}
                      whileHover={{ scale: 1.04, y: -1 }}
                      className="flex items-center gap-1.5 rounded-lg border border-amber-300/40 bg-gradient-to-br from-amber-500/20 to-[#183B72]/60 px-2 py-1 text-[10px] font-bold text-amber-100 shadow-sm"
                    >
                      <MonopolySkillArt skill={skill} compact />
                      {meta?.title || skill}
                    </motion.span>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[9px] text-slate-400">Skill aktif otomatis dan selalu menjalankan efek saat syaratnya terpenuhi. Jika skill meminta tujuan, klik petak langsung di map.</p>
            </section>
          )}

          {/* Jail Bail / Free Cards */}
          {isMyTurn && monoState.phase === 'roll' && myPlayer?.inJail && !effectiveAnimBusy && (
              <div className="w-full flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={myPlayer.cash < MONOPOLY_PLAYER_LIMITS.jailBail}
                  onClick={() => sendAction({ action: 'pay-jail-bail' })}
                  className={`flex-1 py-1.5 px-2.5 rounded-xl text-[11px] font-black cursor-pointer ${
                    myPlayer.cash >= MONOPOLY_PLAYER_LIMITS.jailBail
                      ? MONOPOLY_THEME.actions.primary
                      : 'bg-[#203250] border border-[#385276] text-[#AFC0D8]/50 cursor-not-allowed'
                  }`}
                >
                  💵 Jaminan ({formatRupiah(MONOPOLY_PLAYER_LIMITS.jailBail, true)})
                </button>
                {myPlayer.heldCard === 'free_fine' && (
                  <button
                    type="button"
                    onClick={() => sendAction({ action: 'resolve-fine-card', useCard: true })}
                    className={`flex-1 py-1.5 px-2.5 rounded-xl text-[11px] font-black cursor-pointer ${MONOPOLY_THEME.actions.purple}`}
                  >
                    🛡️ Bebas Denda 1×
                  </button>
                )}
                {(myPlayer.heldCard === 'free_jail' || myPlayer.jailFreeCards > 0) && (
                  <button
                    type="button"
                    onClick={() => sendAction({ action: 'use-jail-card' })}
                    className={`flex-1 py-1.5 px-2.5 rounded-xl text-[11px] font-black cursor-pointer ${MONOPOLY_THEME.actions.warning}`}
                  >
                    🗝️ Bebas Penjara 1×
                  </button>
                )}
              </div>
            )}

            {/* End Turn Action */}
            {showCenterTurnEnd && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full flex flex-wrap items-center gap-1.5 mt-1"
              >
                {(canTurnEndBuildHouse || canTurnEndUpgradeHotel) && turnEndTile && (
                  <button
                    type="button"
                    onClick={() =>
                      sendAction({
                        action: canTurnEndUpgradeHotel ? 'upgrade-hotel' : 'build-house',
                        tileIndex: turnEndTile.index,
                      })
                    }
                    className={`w-full py-1.5 px-3 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                      canTurnEndUpgradeHotel ? MONOPOLY_THEME.actions.warning : MONOPOLY_THEME.actions.purple
                    }`}
                  >
                    <Hammer className="w-3.5 h-3.5" />
                    {canTurnEndUpgradeHotel
                      ? `🏨 Bangun Hotel di ${turnEndTile.shortName} (${formatRupiah(turnEndTile.houseCost || 0, true)})`
                      : `🏠 +1 Rumah di ${turnEndTile.shortName} (${formatRupiah(turnEndTile.houseCost || 0, true)})`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsPortfolioOpen(true)}
                  className={`py-2 px-3 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer ${MONOPOLY_THEME.actions.secondary}`}
                >
                  <Building2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                  Aset
                </button>
                <button
                  type="button"
                  onClick={() => sendAction({ action: 'end-turn' })}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${MONOPOLY_THEME.actions.primary}`}
                >
                  <span>✅ Akhiri Giliran</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            )}
          </div>
        {/* Keep End Turn outside hidden dice block */}

        {/* Decision 1: Buy Unowned Property */}
        {showCenterBuy && pendingTile && (
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-[330px] rounded-xl sm:rounded-2xl overflow-hidden border-2 border-[#FBBF24]/75 bg-[#17243D]/95 shadow-[0_20px_50px_rgba(16,26,53,0.78)]"
          >
            <div className="h-1 sm:h-1.5 w-full" style={{ background: pendingGroupMeta ? pendingGroupMeta.hex : '#385276' }} />
            <div className="relative h-14 sm:h-24 w-full overflow-hidden border-b border-[#385276]">
              {pendingMedia && (
                <img src={pendingMedia.photo} alt={pendingTile.name} className="w-full h-full object-cover" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#101A35] via-[#17243D]/60 to-[#101A35]/25" />
              <div className="absolute top-1.5 sm:top-2 left-2 sm:left-2.5 right-2 sm:right-2.5 flex items-center justify-between gap-2">
                <span
                  className="text-[8px] sm:text-[9px] font-black uppercase tracking-wider text-[#F8FAFC] px-1.5 sm:px-2 py-0.5 rounded-full border border-white/25 backdrop-blur-md"
                  style={{ backgroundColor: pendingGroupMeta ? `${pendingGroupMeta.hex}dd` : 'rgba(23,36,61,0.88)' }}
                >
                  {pendingGroupMeta ? pendingGroupMeta.label : 'Properti Kosong'}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedTileIndex(pendingTile.index)}
                  className="px-1.5 sm:px-2 py-0.5 rounded-lg bg-[#17243D]/85 hover:bg-[#203250] border border-[#385276] text-[#F8FAFC] text-[9px] sm:text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-2.5 h-2.5 sm:w-3 sm:h-3" /> Detail
                </button>
              </div>
              <div className="absolute bottom-1 sm:bottom-1.5 left-2 sm:left-2.5 right-2 sm:right-2.5 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="text-xs sm:text-sm font-black text-[#F8FAFC] truncate">{pendingTile.name}</h4>
                  {pendingMedia && (
                    <span className="hidden sm:flex items-center gap-1 text-[9px] font-semibold text-[#FDE68A] truncate">
                      <MapPin className="w-2.5 h-2.5 text-[#FBBF24] shrink-0" /> {pendingMedia.locationLabel}
                    </span>
                  )}
                </div>
                <span className="text-sm sm:text-lg">{pendingTile.cityBadge || '🏠'}</span>
              </div>
            </div>
            <div className="p-2 sm:p-2.5 space-y-1.5 sm:space-y-2">
              <div className="flex items-center justify-between text-[10px] sm:text-xs">
                <span className="text-[#AFC0D8] font-bold">Harga Sertifikat:</span>
                <strong className="text-xs sm:text-sm text-[#16B981] font-black">{formatRupiah(pendingTile.price || 0)}</strong>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={!canAffordPending}
                  onClick={() => sendAction({ action: 'buy-property' })}
                  className={`py-1.5 sm:py-2 px-2 sm:px-2.5 rounded-xl text-[10px] sm:text-[11px] font-black cursor-pointer ${
                    canAffordPending
                      ? MONOPOLY_THEME.actions.primary
                      : 'bg-[#203250] border border-[#385276] text-[#AFC0D8]/50 cursor-not-allowed'
                  }`}
                >
                  💰 Beli ({formatRupiah(pendingTile.price || 0, true)})
                </button>
                <button
                  type="button"
                  onClick={() => sendAction({ action: 'skip-buy' })}
                  className={`py-1.5 sm:py-2 px-2 sm:px-2.5 rounded-xl text-[10px] sm:text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer ${MONOPOLY_THEME.actions.secondary}`}
                >
                  ⏭️ Lewati
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* Decision 2: Build Houses (Max 4) or Upgrade Hotel (Only when arriving/taking over with 4 houses) */}
        {showCenterBuild && buildTile && buildProp && (
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-[340px] rounded-xl sm:rounded-2xl overflow-hidden border-2 border-[#16B981]/80 bg-[#17243D]/95 shadow-[0_20px_50px_rgba(16,26,53,0.82)] p-2 sm:p-3 space-y-1.5 sm:space-y-2.5"
          >
            <div className="flex items-center gap-2 sm:gap-2.5">
              <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-xl bg-[#0F1B33] border border-[#16B981]/50 overflow-hidden shrink-0 flex items-center justify-center">
                {buildProp.houses === 4 ? (
                  <Monopoly3DBuildingPreview
                    tileIndex={buildTile.index}
                    ownerColor={myPlayer?.color}
                    className="w-full h-full"
                  />
                ) : buildMedia ? (
                  <img src={buildMedia.photo} alt={buildTile.name} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-xl sm:text-2xl">{buildTile.cityBadge || '🏗️'}</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[8px] sm:text-[9px] font-black uppercase tracking-wider px-1.5 sm:px-2 py-0.5 rounded-full bg-[#16B981]/20 text-[#6EE7B7] border border-[#16B981]/45 inline-flex items-center gap-1">
                  <Hammer className="w-2.5 h-2.5" /> Bangun Di Properti Anda
                </span>
                <h4 className="text-xs sm:text-sm font-black text-[#F8FAFC] truncate mt-0.5 sm:mt-1">{buildTile.name}</h4>
                <p className="text-[9px] sm:text-[10px] text-[#AFC0D8]">
                  {buildProp.houses === 4
                    ? `4/4 Rumah lengkap! Siap bangun ${buildLandmark?.label || 'Hotel 3D'}`
                    : `Rumah saat ini: ${buildProp.houses}/4 ${'🏠'.repeat(buildProp.houses)} (Maks 4 Rumah)`}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between text-[10px] sm:text-xs px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-xl bg-[#203250] border border-[#385276]">
              <span className="text-[#AFC0D8] font-bold">Biaya Bangun:</span>
              <strong className="text-[#38BDF8] font-black">{formatRupiah(buildTile.houseCost || 0)}</strong>
            </div>

            <div>
              {buildProp.houses === 4 ? (
                <button
                  type="button"
                  disabled={!canUpgradeHotel}
                  onClick={() => sendAction({ action: 'upgrade-hotel', tileIndex: buildTile.index })}
                  className={`w-full py-1.5 sm:py-2 px-2 rounded-xl text-[10px] sm:text-[11px] font-black cursor-pointer ${
                    canUpgradeHotel
                      ? MONOPOLY_THEME.actions.warning
                      : 'bg-[#203250] border border-[#385276] text-[#AFC0D8]/50 cursor-not-allowed'
                  }`}
                >
                  🏨 Bangun Hotel ({formatRupiah(buildTile.houseCost || 0, true)})
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!canAffordHouse}
                  onClick={() => sendAction({ action: 'build-house', tileIndex: buildTile.index })}
                  className={`w-full py-1.5 sm:py-2 px-2 rounded-xl text-[10px] sm:text-[11px] font-black cursor-pointer ${
                    canAffordHouse
                      ? MONOPOLY_THEME.actions.primary
                      : 'bg-[#203250] border border-[#385276] text-[#AFC0D8]/50 cursor-not-allowed'
                  }`}
                >
                  🏠 +1 Rumah ({formatRupiah(buildTile.houseCost || 0, true)})
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => sendAction({ action: 'skip-build' })}
              className={`w-full py-1 sm:py-1.5 px-2.5 rounded-xl text-[10px] sm:text-[11px] font-black cursor-pointer ${MONOPOLY_THEME.actions.secondary}`}
            >
              ✅ Selesai / Lanjutkan
            </button>
          </motion.div>
        )}

        {/* Decision 3: Hostile Property Takeover (Replaces Trade; Blocked at Level-5 Hotel) */}
        {showCenterTakeover && takeoverTile && takeoverProp && (
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-[335px] rounded-xl sm:rounded-2xl overflow-hidden border-2 border-[#A78BFA]/85 bg-[#17243D]/95 shadow-[0_20px_50px_rgba(81,70,200,0.42)] p-2 sm:p-3 space-y-1.5 sm:space-y-2.5"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-12 h-12 rounded-xl overflow-hidden border border-[#A78BFA]/60 shrink-0 bg-[#203250]">
                {takeoverMedia && (
                  <img src={takeoverMedia.photo} alt={takeoverTile.name} className="w-full h-full object-cover" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#8065D8]/25 text-[#DDD6FE] border border-[#A78BFA]/50 inline-flex items-center gap-1">
                  <Crown className="w-2.5 h-2.5" /> Akuisisi Lahan Musuh!
                </span>
                <h4 className="text-sm font-black text-[#F8FAFC] truncate mt-1">{takeoverTile.name}</h4>
                <p className="text-[10px] text-[#AFC0D8] truncate">
                  Milik {takeoverOwner?.nickname || 'Lawan'} •{' '}
                  {takeoverProp.houses > 0 ? `${takeoverProp.houses} Rumah ikut diambil` : 'Tanah kosong'}
                </p>
              </div>
            </div>

            <div className="p-2 rounded-xl bg-[#203250] border border-[#385276] text-[11px] space-y-1">
              <div className="flex justify-between text-[#AFC0D8]">
                <span>Harga Tanah:</span>
                <span className="text-[#F8FAFC] font-bold">{formatRupiah(takeoverTile.price || 0)}</span>
              </div>
              {takeoverProp.houses > 0 && (
                <div className="flex justify-between text-[#AFC0D8]">
                  <span>Nilai {takeoverProp.houses} Rumah:</span>
                  <span className="text-[#F8FAFC] font-bold">
                    {formatRupiah(takeoverProp.houses * (takeoverTile.houseCost || 0))}
                  </span>
                </div>
              )}
              <div className="flex justify-between pt-1 border-t border-[#385276] font-black">
                <span className="text-[#A78BFA]">Total Akuisisi:</span>
                <span className="text-[#FBBF24]">{formatRupiah(takeoverCost)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={!canAffordTakeover}
                onClick={() => sendAction({ action: 'acquire-property' })}
                className={`py-2 px-2.5 rounded-xl text-[11px] font-black cursor-pointer ${
                  canAffordTakeover
                    ? MONOPOLY_THEME.actions.purple
                    : 'bg-[#203250] border border-[#385276] text-[#AFC0D8]/50 cursor-not-allowed'
                }`}
              >
                🏴‍☠️ Ambil Alih ({formatRupiah(takeoverCost, true)})
              </button>
              <button
                type="button"
                onClick={() => sendAction({ action: 'skip-takeover' })}
                className={`py-2 px-2.5 rounded-xl text-[11px] font-black cursor-pointer ${MONOPOLY_THEME.actions.secondary}`}
              >
                Lewati
              </button>
            </div>
          </motion.div>
        )}

        {/* Decision 4: Clickable Chance / Community Deck Stack */}
        {showCenterDrawCard && monoState.pendingCardDeck && (
          <motion.div
            initial={{ opacity: 0, scale: 0.88, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="w-full max-w-[300px] flex flex-col items-center gap-2.5"
          >
            <motion.button
              type="button"
              onClick={() => sendAction({ action: 'draw-card' })}
              whileHover={{ scale: 1.05, y: -4 }}
              whileTap={{ scale: 0.94 }}
              animate={{ y: [0, -5, 0] }}
              transition={{ repeat: Infinity, duration: 1.6, ease: 'easeInOut' }}
              className={`relative w-full p-2.5 sm:p-4 rounded-xl sm:rounded-2xl border-2 shadow-[0_18px_42px_rgba(16,26,53,0.75)] cursor-pointer overflow-hidden ${
                monoState.pendingCardDeck === 'chance'
                  ? 'bg-gradient-to-br from-[#FB923C] via-[#EA580C] to-[#9A3412] border-[#FFF4D6]'
                  : 'bg-gradient-to-br from-[#38BDF8] via-[#183B72] to-[#5146C8] border-[#FFF4D6]'
              }`}
            >
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: '220%' }}
                transition={{ repeat: Infinity, duration: 2.0, ease: 'easeInOut' }}
                className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent -skew-x-12 pointer-events-none"
              />
              <div className="relative flex flex-col items-center text-center gap-1.5">
                <span className="text-3xl drop-shadow">
                  {monoState.pendingCardDeck === 'chance' ? '❓' : '📦'}
                </span>
                <span className="text-xs font-black uppercase tracking-widest text-[#FFF4D6]">
                  {monoState.pendingCardDeck === 'chance' ? 'KARTU KESEMPATAN' : 'KARTU DANA UMUM'}
                </span>
                <span className="px-3 py-1 rounded-full bg-[#101A35]/65 border border-[#FFF4D6]/40 text-[11px] font-black text-[#FBBF24]">
                  ✨ Klik Tumpukan Kartu Ini!
                </span>
              </div>
            </motion.button>
            <p className="text-[10px] font-bold text-[#FDE68A] bg-[#17243D]/85 px-2.5 py-1 rounded-full border border-[#385276]">
              Atau klik langsung kotak kartu yang menyala di papan
            </p>
          </motion.div>
        )}

        {showCenterSkillCardDecision && monoState.pendingSkillCard && myPlayer && (
          <motion.section
            initial={{ opacity: 0, scale: 0.86, rotateY: -22 }}
            animate={{ opacity: 1, scale: 1, rotateY: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20 }}
            style={{ perspective: 900 }}
            className="w-full max-w-[350px] rounded-2xl border-2 border-amber-300/75 bg-gradient-to-b from-[#1C2F4F]/95 to-[#111E36]/95 p-3 shadow-[0_24px_60px_rgba(16,26,53,0.85)]"
          >
            <div className="mb-2 text-center text-xs font-black uppercase tracking-wider text-amber-200">🃏 Skill Baru dari START</div>
            <div className="mb-3 rounded-xl border border-amber-200/35 bg-amber-400/10 p-2 text-center">
              <MonopolySkillArt skill={monoState.pendingSkillCard} />
              <div className="mt-1.5 text-sm font-black text-white">{MONOPOLY_SKILL_DETAILS[monoState.pendingSkillCard]?.title || monoState.pendingSkillCard}</div>
              <p className="mt-0.5 text-[10px] text-amber-100/85">{MONOPOLY_SKILL_DETAILS[monoState.pendingSkillCard]?.description}</p>
            </div>
            <p className="mb-2 text-center text-[10px] text-slate-300">Slot penuh (maks. 2). Pilih kartu untuk diganti atau lewati:</p>
            <div className="grid grid-cols-1 gap-1.5">
              {myPlayer.skillCards.map((skill, index) => (
                <button
                  key={`${skill}-${index}`}
                  type="button"
                  onClick={() => sendAction({ action: 'replace-skill-card', replaceIndex: index })}
                  className="flex items-center gap-2 rounded-xl border border-amber-200/35 bg-amber-400/10 hover:bg-amber-400/20 p-2 text-left text-[11px] font-bold text-amber-50 transition-colors cursor-pointer"
                >
                  <MonopolySkillArt skill={skill} compact />
                  <span>Ganti <strong>{MONOPOLY_SKILL_DETAILS[skill]?.title || skill}</strong> → <strong>{MONOPOLY_SKILL_DETAILS[monoState.pendingSkillCard!]?.title}</strong></span>
                </button>
              ))}
              <button type="button" onClick={() => sendAction({ action: 'skip-skill-card' })} className={`rounded-xl px-3 py-2 text-[11px] font-black cursor-pointer ${MONOPOLY_THEME.actions.secondary}`}>Lewati kartu skill baru</button>
            </div>
          </motion.section>
        )}
        {showOptionalSkill && (
          <div className="w-full max-w-[330px] rounded-xl border-2 border-emerald-300/70 bg-[#17243D]/95 p-3 text-center space-y-2">
            <MonopolySkillArt skill="free_toll" />
            <div className="text-xs font-black text-emerald-200">Bebas Biaya & Ambil Alih</div>
            <p className="text-[11px] text-slate-200">Pakai skill untuk bebas sewa dan mengambil alih, atau simpan dan lanjutkan pembayaran sewa.</p>
            <div className="flex gap-2 justify-center">
              <button type="button" className={`py-2 px-3 rounded-xl text-xs font-black ${MONOPOLY_THEME.actions.primary}`} onClick={() => sendAction({ action: 'use-skill', use: true })}>Pakai skill</button>
              <button type="button" className={`py-2 px-3 rounded-xl text-xs font-black ${MONOPOLY_THEME.actions.secondary}`} onClick={() => sendAction({ action: 'use-skill', use: false })}>Simpan</button>
            </div>
          </div>
        )}
        {showCenterSkillTarget && monoState.pendingSkillChoice && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="w-full max-w-[330px] rounded-xl border-2 border-amber-300/70 bg-[#17243D]/95 p-2.5 text-center shadow-2xl space-y-1.5"
          >
            <MonopolySkillArt skill={monoState.pendingSkillChoice.skill} />
            <div className="text-xs font-black text-amber-200">
              {MONOPOLY_SKILL_DETAILS[monoState.pendingSkillChoice.skill]?.title} Aktif!
            </div>
            <div className="text-[11px] font-bold text-slate-200">
              {monoState.pendingSkillChoice.skill === 'black_hole' ? 'Pilih kota pintu masuk. Pintu keluar berada di kota milikmu.' : 'Klik langsung petak tujuan di papan permainan.'}
            </div>
          </motion.div>
        )}

        {/* Decision 5: Replace Held Card or Keep Old */}
        {showCenterCardSwap && monoState.pendingHeldCard && myPlayer && (
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-[335px] rounded-xl sm:rounded-2xl border-2 border-[#A78BFA]/85 bg-[#17243D]/95 shadow-[0_20px_50px_rgba(81,70,200,0.45)] p-2 sm:p-3 space-y-1.5 sm:space-y-2.5"
          >
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-[#5146C8]/40 border border-[#A78BFA]/60 flex items-center justify-center">
                <RefreshCw className="w-4 h-4 text-[#DDD6FE]" />
              </span>
              <div>
                <h4 className="text-xs font-black text-[#F8FAFC] uppercase tracking-wider">
                  Tukar Kartu Simpanan?
                </h4>
                <p className="text-[10px] text-[#AFC0D8]">Maksimal 1 kartu disimpan (1× pakai)</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[10px]">
              <div className="p-2 rounded-xl bg-[#203250] border border-[#385276]">
                <span className="text-[#AFC0D8] block font-bold">Kartu Saat Ini:</span>
                <strong className="text-[#F8FAFC] block mt-0.5">
                  {myPlayer.heldCard === 'free_jail' ? '🗝️ Bebas Penjara' : '🛡️ Bebas Biaya Denda'}
                </strong>
              </div>
              <div className="p-2 rounded-xl bg-[#5146C8]/25 border border-[#A78BFA]/60">
                <span className="text-[#DDD6FE] block font-bold">Kartu Baru:</span>
                <strong className="text-[#FBBF24] block mt-0.5">
                  {monoState.pendingHeldCard === 'free_jail' ? '🗝️ Bebas Penjara' : '🛡️ Bebas Biaya Denda'}
                </strong>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => sendAction({ action: 'replace-held-card', replace: true })}
                className={`py-2 px-2.5 rounded-xl text-[11px] font-black cursor-pointer ${MONOPOLY_THEME.actions.purple}`}
              >
                🔄 Ganti Kartu
              </button>
              <button
                type="button"
                onClick={() => sendAction({ action: 'replace-held-card', replace: false })}
                className={`py-2 px-2.5 rounded-xl text-[11px] font-black cursor-pointer ${MONOPOLY_THEME.actions.secondary}`}
              >
                ✋ Tetap Lama
              </button>
            </div>
          </motion.div>
        )}

        {/* Decision 6: Use Free-Fine Held Card (1x) or Pay Fine/Tax */}
        {showCenterFineDecision && monoState.pendingFine && (
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-[335px] rounded-xl sm:rounded-2xl border-2 border-[#16B981]/80 bg-[#17243D]/95 shadow-[0_20px_50px_rgba(16,26,53,0.8)] p-2 sm:p-3 space-y-1.5 sm:space-y-2.5"
          >
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-[#16B981]/25 border border-[#16B981]/60 flex items-center justify-center">
                <ShieldCheck className="w-4 h-4 text-[#6EE7B7]" />
              </span>
              <div className="min-w-0">
                <h4 className="text-xs font-black text-[#F8FAFC] uppercase tracking-wider truncate">
                  {monoState.pendingFine.reason}
                </h4>
                <p className="text-[11px] font-black text-[#FB7185]">
                  Tagihan: {formatRupiah(monoState.pendingFine.amount)}
                </p>
              </div>
            </div>

            <p className="text-[10px] text-[#AFC0D8] leading-snug">
              Anda memiliki <strong className="text-[#DDD6FE]">Kartu Bebas Biaya Denda (1×)</strong>. Gunakan untuk bebas biaya?
            </p>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => sendAction({ action: 'resolve-fine-card', useCard: true })}
                className={`py-2 px-2.5 rounded-xl text-[11px] font-black cursor-pointer ${MONOPOLY_THEME.actions.primary}`}
              >
                🛡️ Pakai Kartu (Gratis)
              </button>
              <button
                type="button"
                onClick={() => sendAction({ action: 'resolve-fine-card', useCard: false })}
                className={`py-2 px-2.5 rounded-xl text-[11px] font-black cursor-pointer ${MONOPOLY_THEME.actions.warning}`}
              >
                💸 Bayar {formatRupiah(monoState.pendingFine.amount, true)}
              </button>
            </div>
          </motion.div>
        )}

        {/* Decision 7: Debt Resolution */}
        {showCenterDebt && monoState.debt && (
          <div className="w-full max-w-[330px] p-2 sm:p-3 rounded-xl sm:rounded-2xl bg-[#17243D]/95 border-2 border-[#FB7185]/80 flex flex-col gap-1.5 sm:gap-2 shadow-[0_18px_40px_rgba(244,63,94,0.28)]">
            <div className="flex items-center gap-2 text-[#FDA4AF] text-xs font-black">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                Hutang Wajib: {formatRupiah(monoState.debt.amount)} ({monoState.debt.reason})
              </span>
            </div>
            <p className="text-[10px] text-[#AFC0D8] leading-snug">
              Tunai ({formatRupiah(myPlayer?.cash || 0)}) kurang. Buka <strong className="text-[#6EE7B7]">Aset</strong> untuk menjual atau menggadaikan properti. Bangkrut hanya terjadi jika seluruh aset dan kartu bebas biaya tidak cukup melunasi utang.
            </p>
            {myPlayer?.heldCard === 'free_fine' && (
              <button
                type="button"
                onClick={() => sendAction({ action: 'resolve-fine-card', useCard: true })}
                className={`w-full py-1.5 px-2 rounded-xl text-[11px] font-black cursor-pointer ${MONOPOLY_THEME.actions.purple}`}
              >
                🛡️ Pakai Kartu Bebas Biaya (Gratis 1×)
              </button>
            )}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setIsPortfolioOpen(true)}
                className={`py-1.5 px-2 rounded-xl text-[10px] font-black cursor-pointer ${MONOPOLY_THEME.actions.secondary}`}
              >
                🏠 Jual/Aset
              </button>
              <button
                type="button"
                disabled={!myPlayer || myPlayer.cash < monoState.debt.amount}
                onClick={() => sendAction({ action: 'pay-debt' })}
                className={`py-1.5 px-2 rounded-xl text-[10px] font-black cursor-pointer ${
                  myPlayer && myPlayer.cash >= monoState.debt.amount
                    ? MONOPOLY_THEME.actions.primary
                    : 'bg-[#203250] border border-[#385276] text-[#AFC0D8]/50 cursor-not-allowed'
                }`}
              >
                💸 Bayar
              </button>
              <button
                type="button"
                title="Aset akan dilikuidasi lebih dulu. Pemain hanya bangkrut jika hasilnya tetap tidak cukup untuk membayar utang."
                onClick={() => sendAction({ action: 'declare-bankruptcy' })}
                className={`py-1.5 px-2 rounded-xl text-[10px] font-black cursor-pointer ${MONOPOLY_THEME.actions.danger}`}
              >
                🏳️ Likuidasi / Bangkrut
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Felt Card Notice (Quick Preview of Last Drawn Card without Side Log Clutter) */}
      <AnimatePresence mode="wait">
        {monoState.lastCard && !hasBlockingDecisionCard && !effectiveAnimBusy && (
          <motion.div
            key={`center-card-${monoState.lastCard.id}-${monoState.lastMove?.seq || 0}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="w-full max-w-[330px] shrink-0 px-2.5 py-1.5 rounded-xl bg-[#17243D]/90 border border-[#385276] text-[10px] text-[#F8FAFC] flex items-center gap-1.5 truncate"
          >
            <span>{monoState.lastCard.deck === 'chance' ? '❓' : '📦'}</span>
            <strong className="text-[#FBBF24] shrink-0">{monoState.lastCard.title}:</strong>
            <span className="truncate text-[#AFC0D8]">{monoState.lastCard.description}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  return (
    <div
      className="min-h-screen w-full text-[#F8FAFC] flex flex-col items-center justify-between p-2 sm:p-4 pb-16 sm:pb-6 overflow-x-hidden relative select-none"
      style={{
        backgroundColor: MONOPOLY_THEME.bg.midnightNavy,
        backgroundImage: `
          radial-gradient(circle at 14% 18%, rgba(56, 189, 248, 0.25) 0%, transparent 45%),
          radial-gradient(circle at 86% 18%, rgba(167, 139, 250, 0.32) 0%, transparent 46%),
          radial-gradient(circle at 84% 84%, rgba(22, 185, 129, 0.26) 0%, transparent 48%),
          radial-gradient(circle at 18% 82%, rgba(251, 146, 60, 0.22) 0%, transparent 50%),
          linear-gradient(155deg, ${MONOPOLY_THEME.bg.midnightNavy} 0%, ${MONOPOLY_THEME.bg.royalBlue} 44%, #2B3380 76%, ${MONOPOLY_THEME.bg.midnightNavy} 100%)
        `,
      }}
    >
      {/* Lively Colorful Nusantara City & GameHouse Characters Backdrop */}
      <MonopolyBackdrop />

      {/* 1. COMPACT TOP HEADER */}
      <header className="w-full max-w-5xl flex items-center justify-between px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl sm:rounded-2xl bg-[#17243D]/90 backdrop-blur-md border border-[#385276] shadow-[0_10px_28px_rgba(16,26,53,0.45)] z-20 mb-1.5 sm:mb-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#5146C8]/40 to-[#183B72]/70 border border-[#385276] flex items-center justify-center text-xl">
            🎩
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-black text-[#F8FAFC] leading-tight flex items-center gap-1.5">
              <span>Monopoli Nusantara</span>
              <span className="hidden sm:inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded-full bg-[#16B8A6]/20 text-[#6EE7B7] border border-[#16B8A6]/45">
                <Sparkles className="w-2.5 h-2.5" /> 2D
              </span>
            </h3>
            <span className="text-[10px] text-[#AFC0D8] font-mono">
              Room: <strong className="text-[#FBBF24] font-black">{room?.code}</strong> •{' '}
              {monoState.gameMode === 'monopoli-cepat' ? 'Mode Cepat ⚡' : monoState.gameMode === 'monopoli-card-exclusive' ? 'Card Exclusive 🃏' : 'Klasik'} • Putaran #{monoState.turnNumber}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {myPlayer && !myPlayer.isBankrupt && (
            <button
              type="button"
              onClick={() => setIsPortfolioOpen(true)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-black transition-colors cursor-pointer ${MONOPOLY_THEME.actions.primary}`}
              title="Lihat Portofolio Properti Saya"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Properti</span>
            </button>
          )}

          {monoState.playerOrder.length > 2 && (
            <button
              type="button"
              onClick={() => setIsVoteKickModalOpen(true)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#F43F5E]/20 hover:bg-[#F43F5E]/35 border border-[#FB7185]/45 text-[#FDA4AF] text-[11px] font-black transition-colors cursor-pointer"
              title="Vote Kick pemain AFK"
            >
              <UserMinus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Kick</span>
            </button>
          )}

          <MusicControl compact />

          <button
            type="button"
            onClick={handleLeaveRoom}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#203250] hover:bg-[#E11D48]/30 border border-[#385276] hover:border-[#FB7185]/50 text-xs font-bold text-[#F8FAFC] hover:text-[#FDA4AF] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </header>

      {/* 2. PLAYER STRIP (4-6 PLAYERS) */}
      <MonopolyTurnHUD
        gameState={monoState}
        myPlayerId={playerId}
        isAnimatingBoard={effectiveAnimBusy}
      />

      {/* Animated Money, Rent, Acquisition & 3D Card Popups */}
      <MonopolyEventPopup
        gameState={monoState}
        myPlayerId={playerId}
        isAnimatingBoard={effectiveAnimBusy}
      />

      <div className="w-full max-w-5xl z-20 mb-1.5">
        <ActiveVoteKickBanner />
      </div>

      {/* 3. CENTERED PURE-2D BOARD ARENA (BOARD + CENTER FELT DICE & ACTIONS ONLY) */}
      <main className="w-full max-w-[780px] flex flex-col items-center gap-2 z-10 flex-1 justify-center">
        <MonopolyBoard25D
          gameState={monoState}
          myPlayerId={playerId}
          selectedTileIndex={selectedTileIndex}
          onSelectTile={(idx) => setSelectedTileIndex(idx)}
          skillTargetMode={isMyTurn && !effectiveAnimBusy && monoState.phase === 'skill_target_decision' ? (monoState.pendingSkillChoice?.skill as 'black_hole' | 'wall' | 'relocate_player') : null}
          onSkillTargetSelect={(idx) => { if (!effectiveAnimBusy && isMyTurn && monoState.phase === 'skill_target_decision') sendAction({ action: 'select-skill-target', targetTile: idx }); }}
          onClickDeck={(deck) => {
            if (!effectiveAnimBusy && isMyTurn && monoState.phase === 'draw_card_decision' && monoState.pendingCardDeck === deck) {
              sendAction({ action: 'draw-card' });
            }
          }}
          onAnimationBusyChange={handleBoardBusyChange}
          centerOverlay={centerFeltOverlay}
        />

        {/* Compact Bottom Utility Strip (neatly spaced above mobile fixed chat & emote buttons) */}
        <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-1.5 sm:gap-2 px-2.5 py-1.5 rounded-xl bg-[#101A35]/65 backdrop-blur-md border border-[#385276]/60">
          <p className="text-[10px] sm:text-[11px] text-[#E2E8F0] text-center sm:text-left">
            💡 Klik petak untuk lihat <strong className="text-[#FBBF24]">Sertifikat & Hotel 3D</strong>.
          </p>
          <div className="flex items-center gap-2 sm:ml-auto">
            {myPlayer && !myPlayer.isBankrupt && (
              <span className="text-[10px] sm:text-[11px] font-bold text-[#AFC0D8] px-2.5 py-1 rounded-xl bg-[#17243D]/90 border border-[#385276]">
                Total Aset: <strong className="text-[#16B981]">{formatRupiah(myPlayer.netWorth)}</strong>
              </span>
            )}
            <EmotePicker buttonPosition="inline" compact />
          </div>
        </div>

        <div className="w-full">
          <LudoChatBox />
        </div>
      </main>

      {/* Modals & Layers */}
      <MonopolyTileInspectorModal
        tileIndex={selectedTileIndex}
        gameState={monoState}
        myPlayerId={playerId}
        isMyTurn={isMyTurn}
        onClose={() => setSelectedTileIndex(null)}
        onAction={sendAction}
      />

      <MonopolyPortfolioModal
        isOpen={isPortfolioOpen}
        onClose={() => setIsPortfolioOpen(false)}
        gameState={monoState}
        myPlayerId={playerId}
        isMyTurn={isMyTurn || isMyDebt}
        onAction={sendAction}
      />

      <MonopolyResultModal
        isOpen={Boolean(gameResults && !effectiveAnimBusy)}
        results={gameResults}
        gameState={monoState}
        isHost={Boolean(isHost)}
        onPlayAgain={handlePlayAgain}
        onLeave={handleLeaveRoom}
      />

      <VoteKickModal
        isOpen={isVoteKickModalOpen}
        onClose={() => setIsVoteKickModalOpen(false)}
        gameState={monoState}
      />

      <FloatingEmoteLayer />
    </div>
  );
};
