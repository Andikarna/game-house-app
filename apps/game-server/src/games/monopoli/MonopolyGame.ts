import {
  GameId,
  GameMode,
  RoomSettings,
  Player,
  GameResultData,
  PlayerGameResult,
  MonopolyColor,
  MonopolyColorGroup,
  MonopolyTileDef,
  MonopolyPropertyState,
  MonopolyPlayerState,
  MonopolyHeldCardType,
  MonopolyCardDef,
  MonopolyMoveEvent,
  MonopolyAuctionState,
  MonopolyTradeOffer,
  MonopolyDebtState,
  MonopolyTurnPhase,
  MonopolyLogEntry,
  MonopolyGameState,
  MonopolyInput,
  MonopolySkillId,
  MonopolySkillStructure,
  MonopolySkillEffectEvent,
  MONOPOLY_BOARD_TILES,
  MONOPOLY_CHANCE_CARDS,
  MONOPOLY_COMMUNITY_CARDS,
  MONOPOLY_GROUP_META,
  MONOPOLY_PLAYER_LIMITS,
  formatRupiah,
} from '@gamehouse/shared';
import { GameModule } from '../../core/GameModule';

const TURN_DURATION_SECONDS = MONOPOLY_PLAYER_LIMITS.turnDurationSeconds;
const AUCTION_DURATION_MS = MONOPOLY_PLAYER_LIMITS.auctionDurationSeconds * 1000;
const TRADE_DURATION_MS = 25000;
const MAX_LOGS = 30;

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export class MonopolyGame implements GameModule {
  public readonly id: GameId = 'monopoli';
  public readonly name: string = 'Monopoli Nusantara';
  public readonly minPlayers: number = MONOPOLY_PLAYER_LIMITS.minPlayers;
  public readonly maxPlayers: number = MONOPOLY_PLAYER_LIMITS.maxPlayers;
  public readonly availableModes: GameMode[] = ['monopoli-klasik', 'monopoli-cepat', 'monopoli-card-exclusive'];

  private roomId: string = '';
  private io?: any;
  private settings!: RoomSettings;

  private players: Map<string, MonopolyPlayerState> = new Map();
  private playerOrder: string[] = [];
  private currentTurnIndex: number = 0;
  private turnNumber: number = 1;
  private phase: MonopolyTurnPhase = 'roll';
  private dice: [number, number] | null = null;
  private hasRolledThisTurn: boolean = false;
  private pendingExtraRoll: boolean = false;
  private pendingTileIndex: number | null = null;
  private takeoverCost: number | null = null;
  private buildableTileIndex: number | null = null;
  private builtTilesThisTurn: number[] = [];
  private pendingJailEscapeMove: number | null = null;
  private pendingCardDeck: 'chance' | 'community' | null = null;
  private pendingHeldCard: MonopolyHeldCardType | null = null;
  private pendingSkillCard: MonopolySkillId | null = null;
  private pendingSkillChoice: { playerId: string; skill: MonopolySkillId; sourceTile: number } | null = null;
  private pendingSkillLanding: { tileIndex: number; diceSum: number; extraAnimMs: number; options?: { railroadMultiplier?: number; utilityTenX?: boolean }; skipFreeToll?: boolean } | null = null;
  private pendingSkillRentQueue: { playerId: string; tileIndex: number }[] = [];
  private pendingSkillRentActorId: string | null = null;
  private pendingFine: {
    amount: number;
    reason: string;
    addToFreeParking: boolean;
    isJailBail?: boolean;
    rollTotalForJail?: number;
    creditorId?: string | 'bank';
    rentTileIndex?: number | null;
    payAllPlayersEach?: number | null;
  } | null = null;

  private turnTimeRemaining: number = TURN_DURATION_SECONDS;
  private turnStartedAt: number = Date.now();
  private moveAnimUntil: number | null = null;

  private availableHouses: number = MONOPOLY_PLAYER_LIMITS.totalHouses;
  private availableHotels: number = MONOPOLY_PLAYER_LIMITS.totalHotels;
  private freeParkingPot: number = 0;

  private properties: Record<number, MonopolyPropertyState> = {};
  private skillStructures: MonopolySkillStructure[] = [];
  private lastSkillEffect: MonopolySkillEffectEvent | null = null;
  private chanceDeck: string[] = [];
  private communityDeck: string[] = [];

  private auction: MonopolyAuctionState | null = null;
  private pendingTrade: MonopolyTradeOffer | null = null;
  private debt: MonopolyDebtState | null = null;
  private lastCard: MonopolyCardDef | null = null;

  private moveSeq: number = 0;
  private lastMove: MonopolyMoveEvent | null = null;
  private lastMoveNotice: string = '';
  private logs: MonopolyLogEntry[] = [];
  private logSeq: number = 0;

  private bankruptCounter: number = 0;
  private winnerId: string | null = null;
  private rankings: PlayerGameResult[] = [];
  private finished: boolean = false;
  private stateVersion: number = 0;

  private botTimer: number = 0;
  private botAuctionCooldownMs: number = 0;

  public initialize(
    roomId: string,
    players: Player[],
    settings: RoomSettings,
    io?: any
  ): void {
    this.roomId = roomId;
    this.settings = settings;
    this.io = io;

    this.players.clear();
    this.playerOrder = [];
    this.properties = {};
    this.skillStructures = [];
    this.lastSkillEffect = null;
    this.logs = [];
    this.logSeq = 0;
    this.rankings = [];
    this.winnerId = null;
    this.finished = false;
    this.phase = 'roll';
    this.dice = null;
    this.hasRolledThisTurn = false;
    this.pendingExtraRoll = false;
    this.pendingTileIndex = null;
    this.pendingCardDeck = null;
    this.pendingHeldCard = null;
    this.pendingSkillCard = null;
    this.pendingSkillChoice = null;
    this.pendingSkillLanding = null;
    this.pendingFine = null;
    this.builtTilesThisTurn = [];
    this.takeoverCost = null;
    this.buildableTileIndex = null;
    this.builtTilesThisTurn = [];
    this.pendingJailEscapeMove = null;
    this.pendingCardDeck = null;
    this.pendingHeldCard = null;
    this.pendingSkillCard = null;
    this.pendingSkillChoice = null;
    this.pendingSkillLanding = null;
    this.pendingFine = null;
    this.builtTilesThisTurn = [];
    this.turnNumber = 1;
    this.availableHouses = MONOPOLY_PLAYER_LIMITS.totalHouses;
    this.availableHotels = MONOPOLY_PLAYER_LIMITS.totalHotels;
    this.freeParkingPot = 0;
    this.auction = null;
    this.pendingTrade = null;
    this.debt = null;
    this.lastCard = null;
    this.moveSeq = 0;
    this.lastMove = null;
    this.bankruptCounter = 0;
    this.stateVersion = 1;
    this.turnStartedAt = Date.now();
    this.moveAnimUntil = null;

    // Initialize ownable properties
    for (const tile of MONOPOLY_BOARD_TILES) {
      if (tile.type === 'property' || tile.type === 'railroad' || tile.type === 'utility') {
        this.properties[tile.index] = {
          tileIndex: tile.index,
          ownerId: null,
          houses: 0,
          isMortgaged: false,
        };
      }
    }

    this.chanceDeck = shuffleArray(MONOPOLY_CHANCE_CARDS.map((c) => c.id));
    this.communityDeck = shuffleArray(MONOPOLY_COMMUNITY_CARDS.map((c) => c.id));

    const isFast = settings.gameMode === 'monopoli-cepat';
    const isCardExclusive = settings.gameMode === 'monopoli-card-exclusive';
    const startingCash = isFast
      ? MONOPOLY_PLAYER_LIMITS.startingCashFast
      : MONOPOLY_PLAYER_LIMITS.startingCashClassic;

    const palette: MonopolyColor[] =
      players.length <= 4
        ? ['red', 'blue', 'green', 'yellow']
        : players.length === 5
        ? ['red', 'blue', 'purple', 'green', 'yellow']
        : ['red', 'blue', 'purple', 'green', 'yellow', 'orange'];

    players.forEach((p, idx) => {
      const color = palette[idx % palette.length];
      this.players.set(p.id, {
        playerId: p.id,
        nickname: p.nickname,
        avatar: p.avatar,
        color,
        position: 0,
        hasPassedStart: false,
        cash: startingCash,
        inJail: false,
        jailTurns: 0,
        jailFreeCards: 0,
        heldCard: 'free_fine', // Every player starts with 1x Free Fine Card
        skillCards: [],
        isBankrupt: false,
        consecutiveDoubles: 0,
        netWorth: startingCash,
        isConnected: p.isConnected,
        isBot: Boolean(p.isBot),
      });
      this.playerOrder.push(p.id);
    });

    // In Fast Mode, give each player 1 random starter property (distinct color groups) for quicker action
    if (isFast) {
      const starterPool = shuffleArray([1, 6, 11, 16, 21, 26]);
      this.playerOrder.forEach((pId, idx) => {
        const tileIdx = starterPool[idx];
        if (tileIdx !== undefined && this.properties[tileIdx]) {
          this.properties[tileIdx].ownerId = pId;
        }
      });
    }

    this.recalculateAllNetWorths();
    this.currentTurnIndex = 0;

    const first = this.players.get(this.playerOrder[0]);
    this.botTimer = first?.isBot ? 1.1 : 0;
    this.lastMoveNotice = isCardExclusive
      ? `🃏 Mode Card Exclusive dimulai! Kartu skill didapat saat melewati START (maksimal 2).`
      : isFast
      ? `⚡ Mode Cepat dimulai! Modal ${formatRupiah(startingCash)} + 1 properti awal & Jackpot Parkir Bebas!`
      : `🎩 Monopoli Nusantara dimulai! Modal awal ${formatRupiah(startingCash)}. Lempar 2 dadu untuk melangkah!`;
    this.addLog(this.lastMoveNotice, 'system');
    this.resetTurnTimer(0);
  }

  public start(): void {
    const first = this.players.get(this.playerOrder[this.currentTurnIndex]);
    if (first?.isBot) {
      this.botTimer = 1.1;
    }
    this.broadcastState();
  }

  public restoreState(saved: any): void {
    if (!saved) return;
    this.players.clear();
    this.skillStructures = Array.isArray(saved.skillStructures) ? [...saved.skillStructures] : [];
    this.lastSkillEffect = saved.lastSkillEffect ? { ...saved.lastSkillEffect } : null;
    if (saved.players) {
      Object.entries(saved.players).forEach(([pId, pState]: [string, any]) => {
        const heldCard: MonopolyHeldCardType | null =
          pState.heldCard === 'free_fine' || pState.heldCard === 'free_jail'
            ? pState.heldCard
            : pState.jailFreeCards > 0
            ? 'free_jail'
            : null;
        this.players.set(pId, {
          ...pState,
          skillCards: Array.isArray(pState.skillCards) ? pState.skillCards.slice(0, 2) : [],
          heldCard,
          jailFreeCards: heldCard === 'free_jail' ? 1 : pState.jailFreeCards || 0,
        });
      });
    }
    if (Array.isArray(saved.playerOrder)) {
      this.playerOrder = [...saved.playerOrder];
    }
    if (saved.currentTurnPlayerId) {
      const idx = this.playerOrder.indexOf(saved.currentTurnPlayerId);
      if (idx !== -1) this.currentTurnIndex = idx;
    }
    this.turnNumber = saved.turnNumber || 1;
    this.phase = saved.phase || 'roll';
    this.dice = saved.dice || null;
    this.hasRolledThisTurn = Boolean(saved.hasRolledThisTurn);
    this.pendingExtraRoll = Boolean(saved.pendingExtraRoll);
    this.pendingTileIndex = saved.pendingTileIndex ?? null;
    this.takeoverCost = saved.takeoverCost ?? null;
    this.buildableTileIndex = saved.buildableTileIndex ?? null;
    this.builtTilesThisTurn = Array.isArray(saved.builtTilesThisTurn) ? [...saved.builtTilesThisTurn] : [];
    this.pendingCardDeck = saved.pendingCardDeck ?? null;
    this.pendingHeldCard = saved.pendingHeldCard ?? null;
    this.pendingSkillCard = saved.pendingSkillCard ?? null;
    this.pendingSkillChoice = saved.pendingSkillChoice ?? null;
    this.pendingSkillLanding = saved.pendingSkillLanding ?? null;
    this.pendingSkillRentQueue = Array.isArray(saved.pendingSkillRentQueue) ? saved.pendingSkillRentQueue.map((entry: any) => ({ ...entry })) : [];
    this.pendingSkillRentActorId = saved.pendingSkillRentActorId ?? null;
    this.pendingFine = saved.pendingFine ? { ...saved.pendingFine } : null;
    this.pendingJailEscapeMove =
      saved.pendingJailEscapeMove ??
      (saved.debt?.reason?.startsWith('Denda wajib keluar Penjara') && Array.isArray(saved.dice)
        ? Number(saved.dice[0] || 0) + Number(saved.dice[1] || 0)
        : null);
    this.turnTimeRemaining = saved.turnTimeRemaining ?? TURN_DURATION_SECONDS;
    this.turnStartedAt = saved.turnStartedAt || Date.now();
    this.moveAnimUntil = saved.moveAnimUntil ?? null;
    this.availableHouses = saved.availableHouses ?? MONOPOLY_PLAYER_LIMITS.totalHouses;
    this.availableHotels = saved.availableHotels ?? MONOPOLY_PLAYER_LIMITS.totalHotels;
    this.freeParkingPot = saved.freeParkingPot ?? 0;

    if (saved.properties) {
      this.properties = {};
      Object.entries(saved.properties).forEach(([k, v]: [string, any]) => {
        this.properties[Number(k)] = { ...v };
      });
    }
    this.syncBuildingInventory();
    this.auction = saved.auction ? { ...saved.auction } : null;
    this.pendingTrade = saved.pendingTrade ? { ...saved.pendingTrade } : null;
    this.debt = saved.debt ? { ...saved.debt } : null;
    this.lastCard = saved.lastCard || null;
    this.lastMove = saved.lastMove || null;
    this.moveSeq = saved.lastMove?.seq || 0;
    this.lastMoveNotice = saved.lastMoveNotice || '';
    this.logs = Array.isArray(saved.logs) ? [...saved.logs] : [];
    this.winnerId = saved.winnerId || null;
    this.rankings = Array.isArray(saved.rankings) ? [...saved.rankings] : [];
    this.finished = saved.status === 'finished' || this.phase === 'finished' || Boolean(this.winnerId);
    this.stateVersion = saved.stateVersion || 1;

    // Count existing bankruptcies
    let bCount = 0;
    this.players.forEach((p) => {
      if (p.isBankrupt && p.bankruptOrder && p.bankruptOrder > bCount) {
        bCount = p.bankruptOrder;
      }
    });
    this.bankruptCounter = bCount;

    if (this.chanceDeck.length === 0) {
      this.chanceDeck = shuffleArray(MONOPOLY_CHANCE_CARDS.map((c) => c.id));
    }
    if (this.communityDeck.length === 0) {
      this.communityDeck = shuffleArray(MONOPOLY_COMMUNITY_CARDS.map((c) => c.id));
    }
  }

  public update(deltaTime: number): void {
    if (this.finished) return;

    const now = Date.now();

    // Wait while pawn walking animation plays
    if (this.moveAnimUntil && now < this.moveAnimUntil) {
      return;
    }

    const currentId = this.playerOrder[this.currentTurnIndex];
    const current = this.players.get(currentId);
    if (!current || current.isBankrupt) {
      this.advanceToNextPlayer();
      return;
    }

    if (current.isBot) {
      this.botTimer -= deltaTime;
      if (this.botTimer <= 0) {
        this.executeBotTurnStep(current);
      }
      return;
    }

    this.turnTimeRemaining -= deltaTime;
    if (this.turnTimeRemaining <= 0) {
      this.handleCurrentTurnTimeout(current);
    }
  }

  public checkTimeouts(now: number = Date.now()): boolean {
    if (this.finished) return false;
    let changed = false;

    if (this.moveAnimUntil && now < this.moveAnimUntil) {
      return changed;
    }

    const currentId = this.playerOrder[this.currentTurnIndex];
    const current = this.players.get(currentId);
    if (!current || current.isBankrupt) {
      this.advanceToNextPlayer();
      return true;
    }

    if (current.isBot) {
      const referenceTime = Math.max(this.turnStartedAt, this.moveAnimUntil || 0);
      if (now - referenceTime >= 900) {
        this.executeBotTurnStep(current);
        return true;
      }
      return changed;
    }

    const deadlineBase = Math.max(this.turnStartedAt, this.moveAnimUntil || 0);
    if (now - deadlineBase >= TURN_DURATION_SECONDS * 1000) {
      this.handleCurrentTurnTimeout(current);
      return true;
    }

    return changed;
  }

  public handleInput(playerId: string, input: MonopolyInput | any): void {
    if (this.finished || !input || !input.action) return;
    const player = this.players.get(playerId);
    if (!player || player.isBankrupt) return;

    const currentId = this.playerOrder[this.currentTurnIndex];
    const isTurnOwner = currentId === playerId;

    switch (input.action) {
      case 'use-skill':
        if (isTurnOwner && this.phase === 'skill_use_decision' && typeof input.use === 'boolean') this.handleOptionalSkill(player, input.use);
        break;
      case 'replace-skill-card':
        if (isTurnOwner && this.phase === 'skill_card_decision') this.handleSkillCardDecision(player, input.replaceIndex);
        break;
      case 'skip-skill-card':
        if (isTurnOwner && this.phase === 'skill_card_decision') this.handleSkillCardDecision(player, null);
        break;
      case 'select-skill-target':
        if (isTurnOwner && this.phase === 'skill_target_decision' && Number.isInteger(input.targetTile) && input.targetTile >= 0 && input.targetTile < 40) this.handleSkillTargetSelection(player, input.targetTile);
        break;
      case 'roll-dice':
        if (isTurnOwner && this.phase === 'roll') {
          this.handleRollDice(player);
        }
        break;

      case 'draw-card':
        if (isTurnOwner && this.phase === 'draw_card_decision') {
          this.handleDrawCard(player);
        }
        break;

      case 'replace-held-card':
        if (isTurnOwner && this.phase === 'card_swap_decision') {
          this.handleReplaceHeldCard(player, Boolean(input.replace));
        }
        break;

      case 'resolve-fine-card':
        if (
          (isTurnOwner || (this.phase === 'debt_resolution' && this.debt?.debtorId === playerId)) &&
          (this.phase === 'fine_decision' ||
            (this.phase === 'roll' && player.inJail && player.heldCard === 'free_fine') ||
            (this.phase === 'debt_resolution' && this.debt?.debtorId === playerId && player.heldCard === 'free_fine'))
        ) {
          this.handleResolveFineCard(player, Boolean(input.useCard));
        }
        break;

      case 'pay-jail-bail':
        if (isTurnOwner && this.phase === 'roll' && player.inJail) {
          this.handlePayJailBail(player);
        }
        break;

      case 'use-jail-card':
        if (isTurnOwner && this.phase === 'roll' && player.inJail) {
          this.handleUseJailCard(player);
        }
        break;

      case 'buy-property':
        if (isTurnOwner && this.phase === 'buy_decision') {
          this.handleBuyProperty(player);
        }
        break;

      case 'skip-buy':
        if (isTurnOwner && this.phase === 'buy_decision') {
          this.handleSkipBuy(player);
        }
        break;

      case 'start-auction':
      case 'auction-bid':
      case 'auction-pass':
        // Fitur Lelang dihilangkan; gunakan skip-buy atau jual properti saat butuh dana
        if (isTurnOwner && this.phase === 'buy_decision' && input.action === 'start-auction') {
          this.handleSkipBuy(player);
        }
        break;

      case 'acquire-property':
        if (isTurnOwner && this.phase === 'takeover_decision') {
          this.handleAcquireProperty(player);
        }
        break;

      case 'skip-takeover':
        if (isTurnOwner && this.phase === 'takeover_decision') {
          this.handleSkipTakeover(player);
        }
        break;

      case 'skip-build':
        if (isTurnOwner && this.phase === 'build_decision') {
          this.handleSkipBuild(player);
        }
        break;

      case 'build-house':
        if (isTurnOwner && this.canBuildInCurrentPhase(player, Number(input.tileIndex))) {
          this.handleBuildHouse(player, Number(input.tileIndex));
        }
        break;

      case 'upgrade-hotel':
        if (isTurnOwner && this.canBuildInCurrentPhase(player, Number(input.tileIndex))) {
          this.handleUpgradeHotel(player, Number(input.tileIndex));
        }
        break;

      case 'sell-house':
        if (
          (isTurnOwner || (this.phase === 'debt_resolution' && this.debt?.debtorId === playerId)) &&
          (this.phase === 'build_decision' || this.phase === 'turn_end' || this.phase === 'roll' || this.phase === 'debt_resolution')
        ) {
          this.handleSellHouse(player, Number(input.tileIndex));
        }
        break;

      case 'sell-property':
        if (
          (isTurnOwner || (this.phase === 'debt_resolution' && this.debt?.debtorId === playerId)) &&
          (this.phase === 'build_decision' || this.phase === 'turn_end' || this.phase === 'roll' || this.phase === 'debt_resolution')
        ) {
          this.handleSellProperty(player, Number(input.tileIndex));
        }
        break;

      case 'mortgage-property':
        if (
          (isTurnOwner || (this.phase === 'debt_resolution' && this.debt?.debtorId === playerId)) &&
          (this.phase === 'build_decision' || this.phase === 'turn_end' || this.phase === 'roll' || this.phase === 'debt_resolution')
        ) {
          this.handleMortgageProperty(player, Number(input.tileIndex));
        }
        break;

      case 'unmortgage-property':
        if (isTurnOwner && (this.phase === 'build_decision' || this.phase === 'turn_end' || this.phase === 'roll')) {
          this.handleUnmortgageProperty(player, Number(input.tileIndex));
        }
        break;

      case 'propose-trade':
      case 'respond-trade':
      case 'cancel-trade':
        // Fitur Trade digantikan dengan Akuisisi Lahan Musuh saat mendarat
        break;

      case 'pay-debt':
        if (this.phase === 'debt_resolution' && this.debt?.debtorId === playerId) {
          this.handlePayDebt(player);
        }
        break;

      case 'declare-bankruptcy':
        if (this.phase === 'debt_resolution' && this.debt?.debtorId === playerId) {
          this.handleDeclareBankruptcy(player);
        }
        break;

      case 'end-turn':
        if (isTurnOwner && this.phase === 'turn_end') {
          this.handleEndTurn(player);
        }
        break;
    }
  }

  // =========================================================================
  // DICE, MOVEMENT & TILE RESOLUTION
  // =========================================================================

  private handleRollDice(player: MonopolyPlayerState): void {
    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    const total = d1 + d2;
    const isDouble = d1 === d2;

    this.dice = [d1, d2];
    this.hasRolledThisTurn = true;
    this.lastCard = null;
    this.pendingCardDeck = null;
    this.pendingHeldCard = null;
    this.pendingSkillCard = null;
    this.pendingSkillChoice = null;
    this.pendingSkillLanding = null;
    this.pendingFine = null;
    this.builtTilesThisTurn = [];

    // JAIL LOGIC
    if (player.inJail) {
      if (isDouble) {
        player.inJail = false;
        player.jailTurns = 0;
        player.consecutiveDoubles = 0;
        this.pendingExtraRoll = false; // Official rule: doubles out of jail do NOT grant extra roll
        const msg = `🔓 ${player.nickname} melempar KEMBAR [${d1}+${d2}=${total}] dan bebas dari Penjara!`;
        this.addLog(msg, 'jail');
        this.movePlayerBySteps(player, total, [d1, d2], false, msg);
        return;
      }

      player.jailTurns += 1;
      if (player.jailTurns < 3) {
        this.pendingExtraRoll = false;
        this.phase = 'turn_end';
        const msg = `🔒 ${player.nickname} lempar [${d1}+${d2}] (bukan kembar) — tetap di Penjara (${player.jailTurns}/3).`;
        this.lastMoveNotice = msg;
        this.addLog(msg, 'jail');
        this.recordNoWalkMove(player, [d1, d2], false, msg);
        this.scheduleBotOrTimer(0.9);
        this.broadcastState();
        return;
      }

      // 3rd failed jail roll -> mandatory bail (can waive with Held Free-Fine Card!)
      const bail = MONOPOLY_PLAYER_LIMITS.jailBail;
      if (player.heldCard === 'free_fine') {
        this.pendingFine = {
          amount: bail,
          reason: `Denda wajib keluar Penjara (${formatRupiah(bail)})`,
          addToFreeParking: this.settings.gameMode === 'monopoli-cepat',
          isJailBail: true,
          rollTotalForJail: total,
        };
        this.phase = 'fine_decision';
        this.lastMoveNotice = `🛡️ ${player.nickname} gagal ke-3 di Penjara — gunakan Kartu Bebas Biaya Denda (1×) atau bayar ${formatRupiah(bail)}?`;
        this.resetTurnTimer(0);
        this.scheduleBotOrTimer(1.2);
        this.broadcastState();
        return;
      }
      if (player.cash >= bail) {
        player.cash -= bail;
        if (this.settings.gameMode === 'monopoli-cepat') {
          this.freeParkingPot += bail;
        }
        player.inJail = false;
        player.jailTurns = 0;
        this.pendingExtraRoll = false;
        const msg = `💸 Percobaan ke-3 gagal! ${player.nickname} bayar denda ${formatRupiah(bail)} dan maju ${total} langkah.`;
        this.addLog(msg, 'jail');
        this.movePlayerBySteps(player, total, [d1, d2], false, msg);
        return;
      } else {
        // Must raise bail to leave jail and move
        this.pendingJailEscapeMove = total;
        this.enterDebtResolution(player, bail, 'bank', `Denda wajib keluar Penjara (${formatRupiah(bail)})`, false);
        return;
      }
    }

    // NORMAL TURN DICE LOGIC
    if (isDouble) {
      player.consecutiveDoubles += 1;
      if (player.consecutiveDoubles >= 3) {
        this.sendPlayerToJail(player, [d1, d2], `🚨 ${player.nickname} dapat KEMBAR 3 kali berturut-turut! Langsung masuk Penjara!`);
        return;
      }
      this.pendingExtraRoll = true;
    } else {
      player.consecutiveDoubles = 0;
      this.pendingExtraRoll = false;
    }

    const summary = `🎲 ${player.nickname} melempar [${d1} + ${d2} = ${total}]${isDouble ? ' (KEMBAR!)' : ''}`;
    this.addLog(summary, 'move');
    this.movePlayerBySteps(player, total, [d1, d2], isDouble, summary);
  }

  private handlePayJailBail(player: MonopolyPlayerState): void {
    const bail = MONOPOLY_PLAYER_LIMITS.jailBail;
    if (player.cash < bail) return;

    player.cash -= bail;
    if (this.settings.gameMode === 'monopoli-cepat') {
      this.freeParkingPot += bail;
    }
    player.inJail = false;
    player.jailTurns = 0;
    this.recalculatePlayerNetWorth(player);

    const msg = `💵 ${player.nickname} membayar jaminan ${formatRupiah(bail)} dan bebas dari Penjara! Silakan lempar dadu.`;
    this.lastMoveNotice = msg;
    this.addLog(msg, 'jail');
    this.resetTurnTimer(0);
    this.scheduleBotOrTimer(0.8);
    this.broadcastState();
  }

  private handleUseJailCard(player: MonopolyPlayerState): void {
    if (player.heldCard !== 'free_jail' && player.jailFreeCards <= 0) return;

    if (player.heldCard === 'free_jail') {
      player.heldCard = null;
    }
    player.jailFreeCards = Math.max(0, player.jailFreeCards - 1);
    player.inJail = false;
    player.jailTurns = 0;

    const msg = `🗝️ ${player.nickname} memakai Kartu Bebas Penjara (1×)! Silakan lempar dadu.`;
    this.lastMoveNotice = msg;
    this.addLog(msg, 'jail');
    this.resetTurnTimer(0);
    this.scheduleBotOrTimer(0.8);
    this.broadcastState();
  }

  private drawExclusiveSkill(player: MonopolyPlayerState): void {
    if (this.settings.gameMode !== 'monopoli-card-exclusive') return;
    const deck: MonopolySkillId[] = ['free_toll', 'instant_hotel', 'black_hole', 'magnet', 'wall', 'relocate_player'];
    const skill = deck[Math.floor(Math.random() * deck.length)];
    if (player.skillCards.length >= 2) {
      this.pendingSkillCard = skill;
      this.addLog(`🃏 ${player.nickname} mendapat kartu skill ${skill.replaceAll('_', ' ')}. Pilih kartu untuk diganti atau lewati kartu baru.`, 'card');
      return;
    }
    player.skillCards.push(skill);
    this.addLog(`🃏 ${player.nickname} mendapat kartu skill: ${skill.replaceAll('_', ' ')}!`, 'card');
  }

  private handleSkillCardDecision(player: MonopolyPlayerState, replaceIndex: number | null): void {
    if (!this.pendingSkillCard) return;
    if (replaceIndex !== null && (replaceIndex === 0 || replaceIndex === 1) && player.skillCards.length === 2) {
      const replaced = player.skillCards[replaceIndex];
      player.skillCards[replaceIndex] = this.pendingSkillCard;
      this.lastMoveNotice = `🃏 ${player.nickname} mengganti ${replaced.replaceAll('_', ' ')} dengan ${this.pendingSkillCard.replaceAll('_', ' ')}.`;
    } else this.lastMoveNotice = `🃏 ${player.nickname} melewati kartu skill baru.`;
    this.addLog(this.lastMoveNotice, 'card');
    this.pendingSkillCard = null;
    this.resumePendingSkillLanding(player);
  }

  private handleSkillTargetSelection(player: MonopolyPlayerState, targetTile: number): void {
    const choice = this.pendingSkillChoice;
    if (!choice || choice.playerId !== player.playerId) return;
    let resolvedTarget = Number.isFinite(targetTile) ? ((Math.floor(targetTile) % 40) + 40) % 40 : 0;
    if ((choice.skill === 'black_hole' || choice.skill === 'relocate_player') && resolvedTarget === choice.sourceTile) {
      resolvedTarget = (choice.sourceTile + 10) % 40;
    }

    if (choice.skill === 'black_hole') {
      this.skillStructures.push({
        id: `${Date.now()}-${Math.random()}`,
        ownerId: player.playerId,
        type: 'black_hole',
        tileIndex: resolvedTarget,
        destinationTileIndex: choice.sourceTile,
      });
      this.lastSkillEffect = { skill: choice.skill, tileIndex: resolvedTarget, targetTileIndex: choice.sourceTile, triggeredAt: Date.now() };
      this.lastMoveNotice = `🌀 Black Hole aktif dari ${MONOPOLY_BOARD_TILES[resolvedTarget].name} ke ${MONOPOLY_BOARD_TILES[choice.sourceTile].name}.`;
    } else if (choice.skill === 'wall') {
      this.skillStructures.push({
        id: `${Date.now()}-${Math.random()}`,
        ownerId: player.playerId,
        type: 'wall',
        tileIndex: resolvedTarget,
      });
      this.lastSkillEffect = { skill: choice.skill, tileIndex: resolvedTarget, triggeredAt: Date.now() };
      this.lastMoveNotice = `🧱 Tembok aktif di ${MONOPOLY_BOARD_TILES[resolvedTarget].name}.`;
    } else if (choice.skill === 'relocate_player') {
      const target =
        Array.from(this.players.values()).find(
          (other) => other.playerId !== player.playerId && !other.isBankrupt && other.position === choice.sourceTile
        ) ||
        Array.from(this.players.values()).find((other) => other.playerId !== player.playerId && !other.isBankrupt);
      if (target) {
        target.position = resolvedTarget;
        this.pendingSkillRentQueue = [{ playerId: target.playerId, tileIndex: resolvedTarget }];
        this.pendingSkillRentActorId = player.playerId;
        this.lastSkillEffect = {
          skill: choice.skill,
          tileIndex: choice.sourceTile,
          targetTileIndex: resolvedTarget,
          triggeredAt: Date.now(),
        };
        this.lastMoveNotice = `✨ ${target.nickname} dipindahkan ke ${MONOPOLY_BOARD_TILES[resolvedTarget].name}.`;
      }
    }
    this.pendingSkillChoice = null;
    this.addLog(this.lastMoveNotice, 'card');
    if (this.pendingSkillRentQueue.length && this.processPendingSkillRents()) return;
    this.resumePendingSkillLanding(player, true);
  }

  private handleOptionalSkill(player: MonopolyPlayerState, use: boolean): void {
    const choice = this.pendingSkillChoice;
    if (!choice || choice.playerId !== player.playerId || choice.skill !== 'free_toll') return;
    const index = player.skillCards.indexOf('free_toll');
    const prop = this.properties[choice.sourceTile];
    this.pendingSkillChoice = null;
    if (use && index >= 0 && prop?.ownerId && prop.ownerId !== player.playerId) {
      player.skillCards.splice(index, 1);
      if (Math.random() < 0.6) {
        prop.ownerId = player.playerId;
        this.lastSkillEffect = { skill: 'free_toll', tileIndex: choice.sourceTile, triggeredAt: Date.now() };
        this.lastMoveNotice = `🛡️ ${player.nickname} memakai Bebas Biaya & Ambil Alih di ${MONOPOLY_BOARD_TILES[choice.sourceTile].name}.`;
      } else {
        this.lastMoveNotice = `🎲 Skill Bebas Biaya & Ambil Alih ${player.nickname} gagal aktif (60%).`;
      }
    } else {
      this.lastMoveNotice = `🃏 ${player.nickname} menyimpan skill Bebas Biaya & Ambil Alih.`;
    }
    this.addLog(this.lastMoveNotice, 'card');
    this.resumePendingSkillLanding(player, true, true);
  }

  private resumePendingSkillLanding(player: MonopolyPlayerState, skipWalkAnimDelay: boolean = false, skipFreeToll: boolean = false): void {
    const landing = this.pendingSkillLanding;
    if (!landing) return;
    this.pendingSkillLanding = null;
    this.phase = 'roll';
    this.resolveLandingTile(player, landing.tileIndex, landing.diceSum, skipWalkAnimDelay ? 0 : landing.extraAnimMs, landing.options, skipFreeToll || Boolean(landing.skipFreeToll));
  }

  private triggerExclusiveSkills(player: MonopolyPlayerState, tileIndex: number, extraAnimMs: number = 0, skipFreeToll: boolean = false): boolean {
    if (this.settings.gameMode !== 'monopoli-card-exclusive') return false;
    const tile = MONOPOLY_BOARD_TILES[tileIndex];
    const prop = this.properties[tileIndex];
    const ownerOnTile = Array.from(this.players.values()).find((other) => other.playerId !== player.playerId && !other.isBankrupt && other.position === tileIndex);
    const chances: Record<MonopolySkillId, number> = { free_toll: 60, instant_hotel: 60, black_hole: 80, magnet: 80, wall: 80, relocate_player: 60 };
    const matching = player.skillCards.filter((skill) => {
      if (skill === 'free_toll') return !skipFreeToll && tile?.type === 'property' && Boolean(prop?.ownerId && prop.ownerId !== player.playerId);
      if (skill === 'relocate_player') return Boolean(ownerOnTile);
      if (skill === 'instant_hotel') return tile?.type === 'property' && prop?.ownerId === player.playerId && prop.houses < 5;
      return tile?.type === 'property' && prop?.ownerId === player.playerId;
    });
    for (const skill of matching) {
      const cardIndex = player.skillCards.indexOf(skill);
      if (cardIndex < 0) continue;
      const stillEligible = skill === 'free_toll'
        ? Boolean(prop?.ownerId && prop.ownerId !== player.playerId)
        : skill === 'relocate_player'
        ? Array.from(this.players.values()).some((other) => other.playerId !== player.playerId && !other.isBankrupt && other.position === tileIndex)
        : skill === 'instant_hotel'
        ? Boolean(prop?.ownerId === player.playerId && prop.houses < 5)
        : Boolean(prop?.ownerId === player.playerId);
      if (!stillEligible) continue;
      if (skill === 'free_toll') {
        this.pendingSkillChoice = { playerId: player.playerId, skill, sourceTile: tileIndex };
        this.phase = 'skill_use_decision';
        this.lastMoveNotice = `🛡️ ${player.nickname} dapat memakai Bebas Biaya & Ambil Alih atau menyimpannya.`;
        this.resetTurnTimer(extraAnimMs);
        this.scheduleBotOrTimer(Math.max(1.4, extraAnimMs / 1000 + 0.7));
        this.broadcastState();
        return true;
      }
      player.skillCards.splice(cardIndex, 1); // One activation attempt per card when its condition is met.
      const activated = Math.random() * 100 < chances[skill];
      if (!activated) {
        this.lastMoveNotice = `🎲 Skill ${skill.replaceAll('_', ' ')} ${player.nickname} gagal aktif (${chances[skill]}%).`;
        this.addLog(this.lastMoveNotice, 'card');
        continue;
      }
      if (skill === 'instant_hotel' && prop && tile) {
        if (this.availableHotels > 0 && player.cash >= (tile.houseCost || 0)) {
          player.cash -= tile.houseCost || 0;
          prop.houses = 5;
          this.availableHotels--;
          this.syncBuildingInventory();
          this.lastSkillEffect = { skill, tileIndex, triggeredAt: Date.now() };
          this.lastMoveNotice = `🏨 Skill Hotel Instan aktif di ${tile.name}!`;
        } else this.lastMoveNotice = 'Skill Hotel Instan aktif, tetapi uang atau stok hotel tidak cukup.';
      } else if (skill === 'black_hole') {
        this.pendingSkillChoice = { playerId: player.playerId, skill, sourceTile: tileIndex };
        this.phase = 'skill_target_decision';
        this.lastMoveNotice = `🌀 Black Hole ${player.nickname} aktif! ${player.isBot ? 'BOT memilih petak tujuan...' : 'Klik peta untuk memilih tujuan.'}`;
        this.addLog(this.lastMoveNotice, 'card');
        this.resetTurnTimer(extraAnimMs);
        this.scheduleBotOrTimer(Math.max(1.4, extraAnimMs / 1000 + 0.7));
        this.broadcastState();
        return true;
      } else if (skill === 'magnet') {
        this.pendingSkillRentQueue = Array.from(this.players.values()).filter((other) => {
          const dist = Math.min((other.position - player.position + 40) % 40, (player.position - other.position + 40) % 40);
          return !other.isBankrupt && other.playerId !== player.playerId && dist <= 3;
        }).map((other) => { other.position = player.position; return { playerId: other.playerId, tileIndex: player.position }; });
        this.pendingSkillRentActorId = player.playerId;
        this.lastSkillEffect = { skill, tileIndex, triggeredAt: Date.now() };
        this.lastMoveNotice = `🧲 Skill Magnet aktif! Pemain dalam jarak 3 petak tertarik ke ${player.nickname}.`;
        if (this.pendingSkillRentQueue.length && this.processPendingSkillRents()) return true;
      } else if (skill === 'wall') {
        this.pendingSkillChoice = { playerId: player.playerId, skill, sourceTile: tileIndex };
        this.phase = 'skill_target_decision';
        this.lastMoveNotice = `🧱 Tembok ${player.nickname} aktif! ${player.isBot ? 'BOT memilih lokasi tembok...' : 'Klik peta untuk memilih lokasinya.'}`;
        this.addLog(this.lastMoveNotice, 'card');
        this.resetTurnTimer(extraAnimMs);
        this.scheduleBotOrTimer(Math.max(1.4, extraAnimMs / 1000 + 0.7));
        this.broadcastState();
        return true;
      } else if (skill === 'relocate_player') {
        this.pendingSkillChoice = { playerId: player.playerId, skill, sourceTile: tileIndex };
        this.phase = 'skill_target_decision';
        this.lastMoveNotice = `✨ Skill pindahkan lawan ${player.nickname} aktif! ${player.isBot ? 'BOT memilih petak tujuan...' : 'Klik peta untuk memilih petak tujuan.'}`;
        this.addLog(this.lastMoveNotice, 'card');
        this.resetTurnTimer(extraAnimMs);
        this.scheduleBotOrTimer(Math.max(1.4, extraAnimMs / 1000 + 0.7));
        this.broadcastState();
        return true;
      }
      if (this.lastMoveNotice) this.addLog(this.lastMoveNotice, 'card');
    }
    if (matching.length) { this.recalculateAllNetWorths(); this.broadcastState(); }
    return false;
  }

  private processPendingSkillRents(): boolean {
    while (this.pendingSkillRentQueue.length) {
      const entry = this.pendingSkillRentQueue.shift()!;
      const debtor = this.players.get(entry.playerId);
      const tile = MONOPOLY_BOARD_TILES[entry.tileIndex];
      const prop = this.properties[entry.tileIndex];
      if (!debtor || debtor.isBankrupt || !tile || !prop?.ownerId || prop.ownerId === debtor.playerId || prop.isMortgaged) continue;
      const owner = this.players.get(prop.ownerId);
      if (!owner || owner.isBankrupt) continue;
      const rent = this.calculateRent(tile, prop, owner, 0);
      if (rent <= 0) continue;
      const reason = `Sewa ${tile.name} akibat skill`;
      this.lastMoveNotice = `💰 ${debtor.nickname} membayar sewa ${tile.name} sebesar ${formatRupiah(rent)} kepada ${owner.nickname} akibat skill.`;
      this.addLog(this.lastMoveNotice, 'rent');
      if (debtor.cash >= rent) {
        debtor.cash -= rent;
        owner.cash += rent;
        this.recalculatePlayerNetWorth(debtor);
        this.recalculatePlayerNetWorth(owner);
        continue;
      }
      this.debt = { debtorId: debtor.playerId, creditorId: owner.playerId, amount: rent, reason, doublesPendingAfterPay: false, rentTileIndex: entry.tileIndex, forcedSkillRent: true };
      this.phase = 'debt_resolution';
      this.lastMoveNotice = `⚠️ ${debtor.nickname} kekurangan dana! Butuh ${formatRupiah(rent)} untuk ${reason}.`;
      this.recalculatePlayerNetWorth(debtor);
      this.resetTurnTimer(0);
      this.scheduleBotOrTimer(1.0);
      this.broadcastState();
      return true;
    }
    const actorId = this.pendingSkillRentActorId;
    this.pendingSkillRentActorId = null;
    const actor = actorId ? this.players.get(actorId) : undefined;
    if (actor) this.resumePendingSkillLanding(actor, true);
    return true;
  }

  private movePlayerBySteps(
    player: MonopolyPlayerState,
    steps: number,
    dice: [number, number],
    isDouble: boolean,
    baseSummary: string
  ): void {
    const fromTile = player.position;
    const walkPath: number[] = [];
    let passedGo = false;

    for (let s = 1; s <= steps; s++) {
      const next = (fromTile + s) % 40;
      const wall = this.skillStructures.find((item) => item.type === 'wall' && item.tileIndex === next);
      if (wall) {
        walkPath.push(next);
        this.skillStructures = this.skillStructures.filter((item) => item.id !== wall.id);
        this.lastSkillEffect = { skill: 'wall', tileIndex: next, triggeredAt: Date.now() };
        this.addLog(`🧱 ${player.nickname} tertahan oleh Tembok di ${MONOPOLY_BOARD_TILES[next].name}!`, 'card');
        break;
      }
      walkPath.push(next);
      if (next === 0) {
        passedGo = true;
      }
    }

    let toTile = walkPath[walkPath.length - 1] ?? fromTile;
    player.position = toTile;
    const portal = this.skillStructures.find((item) => item.type === 'black_hole' && item.tileIndex === toTile);
    if (portal) {
      const portalEntry = toTile;
      toTile = portal.destinationTileIndex ?? toTile;
      player.position = toTile;
      this.skillStructures = this.skillStructures.filter((item) => item.id !== portal.id);
      this.lastSkillEffect = { skill: 'black_hole', tileIndex: portalEntry, targetTileIndex: toTile, triggeredAt: Date.now() };
      this.addLog(`🌀 ${player.nickname} tersedot Black Hole ke ${MONOPOLY_BOARD_TILES[toTile].name}!`, 'card');
    }

    if (passedGo) {
      player.hasPassedStart = true;
      player.cash += MONOPOLY_PLAYER_LIMITS.goSalary;
      this.addLog(`🏁 ${player.nickname} melewati START dan menerima gaji +${formatRupiah(MONOPOLY_PLAYER_LIMITS.goSalary)}!`, 'move');
      this.drawExclusiveSkill(player);
    }

    const walkDurationMs = 1700 + walkPath.length * 230;
    this.moveSeq += 1;
    this.lastMove = {
      seq: this.moveSeq,
      playerId: player.playerId,
      dice,
      total: dice[0] + dice[1],
      isDouble,
      fromTile,
      toTile,
      walkPath,
      passedGo,
      sentToJail: false,
      summary: baseSummary,
    };

    this.resolveLandingTile(player, toTile, dice[0] + dice[1], walkDurationMs);
  }

  private movePlayerDirectlyTo(
    player: MonopolyPlayerState,
    targetTile: number,
    collectGoIfPassed: boolean,
    reasonSummary: string,
    cardDrawn: MonopolyCardDef | null = null
  ): { passedGo: boolean; walkLen: number; finalTile: number } {
    const fromTile = player.position;
    const walkPath: number[] = [];
    let passedGo = false;

    if (targetTile !== fromTile) {
      let cur = fromTile;
      let guard = 0;
      while (cur !== targetTile && guard < 40) {
        cur = (cur + 1) % 40;
        walkPath.push(cur);
        const wall = this.skillStructures.find((item) => item.type === 'wall' && item.tileIndex === cur);
        if (wall) {
          targetTile = cur;
          this.skillStructures = this.skillStructures.filter((item) => item.id !== wall.id);
          this.lastSkillEffect = { skill: 'wall', tileIndex: cur, triggeredAt: Date.now() };
          this.addLog(`🧱 ${player.nickname} tertahan oleh Tembok di ${MONOPOLY_BOARD_TILES[cur].name}!`, 'card');
          break;
        }
        if (cur === 0 && collectGoIfPassed) {
          passedGo = true;
        }
        guard++;
      }
    }

    const portal = this.skillStructures.find((item) => item.type === 'black_hole' && item.tileIndex === targetTile);
    if (portal) {
      const portalEntry = targetTile;
      targetTile = portal.destinationTileIndex ?? targetTile;
      this.skillStructures = this.skillStructures.filter((item) => item.id !== portal.id);
      this.lastSkillEffect = { skill: 'black_hole', tileIndex: portalEntry, targetTileIndex: targetTile, triggeredAt: Date.now() };
      this.addLog(`🌀 ${player.nickname} tersedot Black Hole ke ${MONOPOLY_BOARD_TILES[targetTile].name}!`, 'card');
    }
    player.position = targetTile;
    if (passedGo) {
      player.hasPassedStart = true;
      player.cash += MONOPOLY_PLAYER_LIMITS.goSalary;
      this.addLog(`🏁 ${player.nickname} melewati START dan menerima +${formatRupiah(MONOPOLY_PLAYER_LIMITS.goSalary)}!`, 'move');
      this.drawExclusiveSkill(player);
    }

    this.moveSeq += 1;
    this.lastMove = {
      seq: this.moveSeq,
      playerId: player.playerId,
      dice: this.dice || [0, 0],
      total: walkPath.length,
      isDouble: false,
      fromTile,
      toTile: targetTile,
      walkPath,
      passedGo,
      sentToJail: false,
      cardDrawn,
      summary: reasonSummary,
    };

    return { passedGo, walkLen: walkPath.length, finalTile: targetTile };
  }

  private sendPlayerToJail(player: MonopolyPlayerState, dice: [number, number], msg: string, cardDrawn: MonopolyCardDef | null = null): void {
    const fromTile = player.position;
    player.position = 10;
    player.inJail = true;
    player.jailTurns = 0;
    player.consecutiveDoubles = 0;
    this.pendingExtraRoll = false;
    this.pendingTileIndex = null;
    this.takeoverCost = null;
    this.buildableTileIndex = null;
    this.pendingJailEscapeMove = null;
    this.pendingCardDeck = null;
    this.pendingHeldCard = null;
    this.pendingSkillCard = null;
    this.pendingSkillChoice = null;
    this.pendingSkillLanding = null;
    this.pendingFine = null;
    this.builtTilesThisTurn = [];

    this.moveSeq += 1;
    this.lastMove = {
      seq: this.moveSeq,
      playerId: player.playerId,
      dice,
      total: dice[0] + dice[1],
      isDouble: false,
      fromTile,
      toTile: 10,
      walkPath: [],
      passedGo: false,
      sentToJail: true,
      cardDrawn,
      summary: msg,
    };

    this.lastMoveNotice = msg;
    this.addLog(msg, 'jail');
    this.phase = 'turn_end';
    this.recalculatePlayerNetWorth(player);
    this.resetTurnTimer(1700);
    this.scheduleBotOrTimer(2.0);
    this.broadcastState();
  }

  private recordNoWalkMove(player: MonopolyPlayerState, dice: [number, number], isDouble: boolean, summary: string): void {
    this.moveSeq += 1;
    this.lastMove = {
      seq: this.moveSeq,
      playerId: player.playerId,
      dice,
      total: dice[0] + dice[1],
      isDouble,
      fromTile: player.position,
      toTile: player.position,
      walkPath: [],
      passedGo: false,
      sentToJail: false,
      summary,
    };
  }

  private resolveLandingTile(
    player: MonopolyPlayerState,
    tileIndex: number,
    diceSum: number,
    extraAnimMs: number,
    options?: { railroadMultiplier?: number; utilityTenX?: boolean },
    skipFreeToll: boolean = false
  ): void {
    if (this.pendingSkillCard) {
      this.pendingSkillLanding = { tileIndex, diceSum, extraAnimMs, options };
      this.phase = 'skill_card_decision';
      this.lastMoveNotice = '🃏 Pilih kartu skill yang akan diganti atau lewati kartu baru.';
      this.resetTurnTimer(extraAnimMs);
      this.scheduleBotOrTimer(Math.max(1.2, extraAnimMs / 1000 + 1));
      this.broadcastState();
      return;
    }
    this.pendingSkillLanding = { tileIndex, diceSum, extraAnimMs, options, skipFreeToll };
    if (this.triggerExclusiveSkills(player, tileIndex, extraAnimMs, skipFreeToll)) return;
    this.pendingSkillLanding = null;
    const tile = MONOPOLY_BOARD_TILES[tileIndex];
    if (!tile) {
      this.finishPostLanding(player, extraAnimMs);
      return;
    }

    switch (tile.type) {
      case 'go': {
        this.lastMoveNotice = `🏁 ${player.nickname} berhenti tepat di START!`;
        this.finishPostLanding(player, extraAnimMs);
        return;
      }

      case 'jail': {
        this.lastMoveNotice = `👀 ${player.nickname} hanya lewat di depan Penjara.`;
        this.finishPostLanding(player, extraAnimMs);
        return;
      }

      case 'free-parking': {
        if (this.settings.gameMode === 'monopoli-cepat' && this.freeParkingPot > 0) {
          const pot = this.freeParkingPot;
          this.freeParkingPot = 0;
          player.cash += pot;
          this.lastMoveNotice = `🅿️ JACKPOT! ${player.nickname} mengambil dana Parkir Bebas sebesar +${formatRupiah(pot)}!`;
          this.addLog(this.lastMoveNotice, 'card');
        } else {
          this.lastMoveNotice = `🅿️ ${player.nickname} bersantai di Parkir Bebas.`;
        }
        this.finishPostLanding(player, extraAnimMs);
        return;
      }

      case 'go-to-jail': {
        this.sendPlayerToJail(
          player,
          this.dice || [0, 0],
          `🚓 ${player.nickname} mendarat di Masuk Penjara! Langsung ditahan tanpa lewat START.`
        );
        return;
      }

      case 'tax': {
        const tax = tile.taxAmount || 100_000;
        this.lastMoveNotice = `💸 ${player.nickname} terkena ${tile.name} sebesar ${formatRupiah(tax)}.`;
        this.addLog(this.lastMoveNotice, 'rent');
        this.resolveBankFineOrCharge(player, tax, tile.name, extraAnimMs, true);
        return;
      }

      case 'chance':
      case 'community': {
        this.pendingCardDeck = tile.type;
        this.phase = 'draw_card_decision';
        this.lastMoveNotice =
          tile.type === 'chance'
            ? `❓ ${player.nickname} mendarat di KESEMPATAN! Klik tumpukan kartu untuk membuka.`
            : `📦 ${player.nickname} mendarat di DANA UMUM! Klik tumpukan kartu untuk membuka.`;
        this.recalculatePlayerNetWorth(player);
        this.resetTurnTimer(extraAnimMs);
        this.scheduleBotOrTimer(Math.max(1.8, extraAnimMs / 1000 + 0.6));
        this.broadcastState();
        return;
      }

      case 'property':
      case 'railroad':
      case 'utility': {
        const prop = this.properties[tile.index];
        if (!prop) {
          this.finishPostLanding(player, extraAnimMs);
          return;
        }

        if (!prop.ownerId) {
          this.pendingTileIndex = tile.index;
          this.phase = 'buy_decision';
          this.lastMoveNotice = `🏠 ${player.nickname} tiba di ${tile.name} (${formatRupiah(tile.price || 0)}). Beli atau Lewati?`;
          this.recalculatePlayerNetWorth(player);
          this.resetTurnTimer(extraAnimMs);
          this.scheduleBotOrTimer(Math.max(1.2, extraAnimMs / 1000 + 0.5));
          this.broadcastState();
          return;
        }

        if (prop.ownerId === player.playerId) {
          if (
            !prop.isMortgaged &&
            tile.type === 'property' &&
            tile.houseCost &&
            player.hasPassedStart &&
            prop.houses < 5 &&
            (prop.houses < 4 ? this.availableHouses > 0 : this.availableHotels > 0) &&
            player.cash >= tile.houseCost
          ) {
            this.pendingTileIndex = tile.index;
            this.buildableTileIndex = tile.index;
            this.phase = 'build_decision';
            this.lastMoveNotice = `🏡 ${player.nickname} tiba di lahannya (${tile.name}). Bangun ${
              prop.houses === 4 ? 'Hotel' : `Rumah #${prop.houses + 1}`
            }?`;
            this.recalculatePlayerNetWorth(player);
            this.resetTurnTimer(extraAnimMs);
            this.scheduleBotOrTimer(Math.max(2.6, extraAnimMs / 1000 + 2.0));
            this.broadcastState();
            return;
          }
          this.lastMoveNotice =
            !player.hasPassedStart && tile.type === 'property'
              ? `🏡 ${player.nickname} tiba di ${tile.name} (Putaran #1 sebelum lewat START — belum bisa bangun rumah).`
              : `🏡 ${player.nickname} berkunjung ke properti miliknya sendiri (${tile.name}).`;
          this.finishPostLanding(player, extraAnimMs);
          return;
        }

        const owner = this.players.get(prop.ownerId);
        if (!owner || owner.isBankrupt) {
          this.finishPostLanding(player, extraAnimMs);
          return;
        }

        if (prop.isMortgaged) {
          this.lastMoveNotice = `🏦 ${tile.name} sedang digadaikan — ${player.nickname} bebas sewa!`;
          this.addLog(this.lastMoveNotice, 'rent');
          this.finishPostLanding(player, extraAnimMs);
          return;
        }

        const rent = this.calculateRent(tile, prop, owner, diceSum, options);
        if (rent > 0 && player.heldCard === 'free_fine') {
          this.pendingFine = {
            amount: rent,
            reason: `Sewa ${tile.name} (${owner.nickname})`,
            addToFreeParking: false,
            creditorId: owner.playerId,
            rentTileIndex: tile.index,
          };
          this.phase = 'fine_decision';
          this.lastMoveNotice = `🛡️ ${player.nickname} singgah di ${tile.name} milik ${owner.nickname} (${formatRupiah(rent)})! Pakai Kartu Bebas Biaya atau bayar sewa?`;
          this.recalculatePlayerNetWorth(player);
          this.resetTurnTimer(extraAnimMs);
          this.scheduleBotOrTimer(Math.max(2.0, extraAnimMs / 1000 + 0.8));
          this.broadcastState();
          return;
        }

        this.completeRentPaymentAndTakeover(player, owner, tile, prop, rent, extraAnimMs);
        return;
      }
    }
  }

  private checkTakeoverOpportunity(
    player: MonopolyPlayerState,
    tile: MonopolyTileDef,
    prop: MonopolyPropertyState,
    extraAnimMs: number
  ): void {
    // Only city/region land (tile.type === 'property', < 5) can be acquired; Stasiun/PLN/PDAM & Hotel are immune!
    const takeoverCost = (tile.price || 0) + prop.houses * (tile.houseCost || 0);
    if (
      tile.type === 'property' &&
      prop.houses < 5 &&
      !prop.isMortgaged &&
      tile.price &&
      takeoverCost > 0 &&
      player.cash >= takeoverCost
    ) {
      this.pendingTileIndex = tile.index;
      this.takeoverCost = takeoverCost;
      this.phase = 'takeover_decision';
      this.lastMoveNotice = `🏴‍☠️ ${player.nickname} melunasi kewajiban di ${tile.name}! Ambil alih lahan + ${prop.houses} rumah seharga ${formatRupiah(takeoverCost)}?`;
      this.recalculateAllNetWorths();
      this.resetTurnTimer(extraAnimMs);
      this.scheduleBotOrTimer(Math.max(3.2, extraAnimMs / 1000 + 2.4));
      this.broadcastState();
      return;
    }
    this.finishPostLanding(player, extraAnimMs);
  }

  private completeRentPaymentAndTakeover(
    player: MonopolyPlayerState,
    owner: MonopolyPlayerState,
    tile: MonopolyTileDef,
    prop: MonopolyPropertyState,
    rent: number,
    extraAnimMs: number
  ): void {
    this.lastMoveNotice = `💰 ${player.nickname} membayar sewa ${tile.name} sebesar ${formatRupiah(rent)} kepada ${owner.nickname}!`;
    this.addLog(this.lastMoveNotice, 'rent');
    this.chargePlayer(
      player,
      rent,
      owner.playerId,
      `Sewa ${tile.name}`,
      extraAnimMs,
      false,
      () => {
        this.checkTakeoverOpportunity(player, tile, prop, extraAnimMs);
      },
      tile.index
    );
  }

  private finishPostLanding(player: MonopolyPlayerState, extraAnimMs: number): void {
    this.recalculateAllNetWorths();
    if (this.finished) {
      this.broadcastState();
      return;
    }

    if (this.pendingExtraRoll && !player.inJail) {
      this.phase = 'roll';
      this.hasRolledThisTurn = false;
      this.lastMoveNotice += ' • 🎲 Dapat lemparan tambahan karena dadu KEMBAR!';
    } else {
      this.phase = 'turn_end';
    }

    this.resetTurnTimer(extraAnimMs);
    this.scheduleBotOrTimer(Math.max(2.6, extraAnimMs / 1000 + 2.0));
    this.broadcastState();
  }

  private calculateRent(
    tile: MonopolyTileDef,
    prop: MonopolyPropertyState,
    owner: MonopolyPlayerState,
    diceSum: number,
    options?: { railroadMultiplier?: number; utilityTenX?: boolean }
  ): number {
    if (tile.type === 'railroad') {
      const stationsOwned = [5, 15, 25, 35].filter(
        (idx) => this.properties[idx]?.ownerId === owner.playerId && !this.properties[idx]?.isMortgaged
      ).length;
      const base = tile.rent?.[Math.max(0, stationsOwned - 1)] ?? 25_000;
      return base * (options?.railroadMultiplier || 1);
    }

    if (tile.type === 'utility') {
      const utilitiesOwned = [12, 28].filter(
        (idx) => this.properties[idx]?.ownerId === owner.playerId && !this.properties[idx]?.isMortgaged
      ).length;
      const rollBase = diceSum > 0 ? diceSum : 7;
      if (options?.utilityTenX || utilitiesOwned >= 2) {
        return rollBase * 10_000;
      }
      return rollBase * 4_000;
    }

    // Street property
    const rentTable = tile.rent || [10_000, 50_000, 150_000, 450_000, 625_000, 750_000];
    if (prop.houses > 0) {
      return rentTable[Math.min(5, prop.houses)] ?? rentTable[0];
    }

    const hasFullSet = tile.group ? this.playerOwnsGroup(owner.playerId, tile.group) : false;
    return hasFullSet ? rentTable[0] * 2 : rentTable[0];
  }

  // =========================================================================
  // CHANCE & COMMUNITY CHEST
  // =========================================================================

  private drawCard(deckType: 'chance' | 'community'): MonopolyCardDef {
    if (deckType === 'chance') {
      if (this.chanceDeck.length === 0) {
        this.chanceDeck = shuffleArray(MONOPOLY_CHANCE_CARDS.map((c) => c.id));
      }
      const id = this.chanceDeck.shift()!;
      const card = MONOPOLY_CHANCE_CARDS.find((c) => c.id === id) || MONOPOLY_CHANCE_CARDS[0];
      if (card.effect !== 'jail_free') {
        this.chanceDeck.push(card.id);
      }
      return card;
    }

    if (this.communityDeck.length === 0) {
      this.communityDeck = shuffleArray(MONOPOLY_COMMUNITY_CARDS.map((c) => c.id));
    }
    const id = this.communityDeck.shift()!;
    const card = MONOPOLY_COMMUNITY_CARDS.find((c) => c.id === id) || MONOPOLY_COMMUNITY_CARDS[0];
    if (card.effect !== 'jail_free') {
      this.communityDeck.push(card.id);
    }
    return card;
  }

  private handleDrawCard(player: MonopolyPlayerState): void {
    if (this.phase !== 'draw_card_decision' || !this.pendingCardDeck) return;
    const deck = this.pendingCardDeck;
    this.pendingCardDeck = null;

    const card = this.drawCard(deck);
    this.lastCard = card;
    if (this.lastMove) {
      this.lastMove.cardDrawn = card;
    }
    this.executeCard(player, card, 0);
  }

  private grantHoldableCard(
    player: MonopolyPlayerState,
    cardType: MonopolyHeldCardType,
    deckLabel: string
  ): void {
    const newLabel = cardType === 'free_jail' ? 'Kartu Bebas Penjara' : 'Kartu Bebas Biaya Denda';
    if (!player.heldCard) {
      player.heldCard = cardType;
      player.jailFreeCards = cardType === 'free_jail' ? 1 : 0;
      this.lastMoveNotice = `${deckLabel}: ${player.nickname} menyimpan ${newLabel} (1× pakai)!`;
      this.addLog(this.lastMoveNotice, 'card');
      this.finishPostLanding(player, 0);
      return;
    }

    const oldLabel = player.heldCard === 'free_jail' ? 'Kartu Bebas Penjara' : 'Kartu Bebas Biaya Denda';
    this.pendingHeldCard = cardType;
    this.phase = 'card_swap_decision';
    this.lastMoveNotice = `${deckLabel}: ${player.nickname} sudah menyimpan [${oldLabel}]. Ganti ke [${newLabel}] atau pertahankan kartu lama?`;
    this.resetTurnTimer(0);
    this.scheduleBotOrTimer(1.5);
    this.broadcastState();
  }

  private handleReplaceHeldCard(player: MonopolyPlayerState, replace: boolean): void {
    if (this.phase !== 'card_swap_decision' || !this.pendingHeldCard) return;
    const incoming = this.pendingHeldCard;
    this.pendingHeldCard = null;
    const newLabel = incoming === 'free_jail' ? 'Kartu Bebas Penjara' : 'Kartu Bebas Biaya Denda';
    const oldLabel = player.heldCard === 'free_jail' ? 'Kartu Bebas Penjara' : 'Kartu Bebas Biaya Denda';

    if (replace) {
      player.heldCard = incoming;
      player.jailFreeCards = incoming === 'free_jail' ? 1 : 0;
      this.lastMoveNotice = `🔄 ${player.nickname} menukar kartu simpanan menjadi [${newLabel}] (1× pakai)!`;
    } else {
      this.lastMoveNotice = `✋ ${player.nickname} menolak [${newLabel}] dan tetap menyimpan [${oldLabel}].`;
    }
    this.addLog(this.lastMoveNotice, 'card');
    this.finishPostLanding(player, 0);
  }

  private resolveBankFineOrCharge(
    player: MonopolyPlayerState,
    amount: number,
    reason: string,
    extraAnimMs: number,
    addToFreeParking: boolean
  ): void {
    if (amount > 0 && (player as any).skillFreeFine) {
      (player as any).skillFreeFine = false;
      this.lastMoveNotice = `🛡️ Skill Bebas Denda aktif — ${player.nickname} terbebas dari ${reason}!`;
      this.addLog(this.lastMoveNotice, 'card');
      this.finishPostLanding(player, extraAnimMs);
      return;
    }
    if (amount > 0 && player.heldCard === 'free_fine') {
      this.pendingFine = {
        amount,
        reason,
        addToFreeParking,
      };
      this.phase = 'fine_decision';
      this.lastMoveNotice = `🛡️ ${player.nickname} terkena ${reason} (${formatRupiah(amount)})! Pakai Kartu Bebas Biaya Denda (1×) atau bayar?`;
      this.recalculatePlayerNetWorth(player);
      this.resetTurnTimer(extraAnimMs);
      this.scheduleBotOrTimer(Math.max(2.0, extraAnimMs / 1000 + 0.8));
      this.broadcastState();
      return;
    }

    this.chargePlayer(player, amount, 'bank', reason, extraAnimMs, addToFreeParking);
  }

  private handleResolveFineCard(player: MonopolyPlayerState, useCard: boolean): void {
    // Direct jail bail free-card click in roll phase
    if (this.phase === 'roll' && player.inJail) {
      if (!useCard || player.heldCard !== 'free_fine') return;
      player.heldCard = null;
      player.inJail = false;
      player.jailTurns = 0;
      this.recalculatePlayerNetWorth(player);
      const msg = `🛡️ ${player.nickname} memakai Kartu Bebas Biaya Denda (1×) untuk bebas dari Penjara gratis! Silakan lempar dadu.`;
      this.lastMoveNotice = msg;
      this.addLog(msg, 'jail');
      this.resetTurnTimer(0);
      this.scheduleBotOrTimer(0.8);
      this.broadcastState();
      return;
    }

    // Waiving ANY debt (bank OR another player) during debt_resolution using Free Fine Card!
    if (this.phase === 'debt_resolution' && this.debt) {
      if (!useCard || player.heldCard !== 'free_fine') return;
      const { amount, reason, doublesPendingAfterPay, rentTileIndex } = this.debt;
      const forcedSkillRent = Boolean(this.debt.forcedSkillRent);
      player.heldCard = null;
      this.debt = null;
      this.addLog(`🛡️ ${player.nickname} memakai Kartu Bebas Biaya (1×) — tagihan ${formatRupiah(amount)} (${reason}) bebas bayar!`, 'card');

      if (this.pendingJailEscapeMove !== null) {
        const steps = this.pendingJailEscapeMove;
        this.pendingJailEscapeMove = null;
        player.inJail = false;
        player.jailTurns = 0;
        const dice = this.dice || [1, steps - 1];
        this.movePlayerBySteps(player, steps, dice, false, `🛡️ ${player.nickname} bebas denda Penjara pakai Kartu dan maju ${steps} langkah!`);
        return;
      }

      this.lastMoveNotice = `🛡️ ${player.nickname} bebas dari ${reason} menggunakan Kartu Bebas Biaya!`;
      if (forcedSkillRent) {
        this.processPendingSkillRents();
        return;
      }
      this.pendingExtraRoll = doublesPendingAfterPay;
      if (rentTileIndex !== undefined && rentTileIndex !== null && player.position === rentTileIndex) {
        const rentTile = MONOPOLY_BOARD_TILES[rentTileIndex];
        const rentProp = this.properties[rentTileIndex];
        if (rentTile && rentProp && rentProp.ownerId && rentProp.ownerId !== player.playerId) {
          this.checkTakeoverOpportunity(player, rentTile, rentProp, 0);
          return;
        }
      }
      this.finishPostLanding(player, 0);
      return;
    }

    if (this.phase !== 'fine_decision' || !this.pendingFine) return;
    const fine = this.pendingFine;
    this.pendingFine = null;

    if ((useCard && player.heldCard === 'free_fine') || (player as any).skillFreeFine) {
      if (useCard && player.heldCard === 'free_fine') player.heldCard = null;
      (player as any).skillFreeFine = false;
      const msg = `🛡️ ${player.nickname} memakai Kartu Bebas Biaya (1×) — bebas dari ${fine.reason} (${formatRupiah(fine.amount)})!`;
      this.lastMoveNotice = msg;
      this.addLog(msg, 'card');

      if (fine.isJailBail && fine.rollTotalForJail) {
        player.inJail = false;
        player.jailTurns = 0;
        this.pendingExtraRoll = false;
        this.movePlayerBySteps(player, fine.rollTotalForJail, this.dice || [1, fine.rollTotalForJail - 1], false, msg);
        return;
      }

      if (fine.rentTileIndex !== undefined && fine.rentTileIndex !== null) {
        const rentTile = MONOPOLY_BOARD_TILES[fine.rentTileIndex];
        const rentProp = this.properties[fine.rentTileIndex];
        if (rentTile && rentProp && rentProp.ownerId && rentProp.ownerId !== player.playerId) {
          this.checkTakeoverOpportunity(player, rentTile, rentProp, 0);
          return;
        }
      }

      this.finishPostLanding(player, 0);
      return;
    }

    // Pay normally
    if (fine.isJailBail && fine.rollTotalForJail) {
      if (player.cash >= fine.amount) {
        player.cash -= fine.amount;
        if (fine.addToFreeParking && this.settings.gameMode === 'monopoli-cepat') {
          this.freeParkingPot += fine.amount;
        }
        player.inJail = false;
        player.jailTurns = 0;
        this.pendingExtraRoll = false;
        const msg = `💸 ${player.nickname} bayar denda ${formatRupiah(fine.amount)} dan maju ${fine.rollTotalForJail} langkah.`;
        this.addLog(msg, 'jail');
        this.movePlayerBySteps(player, fine.rollTotalForJail, this.dice || [1, fine.rollTotalForJail - 1], false, msg);
        return;
      }
      this.pendingJailEscapeMove = fine.rollTotalForJail;
      this.enterDebtResolution(player, fine.amount, 'bank', fine.reason, false);
      return;
    }

    if (fine.rentTileIndex !== undefined && fine.rentTileIndex !== null && fine.creditorId && fine.creditorId !== 'bank') {
      const rentTile = MONOPOLY_BOARD_TILES[fine.rentTileIndex];
      const rentProp = this.properties[fine.rentTileIndex];
      const rentOwner = this.players.get(fine.creditorId);
      if (rentTile && rentProp && rentOwner && !rentOwner.isBankrupt) {
        this.completeRentPaymentAndTakeover(player, rentOwner, rentTile, rentProp, fine.amount, 0);
        return;
      }
    }

    if (fine.payAllPlayersEach && fine.payAllPlayersEach > 0) {
      const others = this.getActivePlayers().filter((p) => p.playerId !== player.playerId);
      const totalCost = fine.payAllPlayersEach * others.length;
      if (player.cash >= totalCost) {
        player.cash -= totalCost;
        others.forEach((o) => {
          o.cash += fine.payAllPlayersEach!;
        });
        this.lastMoveNotice = `💸 ${player.nickname} membayar ${formatRupiah(fine.payAllPlayersEach)} ke setiap pemain (${formatRupiah(totalCost)}).`;
        this.finishPostLanding(player, 0);
      } else {
        this.chargePlayer(player, totalCost, 'bank', fine.reason, 0, false);
      }
      return;
    }

    this.chargePlayer(player, fine.amount, fine.creditorId || 'bank', fine.reason, 0, fine.addToFreeParking);
  }

  private executeCard(player: MonopolyPlayerState, card: MonopolyCardDef, extraAnimMs: number): void {
    const deckLabel = card.deck === 'chance' ? '❓ Kesempatan' : '📦 Dana Umum';
    this.addLog(`${deckLabel} — ${player.nickname}: "${card.title}" (${card.description})`, 'card');

    switch (card.effect) {
      case 'gain_cash': {
        const amt = card.amount || 50_000;
        player.cash += amt;
        this.lastMoveNotice = `${deckLabel}: ${card.title} (+${formatRupiah(amt)})`;
        this.finishPostLanding(player, extraAnimMs);
        return;
      }

      case 'pay_cash': {
        const amt = card.amount || 50_000;
        this.lastMoveNotice = `${deckLabel}: ${card.title} (-${formatRupiah(amt)})`;
        this.resolveBankFineOrCharge(player, amt, card.title, extraAnimMs, true);
        return;
      }

      case 'jail_free': {
        this.grantHoldableCard(player, 'free_jail', deckLabel);
        return;
      }

      case 'fine_free': {
        this.grantHoldableCard(player, 'free_fine', deckLabel);
        return;
      }

      case 'go_to_jail': {
        this.sendPlayerToJail(player, this.dice || [0, 0], `🚓 ${deckLabel}: ${card.title}`, card);
        return;
      }

      case 'move_to': {
        const target = card.targetTile ?? 0;
        const { walkLen, finalTile } = this.movePlayerDirectlyTo(
          player,
          target,
          true,
          `${deckLabel}: ${card.title}`,
          card
        );
        const totalAnim = Math.max(extraAnimMs, 1050) + walkLen * 230;
        this.resolveLandingTile(player, finalTile, this.dice ? this.dice[0] + this.dice[1] : 7, totalAnim);
        return;
      }

      case 'move_back': {
        const backSteps = card.amount || 3;
        const target = (player.position - backSteps + 40) % 40;
        player.position = target;
        this.moveSeq += 1;
        this.lastMove = {
          seq: this.moveSeq,
          playerId: player.playerId,
          dice: this.dice || [0, 0],
          total: backSteps,
          isDouble: false,
          fromTile: (target + backSteps) % 40,
          toTile: target,
          walkPath: [target],
          passedGo: false,
          sentToJail: false,
          cardDrawn: card,
          summary: `${deckLabel}: Mundur ${backSteps} langkah!`,
        };
        this.resolveLandingTile(player, target, this.dice ? this.dice[0] + this.dice[1] : 7, Math.max(extraAnimMs, 1050) + 350);
        return;
      }

      case 'move_nearest_railroad': {
        const pos = player.position;
        const target = pos < 5 || pos >= 35 ? 5 : pos < 15 ? 15 : pos < 25 ? 25 : 35;
        const { walkLen } = this.movePlayerDirectlyTo(
          player,
          target,
          true,
          `${deckLabel}: ${card.title}`,
          card
        );
        this.resolveLandingTile(player, target, 0, Math.max(extraAnimMs, 1050) + walkLen * 230, { railroadMultiplier: 2 });
        return;
      }

      case 'move_nearest_utility': {
        const pos = player.position;
        const target = pos < 12 || pos >= 28 ? 12 : 28;
        const { walkLen } = this.movePlayerDirectlyTo(
          player,
          target,
          true,
          `${deckLabel}: ${card.title}`,
          card
        );
        const d1 = Math.floor(Math.random() * 6) + 1;
        const d2 = Math.floor(Math.random() * 6) + 1;
        this.resolveLandingTile(player, target, d1 + d2, Math.max(extraAnimMs, 1050) + walkLen * 230, { utilityTenX: true });
        return;
      }

      case 'repairs': {
        let houses = 0;
        let hotels = 0;
        Object.values(this.properties).forEach((p) => {
          if (p.ownerId === player.playerId) {
            if (p.houses === 5) hotels += 1;
            else houses += p.houses;
          }
        });
        const totalCost = houses * (card.perHouse || 25_000) + hotels * (card.perHotel || 100_000);
        if (totalCost <= 0) {
          this.lastMoveNotice = `${deckLabel}: Tidak ada rumah/hotel untuk diperbaiki (Rp 0).`;
          this.finishPostLanding(player, extraAnimMs);
          return;
        }
        this.lastMoveNotice = `${deckLabel}: Biaya perbaikan ${houses} rumah & ${hotels} hotel = ${formatRupiah(totalCost)}.`;
        this.resolveBankFineOrCharge(player, totalCost, card.title, extraAnimMs, true);
        return;
      }

      case 'pay_each_player': {
        const perPlayer = card.amount || 50_000;
        const others = this.getActivePlayers().filter((p) => p.playerId !== player.playerId);
        const totalCost = perPlayer * others.length;
        if (totalCost > 0 && player.heldCard === 'free_fine') {
          this.pendingFine = {
            amount: totalCost,
            reason: card.title,
            addToFreeParking: false,
            creditorId: 'bank',
            payAllPlayersEach: perPlayer,
          };
          this.phase = 'fine_decision';
          this.lastMoveNotice = `🛡️ ${player.nickname} terkena ${card.title} (${formatRupiah(totalCost)})! Pakai Kartu Bebas Biaya atau bayar?`;
          this.recalculatePlayerNetWorth(player);
          this.resetTurnTimer(extraAnimMs);
          this.scheduleBotOrTimer(Math.max(2.0, extraAnimMs / 1000 + 0.8));
          this.broadcastState();
          return;
        }
        if (player.cash >= totalCost) {
          player.cash -= totalCost;
          others.forEach((o) => {
            o.cash += perPlayer;
          });
          this.lastMoveNotice = `${deckLabel}: ${player.nickname} membayar ${formatRupiah(perPlayer)} ke setiap pemain (${formatRupiah(totalCost)}).`;
          this.finishPostLanding(player, extraAnimMs);
        } else {
          this.lastMoveNotice = `${deckLabel}: ${player.nickname} harus membayar ${formatRupiah(totalCost)} ke para pemain!`;
          this.chargePlayer(player, totalCost, 'bank', card.title, extraAnimMs, false);
        }
        return;
      }

      case 'collect_each_player': {
        const perPlayer = card.amount || 10_000;
        const others = this.getActivePlayers().filter((p) => p.playerId !== player.playerId);
        let collected = 0;
        others.forEach((o) => {
          const paid = Math.min(o.cash, perPlayer);
          o.cash -= paid;
          collected += paid;
        });
        player.cash += collected;
        this.lastMoveNotice = `${deckLabel}: ${player.nickname} mengumpulkan hadiah +${formatRupiah(collected)} dari pemain lain!`;
        this.finishPostLanding(player, extraAnimMs);
        return;
      }
    }
  }

  // =========================================================================
  // BUYING & LIVE AUCTION
  // =========================================================================

  private handleBuyProperty(player: MonopolyPlayerState): void {
    if (this.pendingTileIndex === null) return;
    const tile = MONOPOLY_BOARD_TILES[this.pendingTileIndex];
    const prop = this.properties[this.pendingTileIndex];
    if (!tile || !prop || prop.ownerId !== null || !tile.price) return;
    if (player.cash < tile.price) return;

    player.cash -= tile.price;
    prop.ownerId = player.playerId;
    this.pendingTileIndex = null;

    const msg = `🏡 ${player.nickname} membeli lahan ${tile.name} seharga ${formatRupiah(tile.price)}!`;
    this.lastMoveNotice = msg;
    this.addLog(msg, 'buy');

    // Automatically offer house building right after buying city land if player has already passed START & has enough cash
    if (
      player.hasPassedStart &&
      tile.type === 'property' &&
      tile.houseCost &&
      !prop.isMortgaged &&
      prop.houses < 4 &&
      this.availableHouses > 0 &&
      player.cash >= tile.houseCost
    ) {
      this.pendingTileIndex = tile.index;
      this.buildableTileIndex = tile.index;
      this.phase = 'build_decision';
      this.lastMoveNotice = `${msg} Mau langsung bangun Rumah #1 di ${tile.name}?`;
      this.recalculatePlayerNetWorth(player);
      this.resetTurnTimer(0);
      this.scheduleBotOrTimer(2.2);
      this.broadcastState();
      return;
    }

    this.finishPostLanding(player, 0);
  }

  private handleAcquireProperty(player: MonopolyPlayerState): void {
    if (this.phase !== 'takeover_decision' || this.pendingTileIndex === null) return;
    const tile = MONOPOLY_BOARD_TILES[this.pendingTileIndex];
    const prop = this.properties[this.pendingTileIndex];
    if (!tile || !prop || !prop.ownerId || prop.ownerId === player.playerId || prop.isMortgaged) return;
    // Non-city properties (Stasiun / PLN / PDAM) and Hotels (houses === 5) CANNOT be acquired!
    if (tile.type !== 'property' || prop.houses >= 5) {
      this.handleSkipTakeover(player);
      return;
    }

    const totalCost = (tile.price || 0) + prop.houses * (tile.houseCost || 0);
    if (totalCost <= 0 || player.cash < totalCost) return;

    const prevOwner = this.players.get(prop.ownerId);
    player.cash -= totalCost;
    if (prevOwner && !prevOwner.isBankrupt) {
      prevOwner.cash += totalCost;
    }
    prop.ownerId = player.playerId;
    this.pendingTileIndex = null;
    this.takeoverCost = null;

    const houseNote = prop.houses > 0 ? ` + ${prop.houses} Rumah` : '';
    const msg = `🏴‍☠️ AKUISISI! ${player.nickname} mengambil alih ${tile.name}${houseNote} dari ${prevOwner?.nickname || 'lawan'} (${formatRupiah(totalCost)})!`;
    this.lastMoveNotice = msg;
    this.addLog(msg, 'buy');

    // Allow building / upgrading directly via modal after acquiring opponent's city tile (if passed START once)
    if (
      player.hasPassedStart &&
      tile.type === 'property' &&
      tile.houseCost &&
      !prop.isMortgaged &&
      prop.houses < 5 &&
      player.cash >= tile.houseCost &&
      (prop.houses < 4 ? this.availableHouses > 0 : this.availableHotels > 0)
    ) {
      this.pendingTileIndex = tile.index;
      this.buildableTileIndex = tile.index;
      this.phase = 'build_decision';
      this.lastMoveNotice = `${msg} Mau langsung bangun ${prop.houses === 4 ? 'Hotel' : 'Rumah'} di ${tile.name}?`;
      this.recalculatePlayerNetWorth(player);
      this.resetTurnTimer(0);
      this.scheduleBotOrTimer(2.2);
      this.broadcastState();
      return;
    }

    this.finishPostLanding(player, 0);
  }

  private handleSkipTakeover(player: MonopolyPlayerState): void {
    if (this.phase !== 'takeover_decision') return;
    const tileName = this.pendingTileIndex !== null ? MONOPOLY_BOARD_TILES[this.pendingTileIndex]?.name : 'lahan';
    this.pendingTileIndex = null;
    this.takeoverCost = null;
    this.lastMoveNotice = `⏭️ ${player.nickname} memilih tidak mengambil alih ${tileName}.`;
    this.finishPostLanding(player, 0);
  }

  private handleSkipBuild(player: MonopolyPlayerState): void {
    if (this.phase !== 'build_decision') return;
    this.pendingTileIndex = null;
    this.buildableTileIndex = null;
    this.lastMoveNotice = `✅ ${player.nickname} selesai meninjau lahan.`;
    this.finishPostLanding(player, 0);
  }

  private handleSkipBuy(player: MonopolyPlayerState): void {
    if (this.pendingTileIndex === null) return;
    const tile = MONOPOLY_BOARD_TILES[this.pendingTileIndex];
    this.pendingTileIndex = null;
    const msg = `⏭️ ${player.nickname} melewati pembelian ${tile?.name || 'lahan'}.`;
    this.lastMoveNotice = msg;
    this.addLog(msg, 'move');
    this.finishPostLanding(player, 0);
  }

  private handleSellProperty(player: MonopolyPlayerState, tileIndex: number): void {
    const tile = MONOPOLY_BOARD_TILES[tileIndex];
    const prop = this.properties[tileIndex];
    if (!tile || !prop || prop.ownerId !== player.playerId) return;

    let refund = 0;
    if (prop.houses > 0) {
      const houseRefund = tile.houseCost ? Math.floor(tile.houseCost / 2) : 0;
      if (prop.houses === 5) {
        this.availableHotels += 1;
        refund += houseRefund * 5;
      } else {
        this.availableHouses += prop.houses;
        refund += houseRefund * prop.houses;
      }
      prop.houses = 0;
    }

    const baseSale = Math.floor((tile.price || 0) * 0.75);
    const landRefund = prop.isMortgaged
      ? Math.max(0, baseSale - (tile.mortgageValue || 0))
      : baseSale;
    refund += landRefund;

    prop.ownerId = null;
    prop.isMortgaged = false;
    prop.houses = 0;
    player.cash += refund;
    this.syncBuildingInventory();

    const msg = `🏷️ ${player.nickname} menjual properti ${tile.name} ke Bank (+${formatRupiah(refund)}).`;
    this.lastMoveNotice = msg;
    this.addLog(msg, 'build');
    this.recalculatePlayerNetWorth(player);
    if (this.phase === 'build_decision' && this.buildableTileIndex === tileIndex) {
      this.pendingTileIndex = null;
      this.buildableTileIndex = null;
      this.finishPostLanding(player, 0);
      return;
    }
    this.broadcastState();
  }

  // =========================================================================
  // PROPERTY MANAGEMENT (BUILD, SELL, MORTGAGE, UNMORTGAGE)
  // =========================================================================

  private canBuildInCurrentPhase(player: MonopolyPlayerState, tileIndex: number): boolean {
    if (this.phase === 'build_decision' || this.phase === 'turn_end') {
      return true;
    }
    if (this.phase === 'roll' && !player.inJail && this.pendingExtraRoll) {
      return Boolean(
        player.position === tileIndex &&
          this.lastMove &&
          this.lastMove.playerId === player.playerId &&
          this.lastMove.toTile === tileIndex &&
          this.lastMove.walkPath.length > 0
      );
    }
    return false;
  }

  public playerOwnsGroup(playerId: string, group: MonopolyColorGroup): boolean {
    const groupTiles = MONOPOLY_GROUP_META[group].tileIndices;
    return groupTiles.every((idx) => this.properties[idx]?.ownerId === playerId);
  }

  private syncBuildingInventory(): void {
    let housesInUse = 0;
    let hotelsInUse = 0;
    Object.values(this.properties).forEach((prop) => {
      if (prop.houses === 5) hotelsInUse += 1;
      else housesInUse += Math.max(0, Math.min(4, prop.houses || 0));
    });
    this.availableHouses = Math.max(0, MONOPOLY_PLAYER_LIMITS.totalHouses - housesInUse);
    this.availableHotels = Math.max(0, MONOPOLY_PLAYER_LIMITS.totalHotels - hotelsInUse);
  }

  private handleBuildHouse(player: MonopolyPlayerState, tileIndex: number): void {
    const tile = MONOPOLY_BOARD_TILES[tileIndex];
    const prop = this.properties[tileIndex];
    if (!tile || tile.type !== 'property' || !tile.houseCost || !prop) return;
    if (prop.ownerId !== player.playerId || prop.isMortgaged) return;

    // Rule #2: First lap before passing START allows buying land only. After passing START once, can build ONLY on the landed owned city tile!
    if (!player.hasPassedStart) return;
    if (player.position !== tileIndex) return;

    if (prop.houses >= 4) return; // Adding houses is strictly capped at 4 max (never jumps straight to Hotel!)
    if (player.cash < tile.houseCost) return;
    if (this.availableHouses <= 0) return;

    this.availableHouses -= 1;
    prop.houses += 1;
    player.cash -= tile.houseCost;
    this.syncBuildingInventory();
    if (!this.builtTilesThisTurn.includes(tileIndex)) {
      this.builtTilesThisTurn.push(tileIndex);
    }
    const msg = `🏠 ${player.nickname} membangun Rumah #${prop.houses} di ${tile.name} (-${formatRupiah(tile.houseCost)}).`;
    this.lastMoveNotice = msg;
    this.addLog(msg, 'build');

    this.recalculatePlayerNetWorth(player);

    // Building up to 4 houses CANNOT jump straight to Hotel on the same visit; must revisit tile later!
    if (this.phase === 'build_decision') {
      const canContinue =
        player.cash >= tile.houseCost &&
        prop.houses < 4 &&
        this.availableHouses > 0;
      if (!canContinue) {
        this.pendingTileIndex = null;
        this.buildableTileIndex = null;
        this.finishPostLanding(player, 0);
        return;
      }
    }

    this.broadcastState();
  }

  private handleUpgradeHotel(player: MonopolyPlayerState, tileIndex: number): void {
    const tile = MONOPOLY_BOARD_TILES[tileIndex];
    const prop = this.properties[tileIndex];
    if (!tile || tile.type !== 'property' || !tile.houseCost || !prop) return;
    if (prop.ownerId !== player.playerId || prop.isMortgaged) return;

    // Must have passed START once, be standing on this tile, have 4 houses, AND NOT have built houses on this tile in the current visit!
    if (!player.hasPassedStart) return;
    if (player.position !== tileIndex) return;
    if (prop.houses !== 4) return;
    if (this.builtTilesThisTurn.includes(tileIndex)) return;

    if (this.availableHotels <= 0) return;
    if (player.cash < tile.houseCost) return;

    this.availableHotels -= 1;
    this.availableHouses += 4;
    prop.houses = 5;
    player.cash -= tile.houseCost;
    this.syncBuildingInventory();

    const msg = `🏨 ${player.nickname} meresmikan HOTEL MEWAH 3D di ${tile.name} (-${formatRupiah(tile.houseCost)})!`;
    this.lastMoveNotice = msg;
    this.addLog(msg, 'build');

    this.recalculatePlayerNetWorth(player);

    if (this.phase === 'build_decision') {
      this.pendingTileIndex = null;
      this.buildableTileIndex = null;
      this.finishPostLanding(player, 0);
      return;
    }

    this.broadcastState();
  }

  private handleSellHouse(player: MonopolyPlayerState, tileIndex: number): void {
    const tile = MONOPOLY_BOARD_TILES[tileIndex];
    const prop = this.properties[tileIndex];
    if (!tile || tile.type !== 'property' || !tile.houseCost || !prop) return;
    if (prop.ownerId !== player.playerId || prop.houses <= 0) return;

    const refund = Math.floor(tile.houseCost / 2);

    if (prop.houses === 5) {
      this.availableHotels += 1;
      const restoreHouses = Math.min(4, this.availableHouses);
      this.availableHouses -= restoreHouses;
      prop.houses = restoreHouses;
      player.cash += refund;
      const msg = `💸 ${player.nickname} menjual Hotel di ${tile.name} (+${formatRupiah(refund)}).`;
      this.lastMoveNotice = msg;
      this.addLog(msg, 'build');
    } else {
      prop.houses -= 1;
      this.availableHouses += 1;
      player.cash += refund;
      const msg = `💸 ${player.nickname} menjual 1 Rumah di ${tile.name} (+${formatRupiah(refund)}).`;
      this.lastMoveNotice = msg;
      this.addLog(msg, 'build');
    }

    this.recalculatePlayerNetWorth(player);
    this.syncBuildingInventory();
    this.broadcastState();
  }

  private handleMortgageProperty(player: MonopolyPlayerState, tileIndex: number): void {
    const tile = MONOPOLY_BOARD_TILES[tileIndex];
    const prop = this.properties[tileIndex];
    if (!tile || !prop || prop.ownerId !== player.playerId || prop.isMortgaged || !tile.mortgageValue) return;
    if (prop.houses > 0) return;

    prop.isMortgaged = true;
    player.cash += tile.mortgageValue;
    const msg = `🏦 ${player.nickname} menggadaikan ${tile.name} (+${formatRupiah(tile.mortgageValue)}).`;
    this.lastMoveNotice = msg;
    this.addLog(msg, 'build');
    this.recalculatePlayerNetWorth(player);
    if (this.phase === 'build_decision' && this.buildableTileIndex === tileIndex) {
      this.pendingTileIndex = null;
      this.buildableTileIndex = null;
      this.finishPostLanding(player, 0);
      return;
    }
    this.broadcastState();
  }

  private handleUnmortgageProperty(player: MonopolyPlayerState, tileIndex: number): void {
    const tile = MONOPOLY_BOARD_TILES[tileIndex];
    const prop = this.properties[tileIndex];
    if (!tile || !prop || prop.ownerId !== player.playerId || !prop.isMortgaged || !tile.mortgageValue) return;

    const cost = Math.ceil(tile.mortgageValue * 1.1);
    if (player.cash < cost) return;

    player.cash -= cost;
    prop.isMortgaged = false;
    const msg = `🏦 ${player.nickname} menebus gadai ${tile.name} (-${formatRupiah(cost)}).`;
    this.lastMoveNotice = msg;
    this.addLog(msg, 'build');
    this.recalculatePlayerNetWorth(player);
    this.broadcastState();
  }

  // =========================================================================
  // DEBT RESOLUTION, BANKRUPTCY & FINISH
  // =========================================================================

  private getMaxLiquidableCash(player: MonopolyPlayerState): number {
    let total = player.cash;
    Object.values(this.properties).forEach((prop) => {
      if (prop.ownerId !== player.playerId) return;
      const tile = MONOPOLY_BOARD_TILES[prop.tileIndex];
      if (!tile) return;
      if (prop.houses > 0 && tile.houseCost) {
        total += prop.houses * Math.floor(tile.houseCost / 2);
      }
      const baseSale = Math.floor((tile.price || 0) * 0.75);
      total += prop.isMortgaged
        ? Math.max(0, baseSale - (tile.mortgageValue || 0))
        : baseSale;
    });
    return total;
  }

  private chargePlayer(
    debtor: MonopolyPlayerState,
    amount: number,
    creditorId: string | 'bank',
    reason: string,
    extraAnimMs: number,
    addToFreeParking: boolean,
    afterPay?: () => void,
    rentTileIndex?: number | null
  ): void {
    if (debtor.cash >= amount) {
      debtor.cash -= amount;
      if (creditorId === 'bank') {
        if (addToFreeParking && this.settings.gameMode === 'monopoli-cepat') {
          this.freeParkingPot += amount;
        }
      } else {
        const creditor = this.players.get(creditorId);
        if (creditor && !creditor.isBankrupt) {
          creditor.cash += amount;
        }
      }
      if (afterPay) {
        afterPay();
      } else {
        this.finishPostLanding(debtor, extraAnimMs);
      }
      return;
    }

    // Cannot cover immediately -> enter debt resolution (or auto-liquidate if bot)
    this.enterDebtResolution(debtor, amount, creditorId, reason, this.pendingExtraRoll, extraAnimMs, rentTileIndex);
  }

  private enterDebtResolution(
    debtor: MonopolyPlayerState,
    amount: number,
    creditorId: string | 'bank',
    reason: string,
    doublesPendingAfterPay: boolean,
    extraAnimMs: number = 0,
    rentTileIndex: number | null = null
  ): void {
    this.phase = 'debt_resolution';
    this.debt = {
      debtorId: debtor.playerId,
      creditorId,
      amount,
      reason,
      doublesPendingAfterPay,
      rentTileIndex,
    };
    this.pendingExtraRoll = false;
    this.lastMoveNotice = `⚠️ ${debtor.nickname} kekurangan dana! Butuh ${formatRupiah(amount)} untuk ${reason}.`;
    this.addLog(this.lastMoveNotice, 'rent');
    this.recalculatePlayerNetWorth(debtor);
    this.resetTurnTimer(extraAnimMs);
    this.scheduleBotOrTimer(Math.max(1.0, extraAnimMs / 1000 + 0.4));
    this.broadcastState();
  }

  private handlePayDebt(player: MonopolyPlayerState): void {
    if (!this.debt || this.debt.debtorId !== player.playerId) return;
    if (player.cash < this.debt.amount) return;

    const { amount, creditorId, reason, doublesPendingAfterPay, rentTileIndex } = this.debt;
    const forcedSkillRent = Boolean(this.debt.forcedSkillRent);
    player.cash -= amount;
    if (creditorId === 'bank') {
      if (this.settings.gameMode === 'monopoli-cepat' && reason.toLowerCase().includes('pajak')) {
        this.freeParkingPot += amount;
      }
    } else {
      const creditor = this.players.get(creditorId);
      if (creditor && !creditor.isBankrupt) {
        creditor.cash += amount;
      }
    }

    this.debt = null;
    this.addLog(`✅ ${player.nickname} berhasil melunasi hutang ${formatRupiah(amount)} (${reason})!`, 'rent');
    if (forcedSkillRent) {
      this.processPendingSkillRents();
      return;
    }

    // If this was the mandatory 3rd-turn jail fine, release and walk now!
    if (this.pendingJailEscapeMove !== null) {
      const steps = this.pendingJailEscapeMove;
      this.pendingJailEscapeMove = null;
      player.inJail = false;
      player.jailTurns = 0;
      const dice = this.dice || [1, steps - 1];
      this.movePlayerBySteps(player, steps, dice, false, `🔓 ${player.nickname} melunasi denda Penjara dan maju ${steps} langkah.`);
      return;
    }

    if (rentTileIndex !== undefined && rentTileIndex !== null && player.position === rentTileIndex) {
      const rentTile = MONOPOLY_BOARD_TILES[rentTileIndex];
      const rentProp = this.properties[rentTileIndex];
      if (rentTile && rentProp && rentProp.ownerId && rentProp.ownerId !== player.playerId) {
        this.checkTakeoverOpportunity(player, rentTile, rentProp, 0);
        return;
      }
    }
    this.finishPostLanding(player, 0);
  }

  private autoLiquidateForAmount(player: MonopolyPlayerState, targetAmount: number): void {
    // 1. Sell houses/hotels from highest-house properties first (including stations/utilities)
    let guard = 0;
    while (player.cash < targetAmount && guard < 100) {
      guard++;
      const builtProps = Object.values(this.properties)
        .filter((p) => p.ownerId === player.playerId && p.houses > 0)
        .sort((a, b) => b.houses - a.houses);
      if (builtProps.length === 0) break;

      const beforeH = builtProps[0].houses;
      this.handleSellHouse(player, builtProps[0].tileIndex);
      if (builtProps[0].houses >= beforeH) break;
    }

    // 2. Mortgage unmortgaged empty properties (lowest value first)
    guard = 0;
    while (player.cash < targetAmount && guard < 40) {
      guard++;
      const mortgageable = Object.values(this.properties)
        .filter((p) => {
          if (p.ownerId !== player.playerId || p.isMortgaged || p.houses > 0) return false;
          const tile = MONOPOLY_BOARD_TILES[p.tileIndex];
          return Boolean(tile?.mortgageValue);
        })
        .sort((a, b) => (MONOPOLY_BOARD_TILES[a.tileIndex]?.price || 0) - (MONOPOLY_BOARD_TILES[b.tileIndex]?.price || 0));

      if (mortgageable.length === 0) break;
      this.handleMortgageProperty(player, mortgageable[0].tileIndex);
    }

    // 3. Sell properties outright when cash is still insufficient
    guard = 0;
    while (player.cash < targetAmount && guard < 40) {
      guard++;
      const sellable = Object.values(this.properties)
        .filter((p) => p.ownerId === player.playerId)
        .sort((a, b) => (MONOPOLY_BOARD_TILES[a.tileIndex]?.price || 0) - (MONOPOLY_BOARD_TILES[b.tileIndex]?.price || 0));

      if (sellable.length === 0) break;
      this.handleSellProperty(player, sellable[0].tileIndex);
    }
  }

  private declareBankruptcy(player: MonopolyPlayerState, creditorId: string | 'bank'): void {
    const forcedSkillRent = Boolean(this.debt?.forcedSkillRent);
    // Rule #5: Remove all buildings owned by bankrupt player & reset all their tiles back to blank unowned land
    Object.values(this.properties).forEach((prop) => {
      if (prop.ownerId === player.playerId) {
        if (prop.houses === 5) {
          this.availableHotels += 1;
        } else if (prop.houses > 0) {
          this.availableHouses += prop.houses;
        }
        prop.ownerId = null;
        prop.isMortgaged = false;
        prop.houses = 0;
      }
    });
    this.syncBuildingInventory();

    const creditor = creditorId !== 'bank' ? this.players.get(creditorId) : undefined;
    let settledAmount = 0;
    if (creditor && !creditor.isBankrupt) {
      settledAmount = this.debt?.creditorId === creditor.playerId ? this.debt.amount : Math.max(0, player.cash);
      creditor.cash += settledAmount;
    } else if (this.settings.gameMode === 'monopoli-cepat' && player.cash > 0) {
      this.freeParkingPot += player.cash;
    }

    this.bankruptCounter += 1;
    player.cash = 0;
    player.heldCard = null;
    player.jailFreeCards = 0;
    player.inJail = false;
    player.isBankrupt = true;
    player.bankruptOrder = this.bankruptCounter;
    player.netWorth = 0;

    this.debt = null;
    this.pendingTileIndex = null;
    this.takeoverCost = null;
    this.buildableTileIndex = null;
    this.builtTilesThisTurn = [];
    this.pendingJailEscapeMove = null;
    this.pendingCardDeck = null;
    this.pendingHeldCard = null;
    this.pendingSkillCard = null;
    this.pendingSkillChoice = null;
    if (!forcedSkillRent) this.pendingSkillLanding = null;
    this.pendingFine = null;
    this.builtTilesThisTurn = [];
    if (!forcedSkillRent) this.pendingExtraRoll = false;
    if (this.pendingTrade && (this.pendingTrade.fromPlayerId === player.playerId || this.pendingTrade.toPlayerId === player.playerId)) {
      this.pendingTrade = null;
    }

    const msg = creditor
      ? `💀 ${player.nickname} BANGKRUT! ${creditor.nickname} menerima ${formatRupiah(settledAmount)} & seluruh bangunannya dihapus menjadi lahan kosong.`
      : `💀 ${player.nickname} BANGKRUT dan seluruh lahannya dikosongkan!`;
    this.lastMoveNotice = msg;
    this.addLog(msg, 'bankrupt');

    this.recalculateAllNetWorths();

    if (forcedSkillRent) {
      const activePlayers = this.getActivePlayers();
      if (activePlayers.length <= 1) this.finishMatch(activePlayers[0] || null);
      else this.processPendingSkillRents();
      return;
    }

    const active = this.getActivePlayers();
    if (active.length <= 1) {
      this.finishMatch(active[0] || null);
      return;
    }

    this.advanceToNextPlayer();
  }

  private handleDeclareBankruptcy(player: MonopolyPlayerState): void {
    if (!this.debt || this.debt.debtorId !== player.playerId) return;
    const creditorId = this.debt.creditorId;
    this.autoLiquidateForAmount(player, this.debt.amount);
    if (player.cash >= this.debt.amount) {
      this.lastMoveNotice = `✅ ${player.nickname} masih mampu melunasi utang setelah menjual aset.`;
      this.addLog(this.lastMoveNotice, 'rent');
      this.handlePayDebt(player);
      return;
    }
    this.declareBankruptcy(player, creditorId);
  }

  private handleEndTurn(player: MonopolyPlayerState): void {
    player.consecutiveDoubles = 0;
    this.advanceToNextPlayer();
  }

  private advanceToNextPlayer(): void {
    const active = this.getActivePlayers();
    if (active.length <= 1) {
      this.finishMatch(active[0] || null);
      return;
    }

    let nextIdx = this.currentTurnIndex;
    for (let i = 0; i < this.playerOrder.length; i++) {
      nextIdx = (nextIdx + 1) % this.playerOrder.length;
      const candidate = this.players.get(this.playerOrder[nextIdx]);
      if (candidate && !candidate.isBankrupt) {
        break;
      }
    }

    if (nextIdx <= this.currentTurnIndex) {
      this.turnNumber += 1;
    }

    this.currentTurnIndex = nextIdx;
    this.phase = 'roll';
    this.dice = null;
    this.hasRolledThisTurn = false;
    this.pendingExtraRoll = false;
    this.pendingTileIndex = null;
    this.pendingCardDeck = null;
    this.pendingHeldCard = null;
    this.pendingSkillCard = null;
    this.pendingSkillChoice = null;
    this.pendingSkillLanding = null;
    this.pendingFine = null;
    this.builtTilesThisTurn = [];
    this.takeoverCost = null;
    this.buildableTileIndex = null;
    this.builtTilesThisTurn = [];
    this.pendingJailEscapeMove = null;
    this.pendingCardDeck = null;
    this.pendingHeldCard = null;
    this.pendingSkillCard = null;
    this.pendingSkillChoice = null;
    this.pendingSkillLanding = null;
    this.pendingFine = null;
    this.builtTilesThisTurn = [];
    this.debt = null;
    this.lastCard = null;

    const nextPlayer = this.players.get(this.playerOrder[this.currentTurnIndex]);
    this.lastMoveNotice = `🎯 Giliran ${nextPlayer?.nickname || 'Pemain'}! Lempar dadu untuk melangkah.`;
    this.resetTurnTimer(0);
    this.scheduleBotOrTimer(1.0);
    this.broadcastState();
  }

  private finishMatch(winner: MonopolyPlayerState | null): void {
    this.finished = true;
    this.phase = 'finished';
    this.winnerId = winner?.playerId || null;

    this.recalculateAllNetWorths();

    // Rank: winner = 1, active sorted by netWorth, then bankrupt players in reverse order of elimination
    const sorted = Array.from(this.players.values()).sort((a, b) => {
      if (a.playerId === this.winnerId) return -1;
      if (b.playerId === this.winnerId) return 1;
      if (!a.isBankrupt && b.isBankrupt) return -1;
      if (a.isBankrupt && !b.isBankrupt) return 1;
      if (a.isBankrupt && b.isBankrupt) {
        return (b.bankruptOrder || 0) - (a.bankruptOrder || 0);
      }
      return b.netWorth - a.netWorth;
    });

    this.rankings = sorted.map((p, idx) => {
      p.rank = idx + 1;
      return {
        playerId: p.playerId,
        nickname: p.nickname,
        avatar: p.avatar,
        rank: idx + 1,
        finalHeight: p.netWorth,
        fallCount: p.isBankrupt ? 1 : 0,
        skillsUsedCount: this.countOwnedProperties(p.playerId),
        score: Math.max(0, p.netWorth + (idx === 0 ? 1000 : 0)),
      };
    });

    if (winner) {
      this.lastMoveNotice = `🏆 ${winner.nickname} MENANG MONOPOLI! Total Kekayaan: ${formatRupiah(winner.netWorth)}!`;
      this.addLog(this.lastMoveNotice, 'system');
    }

    this.broadcastState();
    this.emitFinished();
  }

  // =========================================================================
  // BOT AI ENGINE (Full Playthrough Support)
  // =========================================================================

  private executeBotTurnStep(bot: MonopolyPlayerState): void {
    if (this.finished || bot.isBankrupt) return;
    if (this.phase === 'skill_use_decision') {
      this.handleOptionalSkill(bot, true);
      return;
    }

    if (this.phase === 'roll') {
      if (bot.inJail) {
        if (bot.heldCard === 'free_jail' || bot.jailFreeCards > 0) {
          this.handleUseJailCard(bot);
          return;
        }
        if (bot.heldCard === 'free_fine') {
          this.handleResolveFineCard(bot, true);
          return;
        }
        if (bot.cash >= 250_000 && this.countOwnedProperties(bot.playerId) >= 2) {
          this.handlePayJailBail(bot);
          return;
        }
      }
      this.handleRollDice(bot);
      return;
    }

    if (this.phase === 'skill_card_decision' && this.pendingSkillCard) {
      const replaceIdx = this.pickBotSkillCardReplaceIndex(bot, this.pendingSkillCard);
      this.handleSkillCardDecision(bot, replaceIdx);
      return;
    }

    if (this.phase === 'skill_target_decision' && this.pendingSkillChoice) {
      const targetTile = this.pickBotSkillTargetTile(
        bot,
        this.pendingSkillChoice.skill,
        this.pendingSkillChoice.sourceTile
      );
      this.handleSkillTargetSelection(bot, targetTile);
      return;
    }

    if (this.phase === 'draw_card_decision') {
      this.handleDrawCard(bot);
      return;
    }

    if (this.phase === 'card_swap_decision') {
      const wantSwap = this.pendingHeldCard === 'free_fine' && bot.heldCard !== 'free_fine';
      this.handleReplaceHeldCard(bot, wantSwap);
      return;
    }

    if (this.phase === 'fine_decision' && this.pendingFine) {
      const useCard = bot.heldCard === 'free_fine' && (this.pendingFine.amount >= 50_000 || bot.cash < this.pendingFine.amount);
      this.handleResolveFineCard(bot, useCard);
      return;
    }

    if (this.phase === 'buy_decision' && this.pendingTileIndex !== null) {
      const tile = MONOPOLY_BOARD_TILES[this.pendingTileIndex];
      const reserve = 120_000;
      const completesGroup =
        tile?.group &&
        MONOPOLY_GROUP_META[tile.group].tileIndices.filter((idx) => this.properties[idx]?.ownerId === bot.playerId).length >=
          MONOPOLY_GROUP_META[tile.group].tileIndices.length - 1;

      if (tile?.price && (bot.cash - tile.price >= reserve || (completesGroup && bot.cash >= tile.price))) {
        this.handleBuyProperty(bot);
      } else {
        this.handleSkipBuy(bot);
      }
      return;
    }

    if (this.phase === 'build_decision' && this.buildableTileIndex !== null) {
      const bTile = MONOPOLY_BOARD_TILES[this.buildableTileIndex];
      const bProp = this.properties[this.buildableTileIndex];
      let builtCount = 0;
      while (
        this.phase === 'build_decision' &&
        bTile?.type === 'property' &&
        bTile?.houseCost &&
        bProp &&
        bProp.houses < 4 &&
        bot.cash - bTile.houseCost >= 150_000 &&
        builtCount < 3
      ) {
        const beforeH = bProp.houses;
        this.handleBuildHouse(bot, this.buildableTileIndex);
        if (bProp.houses <= beforeH) break;
        builtCount++;
      }
      if (
        this.phase === 'build_decision' &&
        bTile?.type === 'property' &&
        bTile?.houseCost &&
        bProp?.houses === 4 &&
        !this.builtTilesThisTurn.includes(this.buildableTileIndex) &&
        bot.cash - bTile.houseCost >= 180_000
      ) {
        this.handleUpgradeHotel(bot, this.buildableTileIndex);
      }
      if (this.phase === 'build_decision') {
        this.handleSkipBuild(bot);
      }
      return;
    }

    if (this.phase === 'takeover_decision' && this.takeoverCost) {
      if (bot.cash - this.takeoverCost >= 180_000) {
        this.handleAcquireProperty(bot);
      } else {
        this.handleSkipTakeover(bot);
      }
      return;
    }

    if (this.phase === 'debt_resolution' && this.debt) {
      if (bot.heldCard === 'free_fine') {
        this.handleResolveFineCard(bot, true);
        return;
      }
      this.handleDeclareBankruptcy(bot);
      return;
    }

    if (this.phase === 'turn_end') {
      this.botManageProperties(bot);
      this.handleEndTurn(bot);
    }
  }

  private botManageProperties(bot: MonopolyPlayerState): void {
    // Only unmortgage when flush with cash; house building happens strictly on landing after passing START
    if (bot.cash > 400_000) {
      const mortgaged = Object.values(this.properties).filter(
        (p) => p.ownerId === bot.playerId && p.isMortgaged
      );
      for (const prop of mortgaged) {
        const tile = MONOPOLY_BOARD_TILES[prop.tileIndex];
        const cost = tile?.mortgageValue ? Math.ceil(tile.mortgageValue * 1.1) : 9_999_999;
        if (bot.cash - cost >= 250_000) {
          this.handleUnmortgageProperty(bot, prop.tileIndex);
        }
      }
    }
  }

  private pickBotSkillCardReplaceIndex(bot: MonopolyPlayerState, incoming: MonopolySkillId): number | null {
    const rank: Record<MonopolySkillId, number> = {
      instant_hotel: 6,
      free_toll: 5,
      black_hole: 4,
      magnet: 3,
      wall: 2,
      relocate_player: 1,
    };
    const cards = bot.skillCards || [];
    if (cards.length < 2) return 0;

    // Prefer swapping out a duplicate or lowest-priority card when incoming is stronger
    const dupIdx = cards.findIndex((c) => c === incoming);
    if (dupIdx !== -1) return null;

    let worstIdx = 0;
    if ((rank[cards[1]] || 0) < (rank[cards[0]] || 0)) {
      worstIdx = 1;
    }
    return (rank[incoming] || 0) > (rank[cards[worstIdx]] || 0) ? worstIdx : null;
  }

  private pickBotSkillTargetTile(player: MonopolyPlayerState, skill: MonopolySkillId, sourceTile: number): number {
    const activeOpponents = this.getActivePlayers()
      .filter((p) => p.playerId !== player.playerId && !p.inJail)
      .sort((a, b) => b.netWorth - a.netWorth);

    // Highest-rent unmortgaged property owned by this player (excluding sourceTile)
    const ownedHighRent = Object.values(this.properties)
      .filter((p) => {
        if (p.ownerId !== player.playerId || p.isMortgaged || p.tileIndex === sourceTile) return false;
        const t = MONOPOLY_BOARD_TILES[p.tileIndex];
        return Boolean(t && t.type === 'property');
      })
      .sort((a, b) => {
        const ta = MONOPOLY_BOARD_TILES[a.tileIndex];
        const tb = MONOPOLY_BOARD_TILES[b.tileIndex];
        const ra = (ta?.rent?.[Math.min(5, a.houses)] || ta?.price || 0) + a.houses * 100_000;
        const rb = (tb?.rent?.[Math.min(5, b.houses)] || tb?.price || 0) + b.houses * 100_000;
        return rb - ra;
      });

    if (skill === 'wall') {
      // Place wall right ahead of the richest active opponent, avoiding existing structures & START
      for (const opp of activeOpponents) {
        for (const offset of [3, 4, 2, 5, 6, 1]) {
          const candidate = (opp.position + offset) % 40;
          if (candidate === 0 || candidate === 10) continue;
          const occupied = this.skillStructures.some((s) => s.tileIndex === candidate);
          if (!occupied) return candidate;
        }
      }
      if (ownedHighRent[0]) return ownedHighRent[0].tileIndex;
      return (sourceTile + 4) % 40;
    }

    if (skill === 'black_hole' || skill === 'relocate_player') {
      if (ownedHighRent[0]) return ownedHighRent[0].tileIndex;
      // Fallback: Pajak Mewah (38) or far opposite side of the board (never sourceTile)
      const fallback = sourceTile === 38 ? 4 : 38;
      return fallback !== sourceTile ? fallback : (sourceTile + 18) % 40;
    }

    return (sourceTile + 4) % 40;
  }

  private handleCurrentTurnTimeout(player: MonopolyPlayerState): void {
    if (this.phase === 'skill_use_decision') {
      this.handleOptionalSkill(player, false);
      return;
    }
    if (this.phase === 'skill_card_decision') { this.handleSkillCardDecision(player, null); return; }
    if (this.phase === 'skill_target_decision') {
      const target = this.pickBotSkillTargetTile(
        player,
        this.pendingSkillChoice?.skill || 'wall',
        this.pendingSkillChoice?.sourceTile ?? player.position
      );
      this.handleSkillTargetSelection(player, target);
      return;
    }
    if (this.phase === 'roll') {
      this.handleRollDice(player);
      return;
    }

    if (this.phase === 'draw_card_decision') {
      this.handleDrawCard(player);
      return;
    }
    if (this.phase === 'card_swap_decision') {
      this.handleReplaceHeldCard(player, false);
      return;
    }
    if (this.phase === 'fine_decision') {
      const shouldWaive = Boolean(player.heldCard === 'free_fine' && (this.pendingFine?.amount || 0) >= player.cash);
      this.handleResolveFineCard(player, shouldWaive);
      return;
    }
    if (this.phase === 'buy_decision') {
      this.handleSkipBuy(player);
      return;
    }
    if (this.phase === 'build_decision') {
      this.handleSkipBuild(player);
      return;
    }
    if (this.phase === 'takeover_decision') {
      this.handleSkipTakeover(player);
      return;
    }
    if (this.phase === 'debt_resolution' && this.debt) {
      if (player.heldCard === 'free_fine') {
        this.handleResolveFineCard(player, true);
        return;
      }
      this.handleDeclareBankruptcy(player);
      return;
    }
    if (this.phase === 'turn_end') {
      this.handleEndTurn(player);
    }
  }

  // =========================================================================
  // HELPERS, PLAYER LIFECYCLE & STATE SERIALIZATION
  // =========================================================================

  private getActivePlayers(): MonopolyPlayerState[] {
    return this.playerOrder
      .map((id) => this.players.get(id))
      .filter((p): p is MonopolyPlayerState => Boolean(p && !p.isBankrupt));
  }

  private countOwnedProperties(playerId: string): number {
    return Object.values(this.properties).filter((p) => p.ownerId === playerId).length;
  }

  private recalculatePlayerNetWorth(player: MonopolyPlayerState): void {
    if (player.isBankrupt) {
      player.netWorth = 0;
      return;
    }
    let worth = player.cash;
    Object.values(this.properties).forEach((prop) => {
      if (prop.ownerId !== player.playerId) return;
      const tile = MONOPOLY_BOARD_TILES[prop.tileIndex];
      if (!tile) return;
      worth += prop.isMortgaged ? (tile.mortgageValue || 0) : (tile.price || 0);
      if (prop.houses > 0 && tile.houseCost) {
        worth += prop.houses * tile.houseCost;
      }
    });
    player.netWorth = worth;
  }

  private recalculateAllNetWorths(): void {
    this.players.forEach((p) => this.recalculatePlayerNetWorth(p));
  }

  private addLog(text: string, type: MonopolyLogEntry['type']): void {
    this.logSeq += 1;
    this.logs.unshift({
      id: `log_${Date.now()}_${this.logSeq}`,
      text,
      type,
      timestamp: Date.now(),
    });
    if (this.logs.length > MAX_LOGS) {
      this.logs.length = MAX_LOGS;
    }
  }

  private resetTurnTimer(extraAnimMs: number): void {
    const now = Date.now();
    this.turnTimeRemaining = TURN_DURATION_SECONDS + extraAnimMs / 1000;
    this.turnStartedAt = now;
    this.moveAnimUntil = extraAnimMs > 0 ? now + extraAnimMs : null;
  }

  private scheduleBotOrTimer(seconds: number): void {
    const current = this.players.get(this.playerOrder[this.currentTurnIndex]);
    if (current?.isBot) {
      this.botTimer = seconds;
    }
  }

  public handlePlayerDisconnect(playerId: string): void {
    const p = this.players.get(playerId);
    if (p) {
      p.isConnected = false;
      this.broadcastState();
    }
  }

  public handlePlayerReconnect(player: Player): void {
    const p = this.players.get(player.id);
    if (p) {
      p.isConnected = true;
      p.nickname = player.nickname;
      p.avatar = player.avatar;
      this.broadcastState();
    }
  }

  public handleSkill(_playerId: string, _skill: any): void {
    // Monopoly does not use Panjat Pinang skills
  }

  public removePlayer(targetPlayerId: string): void {
    const target = this.players.get(targetPlayerId);
    if (!target) return;

    if (!target.isBankrupt) {
      const wasCurrentTurn = this.playerOrder[this.currentTurnIndex] === targetPlayerId;
      this.declareBankruptcy(target, 'bank');
      if (this.finished) return;
      if (wasCurrentTurn) return;
    }

    const idx = this.playerOrder.indexOf(targetPlayerId);
    if (idx !== -1) {
      this.playerOrder.splice(idx, 1);
      if (this.currentTurnIndex >= this.playerOrder.length) {
        this.currentTurnIndex = 0;
      }
    }
    this.players.delete(targetPlayerId);
    this.broadcastState();
  }

  public getPlayerColor(playerId: string): MonopolyColor | undefined {
    return this.players.get(playerId)?.color;
  }

  public getState(): MonopolyGameState {
    const playersRecord: Record<string, MonopolyPlayerState> = {};
    this.players.forEach((val, key) => {
      playersRecord[key] = { ...val };
    });

    const propsRecord: Record<number, MonopolyPropertyState> = {};
    Object.entries(this.properties).forEach(([k, v]) => {
      propsRecord[Number(k)] = { ...v };
    });

    const currentPlayerId = this.playerOrder[this.currentTurnIndex] || '';
    const currentPlayer = this.players.get(currentPlayerId);

    return {
      gameId: 'monopoli',
      gameMode: this.settings?.gameMode || 'monopoli-klasik',
      stateVersion: this.stateVersion,
      status: this.finished ? 'finished' : 'in-game',
      turnNumber: this.turnNumber,
      currentTurnPlayerId: currentPlayerId,
      currentTurnColor: currentPlayer?.color || 'red',
      phase: this.phase,
      dice: this.dice ? [this.dice[0], this.dice[1]] : null,
      hasRolledThisTurn: this.hasRolledThisTurn,
      pendingExtraRoll: this.pendingExtraRoll,
      pendingTileIndex: this.pendingTileIndex,
      takeoverCost: this.takeoverCost,
      buildableTileIndex: this.buildableTileIndex,
      builtTilesThisTurn: [...this.builtTilesThisTurn],
      pendingCardDeck: this.pendingCardDeck,
      pendingHeldCard: this.pendingHeldCard,
      pendingSkillCard: this.pendingSkillCard,
      pendingSkillChoice: this.pendingSkillChoice ? { ...this.pendingSkillChoice } : null,
      pendingSkillLanding: this.pendingSkillLanding ? { ...this.pendingSkillLanding, options: this.pendingSkillLanding.options ? { ...this.pendingSkillLanding.options } : undefined } : null,
      pendingSkillRentQueue: this.pendingSkillRentQueue.map((entry) => ({ ...entry })),
      pendingSkillRentActorId: this.pendingSkillRentActorId,
      pendingFine: this.pendingFine
        ? {
            amount: this.pendingFine.amount,
            reason: this.pendingFine.reason,
            addToFreeParking: this.pendingFine.addToFreeParking,
            isJailBail: this.pendingFine.isJailBail,
            creditorId: this.pendingFine.creditorId,
            rentTileIndex: this.pendingFine.rentTileIndex,
            payAllPlayersEach: this.pendingFine.payAllPlayersEach,
          }
        : null,
      turnTimeRemaining: Math.max(0, Math.ceil(this.turnTimeRemaining)),
      turnStartedAt: this.turnStartedAt,
      moveAnimUntil: this.moveAnimUntil,
      availableHouses: this.availableHouses,
      availableHotels: this.availableHotels,
      freeParkingPot: this.freeParkingPot,
      players: playersRecord,
      playerOrder: [...this.playerOrder],
      properties: propsRecord,
      skillStructures: [...this.skillStructures],
      lastSkillEffect: this.lastSkillEffect ? { ...this.lastSkillEffect } : null,
      auction: this.auction ? { ...this.auction } : null,
      pendingTrade: this.pendingTrade ? { ...this.pendingTrade } : null,
      debt: this.debt ? { ...this.debt } : null,
      lastCard: this.lastCard ? { ...this.lastCard } : null,
      lastMove: this.lastMove ? { ...this.lastMove } : null,
      lastMoveNotice: this.lastMoveNotice,
      logs: [...this.logs],
      winnerId: this.winnerId,
      rankings: [...this.rankings],
    };
  }

  public isFinished(): boolean {
    return this.finished;
  }

  public getResults(): GameResultData {
    return {
      gameId: 'monopoli',
      gameMode: this.settings?.gameMode || 'monopoli-klasik',
      winner: this.rankings[0] || null,
      rankings: this.rankings,
      endedAt: Date.now(),
    };
  }

  public cleanup(): void {
    // No external timers to clear
  }

  private broadcastState(): void {
    this.stateVersion += 1;
    if (this.io && this.roomId) {
      const state = this.getState();
      this.io.to(this.roomId).emit('game:monopoli_state', state);
      this.io.to(this.roomId).emit('game:state', state);
    }
  }

  private emitFinished(): void {
    if (this.io && this.roomId) {
      this.io.to(this.roomId).emit('game:finished', this.getResults());
    }
  }
}
