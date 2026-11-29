import { 
  GameId, 
  GameMode, 
  RoomSettings, 
  Player, 
  GameResultData,
  PlayerGameResult,
  LudoColor,
  LudoToken,
  LudoPlayerState,
  LudoGameState,
  LudoInput
} from '@gamehouse/shared';
import { GameModule } from '../../core/GameModule';

export class LudoGame implements GameModule {
  public readonly id: GameId = 'ludo';
  public readonly name: string = 'Ludo Party';
  public readonly minPlayers: number = 2;
  public readonly maxPlayers: number = 6;
  public readonly availableModes: GameMode[] = ['classic', 'quick'];

  private roomId: string = '';
  private io?: any;
  private settings!: RoomSettings;
  private players: Map<string, LudoPlayerState> = new Map();
  private playerOrder: string[] = []; // Turn sequence
  private currentTurnIndex: number = 0;
  private diceValue: number | null = null;
  private isRolling: boolean = false;
  private hasRolled: boolean = false;
  private consecutiveSixes: number = 0;
  private validMoves: number[] = [];
  private turnTimeRemaining: number = 20; // 20s per turn
  private turnStartedAt: number = Date.now();
  private rolledAt: number | null = null;
  private passAt: number | null = null;
  private autoTurnTimeout: any = null;
  private winnerId: string | null = null;
  private rankings: PlayerGameResult[] = [];
  private finished: boolean = false;
  private lastMoveNotice: string = '';
  private stateVersion: number = 0;

  // Bot Automation Control
  private botTimer: number = 0;
  private botState: 'idle' | 'waiting-roll' | 'waiting-move' | 'waiting-pass' = 'idle';

  // Board layout resolved per room ('square' = 4 Board 52 tiles, 'hex' = 6 Board 78 tiles)
  private boardLayout: 'square' | 'hex' = 'square';

  // 4-Player Classic Square Ludo Board Constants (4 arms x 13 tiles = 52 track tiles)
  private static readonly SQ_TRACK_LENGTH = 52;
  private static readonly SQ_TRACK_MAX_STEP = 51;
  private static readonly SQ_HOME_STRETCH_START = 52;
  private static readonly SQ_FINISH_STEP = 57;
  private static readonly SQ_START_TILES: Record<LudoColor, number> = {
    red: 0,
    blue: 13,
    purple: 13,
    green: 26,
    yellow: 39,
    orange: 39,
  };
  private static readonly SQ_SAFE_TILES = new Set<number>([
    0, 8, 13, 21, 26, 34, 39, 47, // 4 Start tiles + 4 Star tiles
  ]);

  // 6-Player Hexagonal Ludo Board Constants (6 arms x 13 tiles = 78 track tiles)
  private static readonly HEX_TRACK_LENGTH = 78;
  private static readonly HEX_TRACK_MAX_STEP = 77;
  private static readonly HEX_HOME_STRETCH_START = 78;
  private static readonly HEX_FINISH_STEP = 83;
  private static readonly HEX_START_TILES: Record<LudoColor, number> = {
    red: 0,
    blue: 13,
    purple: 26,
    green: 39,
    yellow: 52,
    orange: 65,
  };
  private static readonly HEX_SAFE_TILES = new Set<number>([
    0, 8, 13, 21, 26, 34, 39, 47, 52, 60, 65, 73, // 6 Start tiles + 6 Star tiles
  ]);

  private trackLength: number = LudoGame.SQ_TRACK_LENGTH;
  private trackMaxStep: number = LudoGame.SQ_TRACK_MAX_STEP;
  private homeStretchStart: number = LudoGame.SQ_HOME_STRETCH_START;
  private finishStep: number = LudoGame.SQ_FINISH_STEP;
  private startTiles: Record<LudoColor, number> = LudoGame.SQ_START_TILES;
  private safeTiles: Set<number> = LudoGame.SQ_SAFE_TILES;

