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
  MonopolyCardDef,
  MonopolyMoveEvent,
  MonopolyAuctionState,
  MonopolyTradeOffer,
  MonopolyDebtState,
  MonopolyTurnPhase,
  MonopolyLogEntry,
  MonopolyGameState,
  MonopolyInput,
  MONOPOLY_BOARD_TILES,
  MONOPOLY_CHANCE_CARDS,
  MONOPOLY_COMMUNITY_CARDS,
  MONOPOLY_GROUP_META,
  MONOPOLY_PLAYER_LIMITS,
  formatRupiah,
} from '@gamehouse/shared';
import { GameModule } from '../../core/GameModule';
import { Server as SocketIOServer } from 'socket.io';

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
  public readonly availableModes: GameMode[] = ['monopoli-klasik', 'monopoli-cepat'];

  private roomId: string = '';
  private io?: SocketIOServer | any;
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
  private pendingJailEscapeMove: number | null = null;

  private turnTimeRemaining: number = TURN_DURATION_SECONDS;
  private turnStartedAt: number = Date.now();
  private moveAnimUntil: number | null = null;

  private availableHouses: number = MONOPOLY_PLAYER_LIMITS.totalHouses;
  private availableHotels: number = MONOPOLY_PLAYER_LIMITS.totalHotels;
  private freeParkingPot: number = 0;

  private properties: Record<number, MonopolyPropertyState> = {};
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
    io?: SocketIOServer | any
  ): void {
    this.roomId = roomId;
    this.settings = settings;
    this.io = io;

    this.players.clear();
    this.playerOrder = [];
    this.properties = {};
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
    this.takeoverCost = null;
    this.buildableTileIndex = null;
    this.pendingJailEscapeMove = null;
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
    this.lastMoveNotice = isFast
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
    if (saved.players) {
      Object.entries(saved.players).forEach(([pId, pState]: [string, any]) => {
        this.players.set(pId, { ...pState });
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

    // Expire trade offers cleanly
    if (this.pendingTrade && now >= this.pendingTrade.expiresAt) {
      this.addLog(`🤝 Tawaran trade dari ${this.players.get(this.pendingTrade.fromPlayerId)?.nickname || 'Pemain'} kedaluwarsa.`, 'trade');
      this.pendingTrade = null;
      this.broadcastState();
    }

    // Handle Bot Trade Response automatically
    if (this.pendingTrade) {
      const target = this.players.get(this.pendingTrade.toPlayerId);
      if (target?.isBot) {
        const accept = this.evaluateBotTrade(this.pendingTrade, target);
        this.handleRespondTrade(target.playerId, accept);
        return;
      }
    }

    // Wait while pawn walking animation plays
    if (this.moveAnimUntil && now < this.moveAnimUntil) {
      return;
    }

    // Handle Live Auction phase (bots + countdown)
    if (this.phase === 'auction' && this.auction) {
      this.botAuctionCooldownMs -= deltaTime * 1000;
      if (this.botAuctionCooldownMs <= 0) {
        this.botAuctionCooldownMs = 650;
        const acted = this.stepBotAuctionBid();
        if (acted) return;
      }
      if (now >= this.auction.expiresAt) {
        this.resolveAuction();
        return;
      }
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

    if (this.pendingTrade && now >= this.pendingTrade.expiresAt) {
      this.pendingTrade = null;
      changed = true;
    }

    if (this.pendingTrade) {
      const target = this.players.get(this.pendingTrade.toPlayerId);
      if (target?.isBot) {
        const accept = this.evaluateBotTrade(this.pendingTrade, target);
        this.handleRespondTrade(target.playerId, accept);
        return true;
      }
    }

    if (this.moveAnimUntil && now < this.moveAnimUntil) {
      return changed;
    }

    // Resolve auction bots / timeout in polling mode
    if (this.phase === 'auction' && this.auction) {
      let loopGuard = 0;
      while (this.phase === 'auction' && this.auction && loopGuard < 12) {
        loopGuard++;
        const acted = this.stepBotAuctionBid();
        if (acted) {
          changed = true;
        } else {
          break;
        }
      }
      if (this.phase === 'auction' && this.auction && now >= this.auction.expiresAt) {
        this.resolveAuction();
        return true;
      }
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
      case 'roll-dice':
        if (isTurnOwner && this.phase === 'roll') {
          this.handleRollDice(player);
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

      case 'start-auction':
        if (isTurnOwner && this.phase === 'buy_decision') {
          this.startAuctionForPendingTile();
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

      case 'auction-bid':
        if (this.phase === 'auction') {
          this.handleAuctionBid(playerId, Number(input.amount || 0));
        }
        break;

      case 'auction-pass':
        if (this.phase === 'auction') {
          this.handleAuctionPass(playerId);
        }
        break;

      case 'build-house':
        if (isTurnOwner && (this.phase === 'build_decision' || this.phase === 'turn_end')) {
          this.handleBuildHouse(player, Number(input.tileIndex));
        }
        break;

      case 'sell-house':
        if (isTurnOwner && (this.phase === 'turn_end' || this.phase === 'roll' || this.phase === 'debt_resolution')) {
          this.handleSellHouse(player, Number(input.tileIndex));
        }
        break;

      case 'mortgage-property':
        if (isTurnOwner && (this.phase === 'turn_end' || this.phase === 'roll' || this.phase === 'debt_resolution')) {
          this.handleMortgageProperty(player, Number(input.tileIndex));
        }
        break;

      case 'unmortgage-property':
        if (isTurnOwner && (this.phase === 'turn_end' || this.phase === 'roll')) {
          this.handleUnmortgageProperty(player, Number(input.tileIndex));
        }
        break;

      case 'propose-trade':
      case 'respond-trade':
      case 'cancel-trade':
        // Fitur Trade digantikan dengan Akuisisi Lahan Musuh saat mendarat
        break;

      case 'pay-debt':
        if (isTurnOwner && this.phase === 'debt_resolution') {
          this.handlePayDebt(player);
        }
        break;

      case 'declare-bankruptcy':
        if (isTurnOwner && this.phase === 'debt_resolution') {
          this.declareBankruptcy(player, this.debt?.creditorId || 'bank');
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

      // 3rd failed jail roll -> mandatory $50 bail, then move!
      const bail = MONOPOLY_PLAYER_LIMITS.jailBail;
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
    if (player.jailFreeCards <= 0) return;

    player.jailFreeCards -= 1;
    player.inJail = false;
    player.jailTurns = 0;

    const msg = `🎫 ${player.nickname} memakai Kartu Bebas Penjara! Silakan lempar dadu.`;
    this.lastMoveNotice = msg;
    this.addLog(msg, 'jail');
    this.resetTurnTimer(0);
    this.scheduleBotOrTimer(0.8);
    this.broadcastState();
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
      walkPath.push(next);
      if (next === 0) {
        passedGo = true;
      }
    }

    const toTile = walkPath[walkPath.length - 1] ?? fromTile;
    player.position = toTile;

    if (passedGo) {
      player.hasPassedStart = true;
      player.cash += MONOPOLY_PLAYER_LIMITS.goSalary;
      this.addLog(`🏁 ${player.nickname} melewati START dan menerima gaji +${formatRupiah(MONOPOLY_PLAYER_LIMITS.goSalary)}!`, 'move');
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
  ): { passedGo: boolean; walkLen: number } {
    const fromTile = player.position;
    const walkPath: number[] = [];
    let passedGo = false;

    if (targetTile !== fromTile) {
      let cur = fromTile;
      let guard = 0;
      while (cur !== targetTile && guard < 40) {
        cur = (cur + 1) % 40;
        walkPath.push(cur);
        if (cur === 0 && collectGoIfPassed) {
          passedGo = true;
        }
        guard++;
      }
    }

    player.position = targetTile;
    if (passedGo) {
      player.hasPassedStart = true;
      player.cash += MONOPOLY_PLAYER_LIMITS.goSalary;
      this.addLog(`🏁 ${player.nickname} melewati START dan menerima +${formatRupiah(MONOPOLY_PLAYER_LIMITS.goSalary)}!`, 'move');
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

    return { passedGo, walkLen: walkPath.length };
  }

  private sendPlayerToJail(player: MonopolyPlayerState, dice: [number, number], msg: string, cardDrawn: MonopolyCardDef | null = null): void {
    const fromTile = player.position;
    player.position = 10;
    player.inJail = true;
    player.jailTurns = 0;
    player.consecutiveDoubles = 0;
    this.pendingExtraRoll = false;
    this.pendingTileIndex = null;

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
    options?: { railroadMultiplier?: number; utilityTenX?: boolean }
  ): void {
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
        this.chargePlayer(player, tax, 'bank', tile.name, extraAnimMs, true);
        return;
      }

      case 'chance':
      case 'community': {
        const card = this.drawCard(tile.type);
        this.lastCard = card;
        if (this.lastMove) {
          this.lastMove.cardDrawn = card;
        }
        this.executeCard(player, card, extraAnimMs);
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
          this.lastMoveNotice = `🏠 ${player.nickname} tiba di ${tile.name} (${formatRupiah(tile.price || 0)}). Beli atau Lelang?`;
          this.recalculatePlayerNetWorth(player);
          this.resetTurnTimer(extraAnimMs);
          this.scheduleBotOrTimer(Math.max(1.2, extraAnimMs / 1000 + 0.5));
          this.broadcastState();
          return;
        }

        if (prop.ownerId === player.playerId) {
          if (
            !prop.isMortgaged &&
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
              prop.houses === 4 ? 'Hotel / Landmark' : `Rumah #${prop.houses + 1}`
            }?`;
            this.recalculatePlayerNetWorth(player);
            this.resetTurnTimer(extraAnimMs);
            this.scheduleBotOrTimer(Math.max(2.6, extraAnimMs / 1000 + 2.0));
            this.broadcastState();
            return;
          }
          this.lastMoveNotice = !player.hasPassedStart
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
        this.lastMoveNotice = `💰 ${player.nickname} membayar sewa ${tile.name} sebesar ${formatRupiah(rent)} kepada ${owner.nickname}!`;
        this.addLog(this.lastMoveNotice, 'rent');
        this.chargePlayer(player, rent, owner.playerId, `Sewa ${tile.name}`, extraAnimMs, false, () => {
          // Rule #3: After paying rent on opponent's land (not yet a Hotel), player may acquire the land + all houses!
          const takeoverCost = (tile.price || 0) + prop.houses * (tile.houseCost || 0);
          if (
            prop.houses < 5 &&
            !prop.isMortgaged &&
            tile.price &&
            takeoverCost > 0 &&
            player.cash >= takeoverCost
          ) {
            this.pendingTileIndex = tile.index;
            this.takeoverCost = takeoverCost;
            this.phase = 'takeover_decision';
            this.lastMoveNotice = `🏴‍☠️ ${player.nickname} melunasi sewa ${tile.name}! Ambil alih lahan + ${prop.houses} rumah seharga ${formatRupiah(takeoverCost)}?`;
            this.recalculateAllNetWorths();
            this.resetTurnTimer(extraAnimMs);
            this.scheduleBotOrTimer(Math.max(3.2, extraAnimMs / 1000 + 2.4));
            this.broadcastState();
            return;
          }
          this.finishPostLanding(player, extraAnimMs);
        });
        return;
      }
    }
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
      if (prop.houses > 0) {
        const upgradedStationRent = [25_000, 120_000, 240_000, 380_000, 550_000, 800_000];
        const base = upgradedStationRent[Math.min(5, prop.houses)] ?? 120_000;
        return base * (options?.railroadMultiplier || 1);
      }
      const stationsOwned = [5, 15, 25, 35].filter(
        (idx) => this.properties[idx]?.ownerId === owner.playerId && !this.properties[idx]?.isMortgaged
      ).length;
      const base = tile.rent?.[Math.max(0, stationsOwned - 1)] ?? 25_000;
      return base * (options?.railroadMultiplier || 1);
    }

    if (tile.type === 'utility') {
      if (prop.houses > 0) {
        const upgradedUtilRent = [40_000, 100_000, 200_000, 320_000, 480_000, 700_000];
        return upgradedUtilRent[Math.min(5, prop.houses)] ?? 100_000;
      }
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
        this.chargePlayer(player, amt, 'bank', card.title, extraAnimMs, true);
        return;
      }

      case 'jail_free': {
        player.jailFreeCards += 1;
        this.lastMoveNotice = `${deckLabel}: ${player.nickname} mendapat Kartu Bebas Penjara!`;
        this.finishPostLanding(player, extraAnimMs);
        return;
      }

      case 'go_to_jail': {
        this.sendPlayerToJail(player, this.dice || [0, 0], `🚓 ${deckLabel}: ${card.title}`, card);
        return;
      }

      case 'move_to': {
        const target = card.targetTile ?? 0;
        const { walkLen } = this.movePlayerDirectlyTo(
          player,
          target,
          true,
          `${deckLabel}: ${card.title}`,
          card
        );
        const totalAnim = extraAnimMs + walkLen * 180;
        this.resolveLandingTile(player, target, this.dice ? this.dice[0] + this.dice[1] : 7, totalAnim);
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
        this.resolveLandingTile(player, target, this.dice ? this.dice[0] + this.dice[1] : 7, extraAnimMs + 350);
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
        this.resolveLandingTile(player, target, 0, extraAnimMs + walkLen * 180, { railroadMultiplier: 2 });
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
        this.resolveLandingTile(player, target, d1 + d2, extraAnimMs + walkLen * 180, { utilityTenX: true });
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
        this.chargePlayer(player, totalCost, 'bank', card.title, extraAnimMs, true);
        return;
      }

      case 'pay_each_player': {
        const perPlayer = card.amount || 50_000;
        const others = this.getActivePlayers().filter((p) => p.playerId !== player.playerId);
        const totalCost = perPlayer * others.length;
        if (player.cash >= totalCost) {
          player.cash -= totalCost;
          others.forEach((o) => {
            o.cash += perPlayer;
          });
          this.lastMoveNotice = `${deckLabel}: ${player.nickname} membayar ${formatRupiah(perPlayer)} ke setiap pemain (${formatRupiah(totalCost)}).`;
          this.finishPostLanding(player, extraAnimMs);
        } else {
          // Charge to bank/pool or handle via debt to bank then distribute? To stay deterministic, charge bank or pay what's possible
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
    this.finishPostLanding(player, 0);
  }

  private handleAcquireProperty(player: MonopolyPlayerState): void {
    if (this.phase !== 'takeover_decision' || this.pendingTileIndex === null) return;
    const tile = MONOPOLY_BOARD_TILES[this.pendingTileIndex];
    const prop = this.properties[this.pendingTileIndex];
    if (!tile || !prop || !prop.ownerId || prop.ownerId === player.playerId || prop.isMortgaged) return;
    // Rule #3: Land that is already a Hotel (houses === 5) CANNOT be acquired!
    if (prop.houses >= 5) {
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

  private startAuctionForPendingTile(): void {
    if (this.pendingTileIndex === null) return;
    const tile = MONOPOLY_BOARD_TILES[this.pendingTileIndex];
    if (!tile) return;

    const activeIds = this.getActivePlayers().map((p) => p.playerId);
    this.phase = 'auction';
    this.auction = {
      tileIndex: tile.index,
      highestBid: 0,
      highestBidderId: null,
      passedPlayerIds: [],
      activeBidderIds: activeIds,
      expiresAt: Date.now() + AUCTION_DURATION_MS,
      roundCount: 0,
    };
    this.pendingTileIndex = null;
    this.botAuctionCooldownMs = 600;

    const msg = `🔨 LELANG DIMULAI untuk ${tile.name} (Harga normal ${formatRupiah(tile.price || 0)})!`;
    this.lastMoveNotice = msg;
    this.addLog(msg, 'auction');
    this.broadcastState();
  }

  private handleAuctionBid(playerId: string, amount: number): void {
    if (!this.auction || this.phase !== 'auction') return;
    const player = this.players.get(playerId);
    if (!player || player.isBankrupt) return;
    if (!this.auction.activeBidderIds.includes(playerId)) return;
    if (this.auction.passedPlayerIds.includes(playerId)) return;
    if (this.auction.highestBidderId === playerId) return;

    const minBid =
      this.auction.highestBid === 0
        ? MONOPOLY_PLAYER_LIMITS.minAuctionBid
        : this.auction.highestBid + MONOPOLY_PLAYER_LIMITS.auctionStep;
    const cleanAmount = Math.floor(amount);
    if (cleanAmount < minBid || cleanAmount > player.cash) return;

    this.auction.highestBid = cleanAmount;
    this.auction.highestBidderId = playerId;
    this.auction.roundCount += 1;
    this.auction.expiresAt = Date.now() + AUCTION_DURATION_MS;

    const tile = MONOPOLY_BOARD_TILES[this.auction.tileIndex];
    const msg = `🔨 ${player.nickname} menawar ${formatRupiah(cleanAmount)} untuk ${tile?.name || 'Properti'}!`;
    this.lastMoveNotice = msg;
    this.addLog(msg, 'auction');

    // Check if all other bidders have already passed
    if (this.auction.passedPlayerIds.length >= this.auction.activeBidderIds.length - 1) {
      this.resolveAuction();
      return;
    }

    this.broadcastState();
  }

  private handleAuctionPass(playerId: string): void {
    if (!this.auction || this.phase !== 'auction') return;
    if (!this.auction.activeBidderIds.includes(playerId)) return;
    if (this.auction.highestBidderId === playerId) return;
    if (this.auction.passedPlayerIds.includes(playerId)) return;

    this.auction.passedPlayerIds.push(playerId);
    const pName = this.players.get(playerId)?.nickname || 'Pemain';
    this.addLog(`⏭️ ${pName} mundur dari lelang.`, 'auction');

    const remainingActive = this.auction.activeBidderIds.filter(
      (id) => !this.auction!.passedPlayerIds.includes(id)
    );

    if (
      (this.auction.highestBidderId && remainingActive.length <= 1) ||
      (!this.auction.highestBidderId && remainingActive.length === 0)
    ) {
      this.resolveAuction();
      return;
    }

    this.broadcastState();
  }

  private resolveAuction(): void {
    if (!this.auction) return;
    const auc = this.auction;
    const tile = MONOPOLY_BOARD_TILES[auc.tileIndex];
    const prop = this.properties[auc.tileIndex];

    if (auc.highestBidderId && auc.highestBid > 0 && prop && tile) {
      const winner = this.players.get(auc.highestBidderId);
      if (winner && !winner.isBankrupt && winner.cash >= auc.highestBid) {
        winner.cash -= auc.highestBid;
        prop.ownerId = winner.playerId;
        const msg = `🎉 LELANG SELESAI! ${winner.nickname} memenangkan ${tile.name} seharga ${formatRupiah(auc.highestBid)}!`;
        this.lastMoveNotice = msg;
        this.addLog(msg, 'auction');
      }
    } else {
      const msg = `🔨 Lelang ${tile?.name || 'properti'} berakhir tanpa pemenang.`;
      this.lastMoveNotice = msg;
      this.addLog(msg, 'auction');
    }

    this.auction = null;
    const current = this.players.get(this.playerOrder[this.currentTurnIndex]);
    if (current) {
      this.finishPostLanding(current, 0);
    } else {
      this.advanceToNextPlayer();
    }
  }

  // =========================================================================
  // PROPERTY MANAGEMENT (BUILD, SELL, MORTGAGE, UNMORTGAGE)
  // =========================================================================

  public playerOwnsGroup(playerId: string, group: MonopolyColorGroup): boolean {
    const groupTiles = MONOPOLY_GROUP_META[group].tileIndices;
    return groupTiles.every((idx) => this.properties[idx]?.ownerId === playerId);
  }

  private handleBuildHouse(player: MonopolyPlayerState, tileIndex: number): void {
    const tile = MONOPOLY_BOARD_TILES[tileIndex];
    const prop = this.properties[tileIndex];
    if (!tile || (tile.type !== 'property' && tile.type !== 'railroad' && tile.type !== 'utility') || !tile.houseCost || !prop) return;
    if (prop.ownerId !== player.playerId || prop.isMortgaged) return;

    // Rule #2: First lap before passing START allows buying land only. After passing START once, can build ONLY on the landed owned tile!
    if (!player.hasPassedStart) return;
    if (player.position !== tileIndex) return;

    if (tile.group) {
      const myGroupTiles = MONOPOLY_GROUP_META[tile.group].tileIndices.filter(
        (idx) => this.properties[idx]?.ownerId === player.playerId
      );
      if (myGroupTiles.some((idx) => this.properties[idx]?.isMortgaged)) return;
    }

    if (prop.houses >= 5) return;
    if (player.cash < tile.houseCost) return;

    if (prop.houses < 4) {
      if (this.availableHouses <= 0) return;
      this.availableHouses -= 1;
      prop.houses += 1;
      player.cash -= tile.houseCost;
      const unitLabel = tile.type === 'railroad' ? 'Perluasan Stasiun' : tile.type === 'utility' ? 'Unit Utilitas' : 'Rumah';
      const msg = `🏠 ${player.nickname} membangun ${unitLabel} #${prop.houses} di ${tile.name} (-${formatRupiah(tile.houseCost)}).`;
      this.lastMoveNotice = msg;
      this.addLog(msg, 'build');
    } else {
      // Rule #4: Only after 4 houses can upgrade to Level 5 Hotel / Bespoke Landmark!
      if (this.availableHotels <= 0) return;
      this.availableHotels -= 1;
      this.availableHouses += 4;
      prop.houses = 5;
      player.cash -= tile.houseCost;
      const landmarkLabel = tile.type === 'railroad' ? 'MEGA STASIUN' : tile.type === 'utility' ? 'PUSAT UTILITAS' : 'HOTEL';
      const msg = `🏨 ${player.nickname} membangun ${landmarkLabel} di ${tile.name} (-${formatRupiah(tile.houseCost)})!`;
      this.lastMoveNotice = msg;
      this.addLog(msg, 'build');
    }

    this.recalculatePlayerNetWorth(player);

    // If inside build_decision and no further upgrades are possible on this tile, advance turn cleanly
    if (this.phase === 'build_decision') {
      const canContinue =
        prop.houses < 5 &&
        player.cash >= tile.houseCost &&
        (prop.houses < 4 ? this.availableHouses > 0 : this.availableHotels > 0);
      if (!canContinue) {
        this.pendingTileIndex = null;
        this.buildableTileIndex = null;
        this.finishPostLanding(player, 0);
        return;
      }
    }

    this.broadcastState();
  }

  private handleSellHouse(player: MonopolyPlayerState, tileIndex: number): void {
    const tile = MONOPOLY_BOARD_TILES[tileIndex];
    const prop = this.properties[tileIndex];
    if (!tile || (tile.type !== 'property' && tile.type !== 'railroad' && tile.type !== 'utility') || !tile.houseCost || !prop) return;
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
  // TRADING SYSTEM
  // =========================================================================

  private isPropertyTradeable(ownerId: string, tileIndex: number): boolean {
    const tile = MONOPOLY_BOARD_TILES[tileIndex];
    const prop = this.properties[tileIndex];
    if (!tile || !prop || prop.ownerId !== ownerId) return false;
    if (prop.houses > 0) return false;
    if (tile.group) {
      const myGroupTiles = MONOPOLY_GROUP_META[tile.group].tileIndices.filter(
        (idx) => this.properties[idx]?.ownerId === ownerId
      );
      if (myGroupTiles.some((idx) => (this.properties[idx]?.houses ?? 0) > 0)) {
        return false;
      }
    }
    return true;
  }

  private handleProposeTrade(fromPlayer: MonopolyPlayerState, input: any): void {
    const toPlayer = this.players.get(input.toPlayerId);
    if (!toPlayer || toPlayer.isBankrupt || toPlayer.playerId === fromPlayer.playerId) return;

    const offerCash = Math.max(0, Math.floor(Number(input.offerCash || 0)));
    const requestCash = Math.max(0, Math.floor(Number(input.requestCash || 0)));
    const offerJailCards = Math.max(0, Math.floor(Number(input.offerJailCards || 0)));
    const requestJailCards = Math.max(0, Math.floor(Number(input.requestJailCards || 0)));
    const offerProperties: number[] = Array.isArray(input.offerProperties)
      ? Array.from(new Set(input.offerProperties.map(Number)))
      : [];
    const requestProperties: number[] = Array.isArray(input.requestProperties)
      ? Array.from(new Set(input.requestProperties.map(Number)))
      : [];

    if (offerCash > fromPlayer.cash || requestCash > toPlayer.cash) return;
    if (offerJailCards > fromPlayer.jailFreeCards || requestJailCards > toPlayer.jailFreeCards) return;
    if (!offerProperties.every((idx) => this.isPropertyTradeable(fromPlayer.playerId, idx))) return;
    if (!requestProperties.every((idx) => this.isPropertyTradeable(toPlayer.playerId, idx))) return;

    if (
      offerCash === 0 &&
      requestCash === 0 &&
      offerProperties.length === 0 &&
      requestProperties.length === 0 &&
      offerJailCards === 0 &&
      requestJailCards === 0
    ) {
      return;
    }

    const offer: MonopolyTradeOffer = {
      id: `tr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      fromPlayerId: fromPlayer.playerId,
      toPlayerId: toPlayer.playerId,
      offerCash,
      offerProperties,
      offerJailCards,
      requestCash,
      requestProperties,
      requestJailCards,
      createdAt: Date.now(),
      expiresAt: Date.now() + TRADE_DURATION_MS,
    };

    this.pendingTrade = offer;
    this.addLog(`🤝 ${fromPlayer.nickname} menawarkan trade kepada ${toPlayer.nickname}.`, 'trade');

    // If target is a Bot, evaluate immediately!
    if (toPlayer.isBot) {
      const accept = this.evaluateBotTrade(offer, toPlayer);
      this.handleRespondTrade(toPlayer.playerId, accept);
      return;
    }

    this.broadcastState();
  }

  private handleRespondTrade(responderId: string, accept: boolean): void {
    const trade = this.pendingTrade;
    if (!trade || trade.toPlayerId !== responderId) return;

    const fromPlayer = this.players.get(trade.fromPlayerId);
    const toPlayer = this.players.get(trade.toPlayerId);
    this.pendingTrade = null;

    if (!accept || !fromPlayer || !toPlayer || fromPlayer.isBankrupt || toPlayer.isBankrupt) {
      this.addLog(`❌ ${toPlayer?.nickname || 'Pemain'} menolak tawaran trade.`, 'trade');
      this.broadcastState();
      return;
    }

    // Re-validate assets atomically
    if (
      fromPlayer.cash < trade.offerCash ||
      toPlayer.cash < trade.requestCash ||
      fromPlayer.jailFreeCards < trade.offerJailCards ||
      toPlayer.jailFreeCards < trade.requestJailCards ||
      !trade.offerProperties.every((idx) => this.isPropertyTradeable(fromPlayer.playerId, idx)) ||
      !trade.requestProperties.every((idx) => this.isPropertyTradeable(toPlayer.playerId, idx))
    ) {
      this.addLog('⚠️ Trade dibatalkan karena aset berubah.', 'trade');
      this.broadcastState();
      return;
    }

    fromPlayer.cash -= trade.offerCash;
    toPlayer.cash += trade.offerCash;
    toPlayer.cash -= trade.requestCash;
    fromPlayer.cash += trade.requestCash;

    fromPlayer.jailFreeCards -= trade.offerJailCards;
    toPlayer.jailFreeCards += trade.offerJailCards;
    toPlayer.jailFreeCards -= trade.requestJailCards;
    fromPlayer.jailFreeCards += trade.requestJailCards;

    trade.offerProperties.forEach((idx) => {
      if (this.properties[idx]) this.properties[idx].ownerId = toPlayer.playerId;
    });
    trade.requestProperties.forEach((idx) => {
      if (this.properties[idx]) this.properties[idx].ownerId = fromPlayer.playerId;
    });

    this.recalculateAllNetWorths();
    const msg = `🤝 TRADE DEAL! ${fromPlayer.nickname} & ${toPlayer.nickname} berhasil bertukar aset!`;
    this.lastMoveNotice = msg;
    this.addLog(msg, 'trade');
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
      if (!prop.isMortgaged && tile.mortgageValue) {
        total += tile.mortgageValue;
      }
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
    afterPay?: () => void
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
    this.enterDebtResolution(debtor, amount, creditorId, reason, this.pendingExtraRoll, extraAnimMs);
  }

  private enterDebtResolution(
    debtor: MonopolyPlayerState,
    amount: number,
    creditorId: string | 'bank',
    reason: string,
    doublesPendingAfterPay: boolean,
    extraAnimMs: number = 0
  ): void {
    this.phase = 'debt_resolution';
    this.debt = {
      debtorId: debtor.playerId,
      creditorId,
      amount,
      reason,
      doublesPendingAfterPay,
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

    const { amount, creditorId, reason, doublesPendingAfterPay } = this.debt;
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

    this.pendingExtraRoll = doublesPendingAfterPay;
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
  }

  private declareBankruptcy(player: MonopolyPlayerState, creditorId: string | 'bank'): void {
    // Liquidate any houses/hotels back to bank first
    Object.values(this.properties).forEach((prop) => {
      if (prop.ownerId === player.playerId && prop.houses > 0) {
        const tile = MONOPOLY_BOARD_TILES[prop.tileIndex];
        const houseVal = tile?.houseCost ? Math.floor(tile.houseCost / 2) : 0;
        if (prop.houses === 5) {
          this.availableHotels += 1;
          player.cash += houseVal * 5;
        } else {
          this.availableHouses += prop.houses;
          player.cash += houseVal * prop.houses;
        }
        prop.houses = 0;
      }
    });

    const creditor = creditorId !== 'bank' ? this.players.get(creditorId) : undefined;
    if (creditor && !creditor.isBankrupt) {
      creditor.cash += Math.max(0, player.cash);
      creditor.jailFreeCards += player.jailFreeCards;
      Object.values(this.properties).forEach((prop) => {
        if (prop.ownerId === player.playerId) {
          prop.ownerId = creditor.playerId;
        }
      });
    } else {
      Object.values(this.properties).forEach((prop) => {
        if (prop.ownerId === player.playerId) {
          prop.ownerId = null;
          prop.isMortgaged = false;
          prop.houses = 0;
        }
      });
    }

    this.bankruptCounter += 1;
    player.cash = 0;
    player.jailFreeCards = 0;
    player.inJail = false;
    player.isBankrupt = true;
    player.bankruptOrder = this.bankruptCounter;
    player.netWorth = 0;

    this.debt = null;
    this.pendingTileIndex = null;
    this.takeoverCost = null;
    this.buildableTileIndex = null;
    this.pendingJailEscapeMove = null;
    this.pendingExtraRoll = false;
    if (this.pendingTrade && (this.pendingTrade.fromPlayerId === player.playerId || this.pendingTrade.toPlayerId === player.playerId)) {
      this.pendingTrade = null;
    }

    const msg = creditor
      ? `💀 ${player.nickname} BANGKRUT! Seluruh aset diserahkan kepada ${creditor.nickname}.`
      : `💀 ${player.nickname} BANGKRUT dan keluar dari permainan!`;
    this.lastMoveNotice = msg;
    this.addLog(msg, 'bankrupt');

    this.recalculateAllNetWorths();

    const active = this.getActivePlayers();
    if (active.length <= 1) {
      this.finishMatch(active[0] || null);
      return;
    }

    this.advanceToNextPlayer();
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
    this.takeoverCost = null;
    this.buildableTileIndex = null;
    this.pendingJailEscapeMove = null;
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

    if (this.phase === 'roll') {
      if (bot.inJail) {
        if (bot.jailFreeCards > 0) {
          this.handleUseJailCard(bot);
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
        this.startAuctionForPendingTile();
      }
      return;
    }

    if (this.phase === 'build_decision' && this.buildableTileIndex !== null) {
      const bTile = MONOPOLY_BOARD_TILES[this.buildableTileIndex];
      const bProp = this.properties[this.buildableTileIndex];
      let builtCount = 0;
      while (
        this.phase === 'build_decision' &&
        bTile?.houseCost &&
        bProp &&
        bProp.houses < 5 &&
        bot.cash - bTile.houseCost >= 150_000 &&
        builtCount < 3
      ) {
        const beforeH = bProp.houses;
        this.handleBuildHouse(bot, this.buildableTileIndex);
        if (bProp.houses <= beforeH) break;
        builtCount++;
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
      this.autoLiquidateForAmount(bot, this.debt.amount);
      if (bot.cash >= this.debt.amount) {
        this.handlePayDebt(bot);
      } else {
        this.declareBankruptcy(bot, this.debt.creditorId);
      }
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

  private tryBotSwapWithOtherBot(bot: MonopolyPlayerState): void {
    for (const group of Object.keys(MONOPOLY_GROUP_META) as MonopolyColorGroup[]) {
      const groupIndices = MONOPOLY_GROUP_META[group].tileIndices;
      const myCount = groupIndices.filter((idx) => this.properties[idx]?.ownerId === bot.playerId).length;
      if (myCount === 0 || myCount === groupIndices.length) continue;

      const missingIdx = groupIndices.find((idx) => {
        const ownerId = this.properties[idx]?.ownerId;
        if (!ownerId || ownerId === bot.playerId) return false;
        const owner = this.players.get(ownerId);
        return Boolean(owner && owner.isBot && !owner.isBankrupt && this.isPropertyTradeable(ownerId, idx));
      });
      if (missingIdx === undefined) continue;

      const targetOwnerId = this.properties[missingIdx].ownerId!;
      const targetTile = MONOPOLY_BOARD_TILES[missingIdx];
      if (!targetTile?.price) continue;

      // Find a property bot owns that isn't part of a completed set (and ideally helps targetOwner)
      const offerable = Object.values(this.properties)
        .filter((p) => {
          if (p.ownerId !== bot.playerId || !this.isPropertyTradeable(bot.playerId, p.tileIndex)) return false;
          const t = MONOPOLY_BOARD_TILES[p.tileIndex];
          if (!t?.group) return true;
          if (t.group === group) return false;
          return !this.playerOwnsGroup(bot.playerId, t.group);
        })
        .sort((a, b) => {
          const tA = MONOPOLY_BOARD_TILES[a.tileIndex];
          const tB = MONOPOLY_BOARD_TILES[b.tileIndex];
          const helpsA =
            tA?.group &&
            MONOPOLY_GROUP_META[tA.group].tileIndices.some((i) => this.properties[i]?.ownerId === targetOwnerId)
              ? 1
              : 0;
          const helpsB =
            tB?.group &&
            MONOPOLY_GROUP_META[tB.group].tileIndices.some((i) => this.properties[i]?.ownerId === targetOwnerId)
              ? 1
              : 0;
          return helpsB - helpsA;
        });

      const giveProp = offerable[0];
      const givePrice = giveProp ? MONOPOLY_BOARD_TILES[giveProp.tileIndex]?.price || 100_000 : 0;
      const desiredOfferValue = Math.ceil(targetTile.price * 1.15);
      const extraCashNeeded = Math.max(0, desiredOfferValue - givePrice);

      if (bot.cash - extraCashNeeded >= 180_000 && (giveProp || extraCashNeeded >= targetTile.price)) {
        this.handleProposeTrade(bot, {
          toPlayerId: targetOwnerId,
          offerCash: extraCashNeeded,
          offerProperties: giveProp ? [giveProp.tileIndex] : [],
          offerJailCards: 0,
          requestCash: 0,
          requestProperties: [missingIdx],
          requestJailCards: 0,
        });
        return;
      }
    }
  }

  private stepBotAuctionBid(): boolean {
    if (!this.auction || this.phase !== 'auction') return false;
    const tile = MONOPOLY_BOARD_TILES[this.auction.tileIndex];
    if (!tile || !tile.price) return false;

    const minBid =
      this.auction.highestBid === 0
        ? MONOPOLY_PLAYER_LIMITS.minAuctionBid
        : this.auction.highestBid + MONOPOLY_PLAYER_LIMITS.auctionStep;

    for (const bidderId of this.auction.activeBidderIds) {
      if (this.auction.passedPlayerIds.includes(bidderId)) continue;
      if (this.auction.highestBidderId === bidderId) continue;
      const bot = this.players.get(bidderId);
      if (!bot || !bot.isBot || bot.isBankrupt) continue;

      const completesSet =
        tile.group &&
        MONOPOLY_GROUP_META[tile.group].tileIndices.filter((idx) => this.properties[idx]?.ownerId === bot.playerId).length >=
          MONOPOLY_GROUP_META[tile.group].tileIndices.length - 1;
      const maxWilling = Math.min(
        bot.cash - 80_000,
        Math.floor(tile.price * (completesSet ? 1.25 : 0.85))
      );

      if (minBid <= maxWilling && bot.cash >= minBid) {
        this.handleAuctionBid(bot.playerId, minBid);
      } else {
        this.handleAuctionPass(bot.playerId);
      }
      return true;
    }

    return false;
  }

  private evaluateBotTrade(trade: MonopolyTradeOffer, bot: MonopolyPlayerState): boolean {
    let incomingValue = trade.offerCash + trade.offerJailCards * 40_000;
    let outgoingValue = trade.requestCash + trade.requestJailCards * 40_000;

    trade.offerProperties.forEach((idx) => {
      const t = MONOPOLY_BOARD_TILES[idx];
      const p = this.properties[idx];
      const base = t?.price || 100_000;
      incomingValue += p?.isMortgaged ? Math.floor(base * 0.5) : base;
      // Bonus if it helps bot complete a monopoly!
      if (t?.group) {
        const ownedCount = MONOPOLY_GROUP_META[t.group].tileIndices.filter(
          (gIdx) => this.properties[gIdx]?.ownerId === bot.playerId
        ).length;
        if (ownedCount >= MONOPOLY_GROUP_META[t.group].tileIndices.length - 1) {
          incomingValue += 120_000;
        }
      }
    });

    trade.requestProperties.forEach((idx) => {
      const t = MONOPOLY_BOARD_TILES[idx];
      const p = this.properties[idx];
      const base = t?.price || 100_000;
      outgoingValue += p?.isMortgaged ? Math.floor(base * 0.5) : base;
      if (t?.group && this.playerOwnsGroup(bot.playerId, t.group)) {
        outgoingValue += 250_000; // Never give away a completed monopoly cheaply
      }
    });

    return incomingValue >= outgoingValue * 1.08;
  }

  private handleCurrentTurnTimeout(player: MonopolyPlayerState): void {
    if (this.phase === 'roll') {
      this.handleRollDice(player);
      return;
    }
    if (this.phase === 'buy_decision') {
      this.startAuctionForPendingTile();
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
      this.autoLiquidateForAmount(player, this.debt.amount);
      if (player.cash >= this.debt.amount) {
        this.handlePayDebt(player);
      } else {
        this.declareBankruptcy(player, this.debt.creditorId);
      }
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
      turnTimeRemaining: Math.max(0, Math.ceil(this.turnTimeRemaining)),
      turnStartedAt: this.turnStartedAt,
      moveAnimUntil: this.moveAnimUntil,
      availableHouses: this.availableHouses,
      availableHotels: this.availableHotels,
      freeParkingPot: this.freeParkingPot,
      players: playersRecord,
      playerOrder: [...this.playerOrder],
      properties: propsRecord,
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