  public applyBoardLayout(layout: 'square' | 'hex'): void {
    this.boardLayout = layout;
    if (layout === 'square') {
      this.trackLength = LudoGame.SQ_TRACK_LENGTH;
      this.trackMaxStep = LudoGame.SQ_TRACK_MAX_STEP;
      this.homeStretchStart = LudoGame.SQ_HOME_STRETCH_START;
      this.finishStep = LudoGame.SQ_FINISH_STEP;
      this.startTiles = LudoGame.SQ_START_TILES;
      this.safeTiles = LudoGame.SQ_SAFE_TILES;
    } else {
      this.trackLength = LudoGame.HEX_TRACK_LENGTH;
      this.trackMaxStep = LudoGame.HEX_TRACK_MAX_STEP;
      this.homeStretchStart = LudoGame.HEX_HOME_STRETCH_START;
      this.finishStep = LudoGame.HEX_FINISH_STEP;
      this.startTiles = LudoGame.HEX_START_TILES;
      this.safeTiles = LudoGame.HEX_SAFE_TILES;
    }
  }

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
    this.rankings = [];
    this.winnerId = null;
    this.finished = false;
    this.diceValue = null;
    this.hasRolled = false;
    this.validMoves = [];
    this.consecutiveSixes = 0;
    this.stateVersion = 1;
    this.turnStartedAt = Date.now();
    this.passAt = null;
    this.lastMoveNotice = 'Game started! Roll the dice to begin.';

    // 4 Board rooms always use square board; 6 Board rooms always use hex board
    const layout: 'square' | 'hex' =
      players.length <= 4 && (settings?.maxPlayers ?? 4) <= 4 ? 'square' : 'hex';
    this.applyBoardLayout(layout);

    // Assign colors clockwise matching the selected board geometry
    const colors: LudoColor[] =
      layout === 'square'
        ? players.length === 2
          ? ['red', 'green']
          : players.length === 3
          ? ['red', 'blue', 'green']
          : ['red', 'blue', 'green', 'yellow']
        : players.length === 2
        ? ['red', 'green']
        : players.length === 3
        ? ['red', 'purple', 'yellow']
        : players.length === 4
        ? ['red', 'blue', 'green', 'yellow']
        : players.length === 5
        ? ['red', 'blue', 'purple', 'green', 'yellow']
        : ['red', 'blue', 'purple', 'green', 'yellow', 'orange'];

    players.forEach((p, idx) => {
      const color = colors[idx % colors.length];
      const initialTokens: LudoToken[] = [0, 1, 2, 3].map((id) => ({
        id,
        color,
        state: 'base',
        stepCount: 0,
        trackPosition: -1,
      }));

      this.players.set(p.id, {
        playerId: p.id,
        nickname: p.nickname,
        avatar: p.avatar,
        color,
        tokens: initialTokens,
        finishedCount: 0,
        hasRolled: false,
        canRoll: idx === 0,
        consecutiveSixes: 0,
        isConnected: p.isConnected,
        isBot: Boolean(p.isBot),
      });

      this.playerOrder.push(p.id);
    });

    this.currentTurnIndex = 0;
    const firstPlayer = this.players.get(this.playerOrder[0]);
    if (firstPlayer && firstPlayer.isBot) {
      this.botState = 'waiting-roll';
      this.botTimer = 1.0;
    } else {
      this.botState = 'idle';
      this.botTimer = 0;
    }
    this.resetTurnTimer();
  }

  public start(): void {
    const firstPlayer = this.players.get(this.playerOrder[this.currentTurnIndex]);
    if (firstPlayer && firstPlayer.isBot) {
      this.botState = 'waiting-roll';
      this.botTimer = 1.0;
    }
    this.broadcastState();
  }

  public update(deltaTime: number): void {
    if (this.finished) return;

    const currentPlayerId = this.playerOrder[this.currentTurnIndex];
    const currentPlayer = this.players.get(currentPlayerId);
    if (!currentPlayer) return;

    if (currentPlayer.isBot) {
      this.updateBot(deltaTime, currentPlayer);
      return;
    }

    this.turnTimeRemaining -= deltaTime;
    if (this.turnTimeRemaining <= 0) {
      this.handleTurnTimeout();
    }
  }

  public handleInput(playerId: string, input: LudoInput): void {
    if (this.finished) return;

    const currentPlayerId = this.playerOrder[this.currentTurnIndex];
    if (playerId !== currentPlayerId) return;

    const player = this.players.get(playerId);
    if (!player) return;

    if (input.action === 'roll-dice') {
      this.handleRollDice(player);
    } else if (input.action === 'move-token') {
      this.handleMoveToken(player, input.tokenIndex);
    } else if (input.action === 'pass-turn') {
      if (this.hasRolled && this.validMoves.length === 0) {
        this.passToNextPlayer();
      }
    }
  }

  public handleSkill(_playerId: string, _skill: any): void {
    // Standard Ludo has no fantasy cooldown skills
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
      this.broadcastState();
    }
  }

  public removePlayer(playerId: string): void {
    if (!this.players.has(playerId)) return;
    const player = this.players.get(playerId);
    if (!player) return;

    // Reset tokens to base
    player.tokens.forEach((t) => {
      t.state = 'base';
      t.stepCount = 0;
      t.trackPosition = -1;
    });

    const isCurrentTurn = this.playerOrder[this.currentTurnIndex] === playerId;
    this.players.delete(playerId);
    this.playerOrder = this.playerOrder.filter((id) => id !== playerId);
    this.stateVersion++;

    if (this.playerOrder.length <= 1) {
      this.endGame();
      return;
    }

    if (isCurrentTurn) {
      if (this.currentTurnIndex >= this.playerOrder.length) {
        this.currentTurnIndex = 0;
      }
      this.hasRolled = false;
      this.diceValue = null;
      this.validMoves = [];
      this.resetTurnTimer();
      const nextPlayer = this.players.get(this.playerOrder[this.currentTurnIndex]);
      if (nextPlayer) {
        nextPlayer.canRoll = true;
        this.lastMoveNotice = `${player.nickname} dikeluarkan (AFK). Giliran ${nextPlayer.nickname}!`;
      }
    } else {
      const curId = this.playerOrder[this.currentTurnIndex];
      const newIdx = this.playerOrder.indexOf(curId);
      if (newIdx !== -1) {
        this.currentTurnIndex = newIdx;
      }
    }

    this.broadcastState();
  }

  public isFinished(): boolean {
    return this.finished;
  }

  public getPlayerColor(playerId: string): LudoColor | undefined {
    return this.players.get(playerId)?.color;
  }

  public getState(): LudoGameState {
    const currentPlayerId = this.playerOrder[this.currentTurnIndex] || '';
    const currentPlayer = this.players.get(currentPlayerId);

    const playersRecord: Record<string, LudoPlayerState> = {};
    this.players.forEach((p, id) => {
      playersRecord[id] = p;
    });

    const elapsedSeconds = (Date.now() - (this.turnStartedAt || Date.now())) / 1000;
    const remaining = Math.max(0, Math.ceil(20 - elapsedSeconds));

    return {
      gameId: 'ludo',
      gameMode: this.settings.gameMode,
      stateVersion: this.stateVersion,
      boardLayout: this.boardLayout,
      status: this.finished ? 'finished' : 'in-game',
      currentTurnPlayerId: currentPlayerId,
      currentTurnColor: currentPlayer?.color || 'red',
      diceValue: this.diceValue,
      isRolling: this.isRolling,
      hasRolled: this.hasRolled,
      turnTimeRemaining: remaining,
      turnStartedAt: this.turnStartedAt,
      rolledAt: this.rolledAt,
      passAt: this.passAt,
      consecutiveSixes: this.consecutiveSixes,
      players: playersRecord,
      playerOrder: this.playerOrder,
      validMoves: this.validMoves,
      lastMoveNotice: this.lastMoveNotice,
      winnerId: this.winnerId,
      rankings: this.rankings,
    };
  }

  public getResults(): GameResultData {
    return {
      gameId: 'ludo',
      gameMode: this.settings.gameMode,
      winner: this.rankings[0] || null,
      rankings: this.rankings,
      endedAt: Date.now(),
    };
  }

  public cleanup(): void {
    if (this.autoTurnTimeout) {
      clearTimeout(this.autoTurnTimeout);
      this.autoTurnTimeout = null;
    }
    this.botState = 'idle';
    this.botTimer = 0;
  }

  // =========================================================================
  // LUDO RULES & TURN STATE MACHINE
  // =========================================================================

  private handleRollDice(player: LudoPlayerState): void {
    if (this.hasRolled || !player.canRoll) return;

    // Server-Authoritative Dice Roll (1 to 6)
    this.diceValue = Math.floor(Math.random() * 6) + 1;
    this.hasRolled = true;
    this.rolledAt = Date.now();
    player.hasRolled = true;
    player.canRoll = false;
    this.stateVersion++;

    // Check consecutive 6s
    if (this.diceValue === 6) {
      this.consecutiveSixes++;
      if (this.consecutiveSixes === 3) {
        this.lastMoveNotice = `${player.nickname} dapat angka 6 tiga kali berturut-turut! Giliran dibatalkan.`;
        this.consecutiveSixes = 0;
        this.validMoves = [];
        this.passAt = Date.now() + 900;
        this.broadcastState();
        this.schedulePassTurn(900);
        return;
      }
    } else {
      this.consecutiveSixes = 0;
    }

    // Determine valid moves for player's tokens
    this.validMoves = this.calculateValidMoves(player, this.diceValue);

    if (this.validMoves.length === 0) {
      const hasBaseTokens = player.tokens.some((t) => t.state === 'base');
      const allBaseOrDone = player.tokens.every((t) => t.state === 'base' || t.state === 'finished');
      if (allBaseOrDone && hasBaseTokens) {
        this.lastMoveNotice = `${player.nickname} dapat ${this.diceValue}. Butuh angka 6 untuk keluar markas!`;
      } else {
        this.lastMoveNotice = `${player.nickname} dapat ${this.diceValue}. Tidak ada langkah valid!`;
      }
      this.passAt = Date.now() + 900;
      this.broadcastState();
      this.schedulePassTurn(900);
    } else {
      this.lastMoveNotice = `${player.nickname} dapat angka ${this.diceValue}! Pilih bidak yang ingin dijalankan.`;
      this.broadcastState();
    }
  }

  private calculateValidMoves(player: LudoPlayerState, dice: number): number[] {
    const valid: number[] = [];

    player.tokens.forEach((token) => {
      if (token.state === 'base') {
        // Only a 6 brings a token out of the yard
        if (dice === 6) {
          valid.push(token.id);
        }
      } else if (token.state === 'track' || token.state === 'home-stretch') {
        const targetStep = token.stepCount + dice;
        // Total steps to finish is this.finishStep (57 for square, 83 for hex). Must not overshoot.
        if (targetStep <= this.finishStep) {
          valid.push(token.id);
        }
      }
    });

    return valid;
  }

  private handleMoveToken(player: LudoPlayerState, tokenIndex: number): void {
    if (!this.hasRolled || this.diceValue === null) return;
    if (!this.validMoves.includes(tokenIndex)) return;

    if (this.autoTurnTimeout) {
      clearTimeout(this.autoTurnTimeout);
      this.autoTurnTimeout = null;
    }

    this.stateVersion++;

    const token = player.tokens[tokenIndex];
    const dice = this.diceValue;
    let grantBonusRoll = false;
    let didCapture = false;
    let didFinishToken = false;

    if (token.state === 'base' && dice === 6) {
      // Move from yard to start square
      token.state = 'track';
      token.stepCount = 1;
      token.trackPosition = this.startTiles[player.color];
      this.lastMoveNotice = `🎲 ${player.nickname} mengeluarkan bidak dari markas!`;
    } else {
      const newStep = token.stepCount + dice;
      if (newStep <= this.trackMaxStep) {
        // Advancing along standard track
        token.state = 'track';
        token.stepCount = newStep;
        token.trackPosition = (this.startTiles[player.color] + (newStep - 1)) % this.trackLength;
        this.lastMoveNotice = `${player.nickname} melangkah ${dice} kotak.`;
      } else if (newStep >= this.homeStretchStart && newStep < this.finishStep) {
        // Entering or advancing inside private home stretch
        token.state = 'home-stretch';
        token.stepCount = newStep;
        token.trackPosition = -1; // off common track
        this.lastMoveNotice = `${player.nickname} memasuki jalur home!`;
      } else if (newStep === this.finishStep) {
        // Reached HOME!
        token.state = 'finished';
        token.stepCount = this.finishStep;
        token.trackPosition = -1;
        player.finishedCount++;
        didFinishToken = true;
        grantBonusRoll = true;
        this.lastMoveNotice = `🎉 ${player.nickname} berhasil memasukkan bidak ke HOME! Lempar lagi!`;
      }
    }

    // Capture detection on shared track (if not on safe square)
    // Strictly requires opponent token of a DIFFERENT color - own tokens NEVER capture each other!
    if (token.state === 'track' && !this.safeTiles.has(token.trackPosition)) {
      this.players.forEach((otherPlayer) => {
        if (otherPlayer.playerId !== player.playerId && otherPlayer.color !== player.color) {
          otherPlayer.tokens.forEach((otherToken) => {
            if (otherToken.state === 'track' && otherToken.trackPosition === token.trackPosition) {
              // Knock opponent token back to yard!
              otherToken.state = 'base';
              otherToken.stepCount = 0;
              otherToken.trackPosition = -1;
              didCapture = true;
              grantBonusRoll = true;
              this.lastMoveNotice = `💥 ${player.nickname} memulangkan bidak ${otherPlayer.nickname} ke markas! Lempar lagi!`;
            }
          });
        }
      });
    }

    // Rolling a 6 also grants an extra turn
    if (dice === 6) {
      grantBonusRoll = true;
      if (!didCapture && !didFinishToken) {
        if (token.stepCount === 1) {
          this.lastMoveNotice = `🎲 ${player.nickname} mengeluarkan bidak ke arena & dapat lempar dadu lagi!`;
        } else {
          this.lastMoveNotice = `🎲 ${player.nickname} dapat dadu 6! Dapat giliran lempar ekstra.`;
        }
      }
    }

    // Check Victory Condition
    const targetWins = this.settings.gameMode === 'quick' ? 2 : 4;
    if (player.finishedCount >= targetWins && !player.rank) {
      player.rank = this.rankings.length + 1;
      this.rankings.push({
        playerId: player.playerId,
        nickname: player.nickname,
        avatar: player.avatar,
        rank: player.rank,
        finalHeight: 100,
        fallCount: 0,
        skillsUsedCount: 0,
        score: Math.max(100, (7 - player.rank) * 200),
      });

      if (!this.winnerId) {
        this.winnerId = player.playerId;
      }

      const rankSuffix = player.rank === 1 ? 'st' : player.rank === 2 ? 'nd' : player.rank === 3 ? 'rd' : 'th';
      this.lastMoveNotice = `🏆 ${player.nickname} finished in ${player.rank}${rankSuffix} place!`;

      // If all but 1 player finished, or 1st place finishes in quick mode
      if (this.rankings.length >= this.players.size - 1 || this.settings.gameMode === 'quick') {
        this.endGame();
        return;
      }
    }

    // Determine next turn
    this.validMoves = [];
    this.hasRolled = false;
    this.diceValue = null;

    if (grantBonusRoll && !player.rank) {
      // Player rolls again
      player.canRoll = true;
      player.hasRolled = false;
      this.resetTurnTimer();
      if (player.isBot) {
        this.botState = 'waiting-roll';
        this.botTimer = 1.2;
      }
      this.broadcastState();
    } else {
      // Pass turn to next player
      this.passToNextPlayer();
    }
  }

  public passToNextPlayer(): void {
    if (this.finished) return;

    if (this.autoTurnTimeout) {
      clearTimeout(this.autoTurnTimeout);
      this.autoTurnTimeout = null;
    }

    this.stateVersion++;

    this.passAt = null;
    this.turnStartedAt = Date.now();

    let attempts = 0;
    do {
      this.currentTurnIndex = (this.currentTurnIndex + 1) % this.playerOrder.length;
      attempts++;
      const nextPlayerId = this.playerOrder[this.currentTurnIndex];
      const nextPlayer = this.players.get(nextPlayerId);
      // Skip players that already completed all tokens
      if (nextPlayer && !nextPlayer.rank) {
        break;
      }
    } while (attempts < this.playerOrder.length);

    // Reset state for new player's turn
    this.hasRolled = false;
    this.diceValue = null;
    this.validMoves = [];
    this.consecutiveSixes = 0;

    const nextId = this.playerOrder[this.currentTurnIndex];
    const nextPlayer = this.players.get(nextId);
    this.lastMoveNotice = nextPlayer ? `Giliran ${nextPlayer.nickname} melempar dadu.` : 'Giliran melempar dadu.';

    this.players.forEach((p, pId) => {
      p.canRoll = pId === nextId;
      p.hasRolled = false;
    });

    if (nextPlayer && nextPlayer.isBot) {
      this.botState = 'waiting-roll';
      this.botTimer = 1.0;
    } else {
      this.botState = 'idle';
      this.botTimer = 0;
    }

    this.resetTurnTimer();
    this.broadcastState();
  }

  public checkTimeouts(now: number = Date.now()): boolean {
    if (this.finished) return false;

    if (this.passAt) {
      if (now >= this.passAt) {
        this.passAt = null;
        this.passToNextPlayer();
        return true;
      }
      // Wait until passAt expires so players can see the dice result before turn switches
      return false;
    }

    const currentPlayerId = this.playerOrder[this.currentTurnIndex];
    const player = this.players.get(currentPlayerId);
    if (player && player.isBot) {
      if (!this.hasRolled && player.canRoll) {
        if (now - (this.turnStartedAt || 0) >= 550) {
          this.handleRollDice(player);
          return true;
        }
        return false;
      }
      if (this.hasRolled && this.validMoves.length > 0) {
        if (now - (this.rolledAt || 0) >= 650) {
          const bestMove = this.chooseBestBotMove(player, this.validMoves, this.diceValue || 1);
          this.handleMoveToken(player, bestMove);
          return true;
        }
        return false;
      }
      if (this.hasRolled && this.validMoves.length === 0) {
        if (now - (this.rolledAt || 0) >= 850) {
          this.passToNextPlayer();
          return true;
        }
        return false;
      }
    }

    if (now - (this.turnStartedAt || now) >= 20000) {
      this.handleTurnTimeout();
      return true;
    }

    return false;
  }

  private schedulePassTurn(delayMs: number): void {
    if (this.autoTurnTimeout) {
      clearTimeout(this.autoTurnTimeout);
      this.autoTurnTimeout = null;
    }
    this.turnTimeRemaining = (delayMs / 1000) + 2;
    this.autoTurnTimeout = setTimeout(() => {
      this.autoTurnTimeout = null;
      this.passToNextPlayer();
    }, delayMs);
  }

  private handleTurnTimeout(): void {
    if (this.finished) return;
    const currentPlayerId = this.playerOrder[this.currentTurnIndex];
    const player = this.players.get(currentPlayerId);
    if (!player) return;

    if (!this.hasRolled) {
      // Auto-roll for AFK player
      this.handleRollDice(player);
      this.turnTimeRemaining = 5;
    } else if (this.validMoves.length > 0) {
      // Auto-move first available token
      this.handleMoveToken(player, this.validMoves[0]);
    } else {
      this.passToNextPlayer();
    }
  }

  // =========================================================================
  // BOT AUTOMATION & INTELLIGENCE
  // =========================================================================

  private updateBot(deltaTime: number, botPlayer: LudoPlayerState): void {
    if (this.finished) return;

    if (this.botState === 'idle') {
      this.botState = 'waiting-roll';
      this.botTimer = 1.0;
      return;
    }

    this.botTimer -= deltaTime;
    if (this.botTimer > 0) return;

    if (this.botState === 'waiting-roll') {
      if (!this.hasRolled && botPlayer.canRoll) {
        this.handleRollDice(botPlayer);

        if (this.validMoves.length === 0) {
          this.botState = 'waiting-pass';
          this.botTimer = 1.6;
        } else {
          this.botState = 'waiting-move';
          this.botTimer = 1.2;
        }
      } else {
        this.botState = 'waiting-pass';
        this.botTimer = 1.0;
      }
    } else if (this.botState === 'waiting-move') {
      if (this.validMoves.length > 0 && this.diceValue !== null) {
        const chosenToken = this.chooseBestBotMove(botPlayer, this.validMoves, this.diceValue);
        this.handleMoveToken(botPlayer, chosenToken);
      } else {
        this.botState = 'waiting-pass';
        this.botTimer = 1.0;
      }
    } else if (this.botState === 'waiting-pass') {
      this.botState = 'idle';
      this.passToNextPlayer();
    }
  }

  private chooseBestBotMove(bot: LudoPlayerState, validMoves: number[], dice: number): number {
    if (validMoves.length === 1) {
      return validMoves[0];
    }

    // Priority 1: Move that reaches HOME
    for (const tokenIdx of validMoves) {
      const token = bot.tokens[tokenIdx];
      if (token.stepCount + dice === this.finishStep) {
        return tokenIdx;
      }
    }

    // Priority 2: Move that captures an opponent's token
    for (const tokenIdx of validMoves) {
      const token = bot.tokens[tokenIdx];
      let targetTrackPos: number = -1;

      if (token.state === 'base' && dice === 6) {
        targetTrackPos = this.startTiles[bot.color];
      } else if (token.state === 'track') {
        const newStep = token.stepCount + dice;
        if (newStep <= this.trackMaxStep) {
          targetTrackPos = (this.startTiles[bot.color] + (newStep - 1)) % this.trackLength;
        }
      }

      if (targetTrackPos !== -1 && !this.safeTiles.has(targetTrackPos)) {
        for (const [otherId, otherPlayer] of Array.from(this.players.entries())) {
          if (otherId !== bot.playerId && otherPlayer.color !== bot.color) {
            const hasOpponent = otherPlayer.tokens.some(
              (ot) => ot.state === 'track' && ot.trackPosition === targetTrackPos
            );
            if (hasOpponent) {
              return tokenIdx; // CAPTURE!
            }
          }
        }
      }
    }

    // Priority 3: If rolled a 6 and has tokens in base, bring a token out of base!
    if (dice === 6) {
      const baseToken = validMoves.find((idx) => bot.tokens[idx].state === 'base');
      if (baseToken !== undefined) {
        return baseToken;
      }
    }

    // Priority 4: Move onto a SAFE square (star or start tile)
    for (const tokenIdx of validMoves) {
      const token = bot.tokens[tokenIdx];
      if (token.state === 'track') {
        const newStep = token.stepCount + dice;
        if (newStep <= this.trackMaxStep) {
          const targetTrackPos = (this.startTiles[bot.color] + (newStep - 1)) % this.trackLength;
          if (this.safeTiles.has(targetTrackPos)) {
            return tokenIdx;
          }
        }
      }
    }

    // Priority 5: Advance token in home stretch
    const homeStretchToken = validMoves.find((idx) => bot.tokens[idx].state === 'home-stretch');
    if (homeStretchToken !== undefined) {
      return homeStretchToken;
    }

    // Priority 6: Move furthest advanced token
    let bestTokenIdx = validMoves[0];
    let maxSteps = -1;
    for (const tokenIdx of validMoves) {
      const token = bot.tokens[tokenIdx];
      if (token.stepCount > maxSteps) {
        maxSteps = token.stepCount;
        bestTokenIdx = tokenIdx;
      }
    }

    return bestTokenIdx;
  }

  private resetTurnTimer(): void {
    this.turnStartedAt = Date.now();
    this.rolledAt = null;
    this.passAt = null;
    this.turnTimeRemaining = 20; // 20 seconds
  }

  private endGame(): void {
    this.finished = true;
    if (this.autoTurnTimeout) {
      clearTimeout(this.autoTurnTimeout);
      this.autoTurnTimeout = null;
    }

    // Add remaining unfinished players to rankings
    const unfinished = Array.from(this.players.values())
      .filter((p) => !p.rank)
      .sort((a, b) => b.finishedCount - a.finishedCount);

    unfinished.forEach((p) => {
      const rank = this.rankings.length + 1;
      p.rank = rank;
      this.rankings.push({
        playerId: p.playerId,
        nickname: p.nickname,
        avatar: p.avatar,
        rank,
        finalHeight: p.finishedCount * 25,
        fallCount: 0,
        skillsUsedCount: 0,
        score: p.finishedCount * 50,
      });
    });

    this.broadcastState();
    this.io.to(this.roomId).emit('game:finished', this.getResults());
  }

  private broadcastState(): void {
    const state = this.getState();
    this.io.to(this.roomId).emit('game:state', state);
  }
}
