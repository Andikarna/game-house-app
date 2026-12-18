import { 
  Player, 
  RoomInfo, 
  RoomSettings, 
  RoomStatus, 
  SERVER_TICK_RATE,
  DEFAULT_GAME_DURATION,
  ChatMessage,
  VoteKickState,
  assignUniqueAvatarInRoom,
  findAvailableRoomAvatar,
  normalizeAvatarId
} from '@gamehouse/shared';
import { Server as SocketIOServer } from 'socket.io';
import { GameModule } from '../core/GameModule';
import { GameRegistry } from '../games/GameRegistry';
import { recordUnoMatchToMySQL } from '../lib/mysql';

export class Room {
  public readonly id: string;
  public readonly code: string;
  public settings: RoomSettings;
  public status: RoomStatus = 'lobby';
  public hostId: string;
  public players: Map<string, Player> = new Map();
  public createdAt: number;

  private io: SocketIOServer;
  private gameInstance: GameModule | null = null;
  private gameLoopTimer: NodeJS.Timeout | null = null;
  private lastTickTime: number = 0;
  private onRoomEmptyCallback?: (roomId: string) => void;
  // Grace period (ms) sebelum seat player yang disconnect benar-benar dihapus.
  // Memberi waktu bagi pemain untuk refresh page / reconnect dengan nama yang sama.
  public static readonly DISCONNECT_GRACE_IN_GAME_MS = 90_000;
  public static readonly DISCONNECT_GRACE_LOBBY_MS = 30_000;
  public static readonly AFK_THRESHOLD_MS = 60_000;
  /** Instance-level overrides (ms) so tests can shorten the grace period. */
  public disconnectGraceInGameMs = Room.DISCONNECT_GRACE_IN_GAME_MS;
  public disconnectGraceLobbyMs = Room.DISCONNECT_GRACE_LOBBY_MS;
  public afkThresholdMs = Room.AFK_THRESHOLD_MS;
  private disconnectGraceTimers: Map<string, NodeJS.Timeout> = new Map();
  private activeVoteKick: {
    targetPlayerId: string;
    targetNickname: string;
    initiatedByPlayerId: string;
    initiatedByNickname: string;
    votes: Map<string, 'yes' | 'no'>;
    requiredVotes: number;
    expiresAt: number;
    timeout?: NodeJS.Timeout;
  } | null = null;

  constructor(
    id: string,
    code: string,
    hostPlayer: Player,
    settings: RoomSettings,
    io: SocketIOServer,
    onEmpty?: (roomId: string) => void
  ) {
    this.id = id;
    this.code = code;
    this.hostId = hostPlayer.id;
    this.settings = {
      ...settings,
      durationSeconds: settings.durationSeconds || (DEFAULT_GAME_DURATION[settings.gameMode] || 180),
    };
    this.io = io;
    this.createdAt = Date.now();
    this.onRoomEmptyCallback = onEmpty;

    hostPlayer.isHost = true;
    hostPlayer.isReady = true; // Host is inherently ready
    hostPlayer.avatar = normalizeAvatarId(hostPlayer.avatar);
    this.players.set(hostPlayer.id, hostPlayer);
  }

  public getInfo(): RoomInfo {
    return {
      id: this.id,
      code: this.code,
      settings: { ...this.settings },
      status: this.status,
      hostId: this.hostId,
      players: Array.from(this.players.values()),
      createdAt: this.createdAt,
    };
  }

  public getGameState(): any {
    return this.gameInstance?.getState() || null;
  }

  public addPlayer(player: Player): { success: boolean; rejoined?: boolean; error?: string } {
    // 0. Rejoin by nickname (page refresh / tab close loses playerId, but nickname stays)
    if (!this.players.has(player.id)) {
      const seat = this.findDisconnectedSeatByNickname(player.nickname);
      if (seat) {
        player.id = seat.id;
      }
    }

    // Check if player is rejoining (same id, or reclaimed seat by nickname)
    const existing = this.players.get(player.id);
    if (existing) {
      const graceTimer = this.disconnectGraceTimers.get(existing.id);
      if (graceTimer) {
        clearTimeout(graceTimer);
        this.disconnectGraceTimers.delete(existing.id);
      }
      const { assignedAvatar } = assignUniqueAvatarInRoom(
        Array.from(this.players.values()),
        player.avatar || existing.avatar,
        existing.id
      );
      existing.socketId = player.socketId;
      existing.isConnected = true;
      existing.nickname = player.nickname;
      existing.avatar = assignedAvatar;
      existing.lastActiveAt = Date.now();
      existing.lastSeenAt = Date.now();
      if (existing.id === this.hostId) {
        existing.isHost = true;
        existing.isReady = true;
      }
      return { success: true, rejoined: true };
    }

    if (this.status !== 'lobby') {
      return { success: false, error: 'Game is already in progress or finished.' };
    }

    const isSixPlayerGame = this.settings.gameId === 'impostor-desa' || this.settings.gameId === 'hidden-team';
    const maxCapacity = isSixPlayerGame
      ? 6
      : this.settings.gameId === 'uno'
      ? Math.min(10, Math.max(4, this.settings.maxPlayers || 10))
      : this.settings.maxPlayers;
    if (this.players.size >= maxCapacity) {
      // Check if there is an automated bot that can be replaced by the incoming human player
      const botPlayer = Array.from(this.players.values()).find(p => p.isBot);
      if (botPlayer) {
        this.players.delete(botPlayer.id);
      } else {
        return { 
          success: false, 
          error: isSixPlayerGame 
            ? `Room sudah penuh (maksimal 6 pemain untuk ${this.settings.gameId === 'hidden-team' ? 'Hidden Team' : 'Impostor Desa'}).` 
            : 'Room is full.' 
        };
      }
    }

    // Deduplicate nickname if another player in room already has it
    let finalNickname = player.nickname;
    let suffix = 2;
    const existingNicknames = Array.from(this.players.values())
      .filter(p => p.id !== player.id)
      .map(p => p.nickname.toLowerCase());
    while (existingNicknames.includes(finalNickname.toLowerCase())) {
      finalNickname = `${player.nickname} (${suffix})`;
      suffix++;
    }
    player.nickname = finalNickname;

    // Guarantee every player in the room has a distinct character avatar
    const { assignedAvatar } = assignUniqueAvatarInRoom(
      Array.from(this.players.values()),
      player.avatar,
      player.id
    );
    player.avatar = assignedAvatar;

    const isHostPlayer = this.hostId === player.id || this.players.size === 0;
    if (isHostPlayer) {
      this.hostId = player.id;
      player.isHost = true;
      player.isReady = true;
    } else {
      player.isHost = false;
      player.isReady = false;
    }
    player.isConnected = true;
    player.lastActiveAt = Date.now();
    player.lastSeenAt = Date.now();
    this.players.set(player.id, player);

    return { success: true };
  }

  public removePlayer(playerId: string): { newHostId?: string; wasHost: boolean; roomEmpty: boolean } {
    const player = this.players.get(playerId);
    if (!player) {
      return { wasHost: false, roomEmpty: this.players.size === 0 };
    }

    const wasHost = player.isHost;
    const graceTimer = this.disconnectGraceTimers.get(playerId);
    if (graceTimer) {
      clearTimeout(graceTimer);
      this.disconnectGraceTimers.delete(playerId);
    }
    this.players.delete(playerId);

    // Adjust (or cancel) an active vote kick after the removal
    this.handleVoteKickPlayerGone(playerId, 'Pemain keluar dari room.');

    if (this.gameInstance) {
      // Definitive removal: drop the player from the game engine too, then
      // fall back to flagging them disconnected if the engine cannot remove.
      const engine = this.gameInstance as any;
      if (this.status === 'in-game' && typeof engine.removePlayer === 'function') {
        engine.removePlayer(playerId);
        if (this.settings.gameId === 'ludo') {
          this.io.to(this.id).emit('game:ludo_state', this.gameInstance.getState());
        } else if (this.settings.gameId === 'snake-ladder') {
          this.io.to(this.id).emit('game:snake_state', this.gameInstance.getState());
        } else if (this.settings.gameId === 'monopoli') {
          this.io.to(this.id).emit('game:monopoli_state', this.gameInstance.getState());
        } else if (this.settings.gameId === 'uno') {
          this.io.to(this.id).emit('game:uno_state', this.gameInstance.getState());
        }
      } else {
        this.gameInstance.handlePlayerDisconnect(playerId);
      }
    }

    let newHostId: string | undefined;
    const isHumanPlayer = (p: Player) => !p.isBot && !String(p.id).startsWith('bot_');
    const remainingHumans = Array.from(this.players.values()).filter(isHumanPlayer);

    // Delete / archive the room whenever zero human players remain (never keep bot-only rooms alive)
    if (this.players.size === 0 || remainingHumans.length === 0) {
      this.players.clear();
      this.cleanup();
      if (this.onRoomEmptyCallback) {
        this.onRoomEmptyCallback(this.id);
      }
      return { wasHost, roomEmpty: true };
    }

    // Host migration (only migrate to a real human player, never to an AI bot)
    if (wasHost || !remainingHumans.some((p) => p.id === this.hostId)) {
      const nextHost = remainingHumans.find((p) => p.isConnected) || remainingHumans[0];
      if (nextHost) {
        this.players.forEach((p) => {
          p.isHost = p.id === nextHost.id;
        });
        nextHost.isHost = true;
        nextHost.isReady = true;
        this.hostId = nextHost.id;
        newHostId = nextHost.id;
      }
    }

    return { newHostId, wasHost, roomEmpty: false };
  }

  /**
   * Socket dropped (page refresh / network lost): keep the seat alive for a
   * grace period so the player can rejoin (by playerId or the same nickname)
   * without losing game state.
   */
  public markPlayerDisconnected(playerId: string): void {
    const player = this.players.get(playerId);
    if (!player) return;
    if (!player.isConnected) return; // already marked

    player.isConnected = false;
    if (this.gameInstance) {
      this.gameInstance.handlePlayerDisconnect(playerId);
    }

    // Adjust the active vote kick (target left, or a voter is now gone)
    this.handleVoteKickPlayerGone(playerId, 'Target vote kick keluar dari room.');

    // Schedule the real removal if they do not come back
    const graceMs =
      this.status === 'in-game' || this.status === 'countdown'
        ? this.disconnectGraceInGameMs
        : this.disconnectGraceLobbyMs;
    const existingTimer = this.disconnectGraceTimers.get(playerId);
    if (existingTimer) clearTimeout(existingTimer);
    const timer = setTimeout(() => {
      this.finalizeDisconnect(playerId);
    }, graceMs);
    this.disconnectGraceTimers.set(playerId, timer);
  }

  private finalizeDisconnect(playerId: string): void {
    this.disconnectGraceTimers.delete(playerId);
    const player = this.players.get(playerId);
    if (!player || player.isConnected) return;

    const nickname = player.nickname;
    const removal = this.removePlayer(playerId);
    if (removal.roomEmpty) return;

    this.io.to(this.id).emit('room:player-left', {
      playerId,
      nickname,
      newHostId: removal.newHostId,
    });
    this.io.to(this.id).emit('room:updated', this.getInfo());
  }

  /** Update last-activity timestamp (AFK detection). */
  public touchPlayer(playerId: string): void {
    const player = this.players.get(playerId);
    if (!player) return;
    const now = Date.now();
    player.lastActiveAt = now;
    player.lastSeenAt = now;
  }

  /** Players that are connected, human, and not AFK. */
  public getActiveHumanPlayers(): Player[] {
    const now = Date.now();
    return Array.from(this.players.values()).filter(
      (p) =>
        p.isConnected &&
        !p.isBot &&
        now - (p.lastActiveAt || p.joinedAt || now) <= this.afkThresholdMs
    );
  }

  public isPlayerAfk(playerId: string): boolean {
    const p = this.players.get(playerId);
    if (!p || !p.isConnected || p.isBot) return false;
    const now = Date.now();
    return now - (p.lastActiveAt || p.joinedAt || now) > this.afkThresholdMs;
  }

  private findDisconnectedSeatByNickname(nickname: string): Player | undefined {
    const target = (nickname || '').trim().toLowerCase();
    if (!target) return undefined;
    for (const p of this.players.values()) {
      if (!p.isBot && !p.isConnected && p.nickname.trim().toLowerCase() === target) {
        return p;
      }
    }
    return undefined;
  }

  /** Called when a player leaves (removal) or drops (disconnect) while a vote kick is active. */
  private handleVoteKickPlayerGone(playerId: string, targetGoneReason: string): void {
    if (!this.activeVoteKick) return;

    if (this.activeVoteKick.targetPlayerId === playerId) {
      this.endVoteKick(false, targetGoneReason);
      return;
    }

    // A voter disappeared: drop their pending vote and re-evaluate the quorum
    this.activeVoteKick.votes.delete(playerId);
    this.recomputeVoteKick('Pemain yang dibutuhkan keluar / offline.');
  }

  /** Recalculate vote kick quorum from currently eligible voters and resolve early if decided. */
  private recomputeVoteKick(failReason: string): void {
    const vk = this.activeVoteKick;
    if (!vk) return;

    const eligible = this.getActiveHumanPlayers().filter(
      (p) => p.id !== vk.targetPlayerId
    );
    vk.requiredVotes = Math.max(1, Math.floor(eligible.length / 2) + 1);

    // Drop votes cast by players that are no longer eligible (disconnected / AFK)
    const eligibleIds = new Set(eligible.map((p) => p.id));
    for (const voterId of Array.from(vk.votes.keys())) {
      if (!eligibleIds.has(voterId)) vk.votes.delete(voterId);
    }

    let yesCount = 0;
    let noCount = 0;
    for (const v of vk.votes.values()) {
      if (v === 'yes') yesCount++;
      if (v === 'no') noCount++;
    }

    if (yesCount >= vk.requiredVotes) {
      this.endVoteKick(true, 'Vote kick disetujui oleh mayoritas pemain.');
      return;
    }

    const maxPossibleYes = eligible.length - noCount;
    if (maxPossibleYes < vk.requiredVotes || eligible.length < 1) {
      this.endVoteKick(false, failReason);
      return;
    }

    this.io.to(this.id).emit('game:vote-kick-updated', {
      targetPlayerId: vk.targetPlayerId,
      yesCount,
      noCount,
      requiredVotes: vk.requiredVotes,
    });
  }

  public setPlayerReady(playerId: string, isReady: boolean): boolean {
    const player = this.players.get(playerId);
    if (!player || player.isHost) return false; // Host is always ready
    player.isReady = isReady;
    return true;
  }

  public updateSettings(newSettings: Partial<RoomSettings>, requesterPlayerId: string): boolean {
    if (requesterPlayerId !== this.hostId) return false;
    if (this.status !== 'lobby') return false;

    const merged: RoomSettings = {
      ...this.settings,
      ...newSettings,
    };

    if (merged.gameId === 'ludo') {
      const normalizedMax = Number(merged.maxPlayers) > 4 ? 6 : 4;
      const humanCount = Array.from(this.players.values()).filter((p) => !p.isBot).length;
      if (humanCount > normalizedMax) {
        return false;
      }
      merged.maxPlayers = normalizedMax;
      if (this.players.size > normalizedMax) {
        const botIds = Array.from(this.players.values())
          .filter((p) => p.isBot)
          .map((p) => p.id);
        while (this.players.size > normalizedMax && botIds.length > 0) {
          const id = botIds.pop()!;
          this.players.delete(id);
        }
      }
    } else if (merged.gameId === 'uno' && merged.gameMode === 'uno-tag-team') {
      let normalizedMax = Math.min(10, Math.max(4, Number(merged.maxPlayers) || 4));
      if (normalizedMax % 2 !== 0) {
        normalizedMax = normalizedMax < 10 ? normalizedMax + 1 : 10;
      }
      const humanCount = Array.from(this.players.values()).filter((p) => !p.isBot).length;
      if (humanCount > normalizedMax) {
        return false;
      }
      merged.maxPlayers = normalizedMax;
      if (this.players.size > normalizedMax) {
        const botIds = Array.from(this.players.values())
          .filter((p) => p.isBot)
          .map((p) => p.id);
        while (this.players.size > normalizedMax && botIds.length > 0) {
          const id = botIds.pop()!;
          this.players.delete(id);
        }
      }
    }

    this.settings = merged;
    return true;
  }

  public kickPlayer(targetPlayerId: string, requesterPlayerId: string): boolean {
    if (requesterPlayerId !== this.hostId) return false;
    if (targetPlayerId === this.hostId) return false; // cannot kick self

    const target = this.players.get(targetPlayerId);
    if (!target) return false;

    this.removePlayer(targetPlayerId);
    return true;
  }

  public addBot(): { success: boolean; bot?: Player; error?: string } {
    if (this.status !== 'lobby') {
      return { success: false, error: 'Cannot add bot while game is in progress.' };
    }

    const isSixPlayerGame = this.settings.gameId === 'impostor-desa' || this.settings.gameId === 'hidden-team';
    const maxAllowed = isSixPlayerGame
      ? 6
      : this.settings.gameId === 'uno'
      ? Math.min(10, Math.max(4, this.settings.maxPlayers || 10))
      : this.settings.maxPlayers;
    if (this.players.size >= maxAllowed) {
      return { success: false, error: `Room sudah penuh (maksimal ${maxAllowed} pemain).` };
    }

    const BOT_PRESETS: Array<{ nickname: string; avatar: any }> = [
      { nickname: 'Bot Luna', avatar: 'luna' },
      { nickname: 'Bot Bima', avatar: 'bima' },
      { nickname: 'Bot Nala', avatar: 'nala' },
      { nickname: 'Bot Rama', avatar: 'rama' },
      { nickname: 'Bot Rara', avatar: 'rara' },
      { nickname: 'Bot Siti', avatar: 'siti' },
      { nickname: 'Bot Koko', avatar: 'koko' },
      { nickname: 'Bot Bayu', avatar: 'bayu' },
      { nickname: 'Bot Jaya', avatar: 'jaya' },
      { nickname: 'Bot Jago', avatar: 'jago' },
      { nickname: 'Bot Ujang', avatar: 'ujang' },
      { nickname: 'Bot Budi', avatar: 'budi' },
    ];

    const currentNicknames = new Set(Array.from(this.players.values()).map(p => p.nickname));
    const usedAvatars = new Set(Array.from(this.players.values()).map(p => normalizeAvatarId(p.avatar)));
    const availablePreset =
      BOT_PRESETS.find(p => !currentNicknames.has(p.nickname) && !usedAvatars.has(normalizeAvatarId(p.avatar))) ||
      BOT_PRESETS.find(p => !currentNicknames.has(p.nickname));
    const botNum = this.players.size + 1;
    const nickname = availablePreset?.nickname || `Bot Warga ${botNum}`;
    const avatar = findAvailableRoomAvatar(usedAvatars, availablePreset?.avatar);

    const botId = `bot_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const botPlayer: Player = {
      id: botId,
      socketId: `socket_${botId}`,
      nickname,
      avatar,
      isHost: false,
      isReady: true,
      isConnected: true,
      joinedAt: Date.now(),
      isBot: true,
    };

    this.players.set(botId, botPlayer);
    return { success: true, bot: botPlayer };
  }

  public updatePlayerAvatar(playerId: string, avatar: string): { success: boolean; error?: string } {
    const player = this.players.get(playerId);
    if (!player) return { success: false, error: 'Pemain tidak ditemukan.' };
    const requested = normalizeAvatarId(avatar);
    const takenByHuman = Array.from(this.players.values()).find(
      (p) => p.id !== playerId && !p.isBot && normalizeAvatarId(p.avatar) === requested
    );
    if (takenByHuman) {
      return {
        success: false,
        error: `Karakter ini sudah digunakan oleh ${takenByHuman.nickname}. Pilih karakter lain!`,
      };
    }
    const { assignedAvatar } = assignUniqueAvatarInRoom(Array.from(this.players.values()), requested, playerId);
    player.avatar = assignedAvatar;
    return { success: true };
  }

  public updatePlayerNickname(playerId: string, nickname: string): { success: boolean; error?: string } {
    if (this.status !== 'lobby') {
      return { success: false, error: 'Nama hanya bisa diubah saat di lobby.' };
    }
    const player = this.players.get(playerId);
    if (!player) {
      return { success: false, error: 'Pemain tidak ditemukan.' };
    }
    if (!player.isHost && player.isReady) {
      return { success: false, error: 'Batalkan Ready terlebih dahulu untuk mengubah nama.' };
    }
    const clean = (nickname || '').trim().substring(0, 18);
    if (clean.length < 2) {
      return { success: false, error: 'Nama minimal 2 karakter.' };
    }
    const duplicate = Array.from(this.players.values()).some(
      (p) => p.id !== playerId && p.nickname.toLowerCase() === clean.toLowerCase()
    );
    if (duplicate) {
      return { success: false, error: 'Nama sudah dipakai pemain lain di room ini.' };
    }
    player.nickname = clean;
    return { success: true };
  }

  public removeBot(botId?: string): { success: boolean; error?: string } {
    if (this.status !== 'lobby') {
      return { success: false, error: 'Cannot remove bot while game is in progress.' };
    }

    let targetId = botId;
    if (!targetId) {
      const allBots = Array.from(this.players.values()).filter(p => p.isBot);
      if (allBots.length === 0) {
        return { success: false, error: 'Tidak ada bot di room.' };
      }
      targetId = allBots[allBots.length - 1].id;
    }

    const player = this.players.get(targetId);
    if (!player || !player.isBot) {
      return { success: false, error: 'Bot tidak ditemukan.' };
    }

    this.players.delete(targetId);
    return { success: true };
  }

  public fillBots(targetCount?: number): { added: number } {
    if (this.status !== 'lobby') return { added: 0 };
    const minTarget =
      this.settings.gameId === 'hidden-team'
        ? 6
        : this.settings.gameId === 'impostor-desa' ||
          this.settings.gameId === 'uno' ||
          this.settings.gameId === 'monopoli'
        ? 4
        : 2;
    let maxTarget =
      this.settings.gameId === 'impostor-desa' || this.settings.gameId === 'hidden-team'
        ? 6
        : this.settings.gameId === 'monopoli'
        ? Math.min(6, Math.max(4, this.settings.maxPlayers || 4))
        : this.settings.gameId === 'uno'
        ? Math.min(10, Math.max(4, this.settings.maxPlayers || 6))
        : this.settings.maxPlayers;
    if (this.settings.gameId === 'uno' && this.settings.gameMode === 'uno-tag-team' && maxTarget % 2 !== 0) {
      maxTarget = maxTarget < 10 ? maxTarget + 1 : 10;
    }
    let desired = Math.min(Math.max(targetCount || maxTarget, minTarget), maxTarget);
    if (this.settings.gameId === 'uno' && this.settings.gameMode === 'uno-tag-team' && desired % 2 !== 0) {
      desired = desired < 10 ? desired + 1 : 8;
    }

    let addedCount = 0;
    while (this.players.size < desired) {
      const res = this.addBot();
      if (!res.success) break;
      addedCount++;
    }
    return { added: addedCount };
  }

  public clearBots(): { removed: number } {
    if (this.status !== 'lobby') return { removed: 0 };
    let removedCount = 0;
    const botIds: string[] = [];
    this.players.forEach((p, id) => {
      if (p.isBot) botIds.push(id);
    });
    botIds.forEach(id => {
      this.players.delete(id);
      removedCount++;
    });
    return { removed: removedCount };
  }

  public canStartGame(requesterPlayerId: string): { canStart: boolean; reason?: string } {
    const requester = this.players.get(requesterPlayerId);
    const isRequesterHost = requester?.isHost || this.hostId === requesterPlayerId;
    if (!isRequesterHost) {
      return { canStart: false, reason: 'Only the room host can start the game.' };
    }

    if (this.settings.gameId === 'hidden-team') {
      if (this.players.size !== 6) {
        return {
          canStart: false,
          reason: `Hidden Team: Secret Role membutuhkan tepat 6 pemain (saat ini ${this.players.size}/6). Host dapat menambahkan bot latihan.`
        };
      }
    } else if (this.settings.gameId === 'impostor-desa') {
      if (this.players.size < 4) {
        return { canStart: false, reason: 'Impostor Desa membutuhkan minimal 4 pemain untuk memulai.' };
      }
      if (this.players.size > 6) {
        return { canStart: false, reason: 'Impostor Desa mendukung maksimal 6 pemain.' };
      }
    } else if (this.settings.gameId === 'uno') {
      if (this.players.size < 4) {
        return { canStart: false, reason: 'UNO Party membutuhkan minimal 4 pemain (4–10 pemain) untuk memulai.' };
      }
      if (this.players.size > 10) {
        return { canStart: false, reason: 'UNO Party mendukung maksimal 10 pemain.' };
      }
      if (this.settings.gameMode === 'uno-tag-team' && this.players.size % 2 !== 0) {
        return {
          canStart: false,
          reason: 'UNO Tag Tim membutuhkan jumlah pemain genap (4, 6, 8, atau 10 pemain) agar kedua tim seimbang.',
        };
      }
    } else if (this.settings.gameId === 'monopoli') {
      if (this.players.size < 4) {
        return { canStart: false, reason: 'Monopoli Nusantara membutuhkan minimal 4 pemain (4–6 pemain) untuk memulai.' };
      }
      if (this.players.size > 6) {
        return { canStart: false, reason: 'Monopoli Nusantara mendukung maksimal 6 pemain.' };
      }
    } else if (this.settings.gameId === 'carrom') {
      const isDoubles = this.settings.gameMode === 'carrom-doubles';
      const modeMatchesCapacity = this.settings.maxPlayers === 4
        ? isDoubles
        : this.settings.maxPlayers === 5
        ? this.settings.gameMode === 'carrom-ffa-5'
        : this.settings.maxPlayers === 6 && this.settings.gameMode === 'carrom-ffa-6';
      const minPlayers = isDoubles ? 4 : 2;
      if (!modeMatchesCapacity || this.players.size < minPlayers || this.players.size > this.settings.maxPlayers) {
        return { canStart: false, reason: isDoubles
          ? `Carrom Doubles membutuhkan 4 pemain (${this.players.size}/4).`
          : `Carrom FFA membutuhkan minimal 2 pemain dan maksimal ${this.settings.maxPlayers} (${this.players.size}/${this.settings.maxPlayers}).` };
      }
    } else if (this.players.size < 2) {
      return { canStart: false, reason: 'At least 2 players are required to start.' };
    }

    if (this.settings.gameId === 'ludo' && this.players.size > 6) {
      return { canStart: false, reason: 'Ludo Party supports a maximum of 6 players.' };
    }

    if (this.settings.gameId === 'snake-ladder' && this.players.size > 6) {
      return { canStart: false, reason: 'Ular Tangga supports a maximum of 6 players.' };
    }

    const nonHostPlayers = Array.from(this.players.values()).filter(p => !p.isHost && !p.isBot);
    const unreadyPlayers = nonHostPlayers.filter(p => !p.isReady);

    if (unreadyPlayers.length > 0) {
      return { 
        canStart: false, 
        reason: `Waiting for ${unreadyPlayers.map(p => p.nickname).join(', ')} to get ready.` 
      };
    }

    return { canStart: true };
  }

  public startGame(): boolean {
    const game = GameRegistry.create(this.settings.gameId);
    if (!game) {
      return false;
    }

    this.gameInstance = game;
    this.status = 'in-game';

    const playerList = Array.from(this.players.values());
    // Fisher-Yates shuffle so seating & turn order are randomized instead of room join order
    for (let i = playerList.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [playerList[i], playerList[j]] = [playerList[j], playerList[i]];
    }
    this.gameInstance.initialize(this.id, playerList, this.settings, this.io);
    this.gameInstance.start();

    // Start server authoritative game loop
    this.lastTickTime = Date.now();
    const intervalMs = Math.floor(1000 / SERVER_TICK_RATE);

    this.gameLoopTimer = setInterval(() => {
      this.tick();
    }, intervalMs);

    return true;
  }

  private tick(): void {
    if (!this.gameInstance) return;

    const now = Date.now();
    const deltaTime = (now - this.lastTickTime) / 1000;
    this.lastTickTime = now;

    this.gameInstance.update(deltaTime);

    const shouldBroadcast =
      typeof this.gameInstance.shouldBroadcastTick === 'function'
        ? this.gameInstance.shouldBroadcastTick()
        : true;

    const currentState = this.gameInstance.getState();
    if (shouldBroadcast) {
      // Broadcast state to room (for real-time 20Hz games)
      this.io.to(this.id).emit('game:state', currentState);
    }

    if (this.gameInstance.isFinished()) {
      this.status = 'finished';
      if (this.gameLoopTimer) {
        clearInterval(this.gameLoopTimer);
        this.gameLoopTimer = null;
      }

      if (this.settings.gameId === 'uno') {
        const results = this.gameInstance.getResults();
        const unoState = currentState as any;
        recordUnoMatchToMySQL({
          roomCode: this.code,
          gameMode: this.settings.gameMode,
          rankings: results.rankings || [],
          totalTurns: unoState?.turnCount || 0,
          durationMs: Math.max(0, Date.now() - (unoState?.startedAt || Date.now())),
        }).catch(() => {});
      }

      // Sync cumulative player scores from game instance to room players
      const finalState = currentState as any;
      if (finalState && finalState.players) {
        Object.values(finalState.players).forEach((p: any) => {
          const roomPlayer = this.players.get(p.id);
          if (roomPlayer && typeof p.score === 'number') {
            roomPlayer.score = p.score;
          }
        });
        this.io.to(this.id).emit('room:updated', this.getInfo());
      }
    }
  }

  public restartGame(requesterPlayerId: string): boolean {
    if (requesterPlayerId !== this.hostId) return false;

    // Reset game loop
    if (this.gameLoopTimer) {
      clearInterval(this.gameLoopTimer);
      this.gameLoopTimer = null;
    }

    if (this.gameInstance) {
      this.gameInstance.cleanup();
      this.gameInstance = null;
    }

    this.status = 'lobby';

    // Reset ready states for players (except host and bots)
    this.players.forEach(p => {
      p.isReady = p.isHost || Boolean(p.isBot);
    });

    return true;
  }

  public getGameInstance(): GameModule | null {
    return this.gameInstance;
  }

  public handleChat(playerId: string, rawMessage: string): { success: boolean; error?: string } {
    const player = this.players.get(playerId);
    if (!player) {
      return { success: false, error: 'Pemain tidak ditemukan di room.' };
    }
    const message = (rawMessage || '').trim();
    if (!message || message.length > 60) {
      return { success: false, error: 'Pesan chat harus antara 1 sampai 60 karakter.' };
    }

    let color: string | undefined = undefined;
    if (this.gameInstance && typeof (this.gameInstance as any).getPlayerColor === 'function') {
      color = (this.gameInstance as any).getPlayerColor(playerId);
    }

    const chatMessage: ChatMessage = {
      id: `chat_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      playerId: player.id,
      nickname: player.nickname,
      color,
      avatar: player.avatar,
      message,
      timestamp: Date.now(),
    };

    this.io.to(this.id).emit('game:chat-message', chatMessage);
    return { success: true };
  }

  public startVoteKick(initiatorPlayerId: string, targetPlayerId: string, reason?: string): { success: boolean; error?: string } {
    if (this.status !== 'in-game') {
      return { success: false, error: 'Vote kick hanya bisa dilakukan saat gameplay berlangsung.' };
    }

    // Only connected, non-AFK humans count as players for vote kick purposes
    const activeHumans = this.getActiveHumanPlayers();
    if (activeHumans.length < 3) {
      return { success: false, error: 'Vote kick hanya tersedia jika jumlah pemain aktif lebih dari 2 orang.' };
    }
    if (this.activeVoteKick) {
      return { success: false, error: 'Voting kick pemain lain sedang berjalan.' };
    }

    const initiator = this.players.get(initiatorPlayerId);
    if (!initiator || !initiator.isConnected || initiator.isBot) {
      return { success: false, error: 'Pemain pembuat vote tidak ditemukan atau sedang offline.' };
    }

    const target = this.players.get(targetPlayerId);
    if (!target) {
      return { success: false, error: 'Pemain target kick tidak ditemukan.' };
    }

    if (initiatorPlayerId === targetPlayerId) {
      return { success: false, error: 'Anda tidak dapat melakukan vote kick pada diri sendiri.' };
    }

    // Eligible voters are active humans except the target
    const eligibleVoters = activeHumans.filter((p) => p.id !== targetPlayerId);
    if (eligibleVoters.length < 1) {
      return { success: false, error: 'Tidak ada pemain aktif yang bisa memberikan vote.' };
    }
    const requiredVotes = Math.floor(eligibleVoters.length / 2) + 1;

    let targetColor: string | undefined;
    if (this.gameInstance && typeof (this.gameInstance as any).getPlayerColor === 'function') {
      targetColor = (this.gameInstance as any).getPlayerColor(targetPlayerId);
    }

    const expiresAt = Date.now() + 25000;
    const votes = new Map<string, 'yes' | 'no'>();
    // Initiator automatically votes yes
    votes.set(initiatorPlayerId, 'yes');

    const timeout = setTimeout(() => {
      this.endVoteKick(false, 'Waktu voting berakhir (tidak mencapai kuorum).');
    }, 25000);

    this.activeVoteKick = {
      targetPlayerId: target.id,
      targetNickname: target.nickname,
      initiatedByPlayerId: initiator.id,
      initiatedByNickname: initiator.nickname,
      votes,
      requiredVotes,
      expiresAt,
      timeout,
    };

    const voteState: VoteKickState = {
      targetPlayerId: target.id,
      targetNickname: target.nickname,
      targetColor,
      initiatedByPlayerId: initiator.id,
      initiatedByNickname: initiator.nickname,
      votes: { [initiatorPlayerId]: 'yes' },
      yesCount: 1,
      noCount: 0,
      requiredVotes,
      expiresAt,
    };

    this.io.to(this.id).emit('game:vote-kick-started', voteState);

    if (votes.size >= requiredVotes) {
      this.endVoteKick(true, 'Vote kick disetujui oleh mayoritas pemain.');
    }

    return { success: true };
  }

  public voteVoteKick(voterPlayerId: string, vote: 'yes' | 'no'): { success: boolean; error?: string } {
    if (!this.activeVoteKick) {
      return { success: false, error: 'Tidak ada voting kick yang sedang aktif.' };
    }

    if (voterPlayerId === this.activeVoteKick.targetPlayerId) {
      return { success: false, error: 'Pemain yang menjadi target kick tidak dapat memberikan vote.' };
    }

    const voter = this.players.get(voterPlayerId);
    if (!voter) {
      return { success: false, error: 'Pemain tidak ditemukan di dalam room.' };
    }
    if (!voter.isConnected || voter.isBot) {
      return { success: false, error: 'Vote tidak dapat diberikan karena pemain sedang offline.' };
    }

    // Casting a vote proves the player is active
    this.touchPlayer(voterPlayerId);
    this.activeVoteKick.votes.set(voterPlayerId, vote);

    let yesCount = 0;
    let noCount = 0;
    for (const v of this.activeVoteKick.votes.values()) {
      if (v === 'yes') yesCount++;
      if (v === 'no') noCount++;
    }

    // Recalculate quorum from currently eligible (connected & not AFK) voters
    const eligible = this.getActiveHumanPlayers().filter(
      (p) => p.id !== this.activeVoteKick!.targetPlayerId
    );
    const requiredVotes = Math.floor(eligible.length / 2) + 1;
    this.activeVoteKick.requiredVotes = requiredVotes;

    this.io.to(this.id).emit('game:vote-kick-updated', {
      targetPlayerId: this.activeVoteKick.targetPlayerId,
      yesCount,
      noCount,
      requiredVotes,
    });

    if (yesCount >= requiredVotes) {
      this.endVoteKick(true, 'Vote kick disetujui oleh mayoritas pemain.');
      return { success: true };
    }

    const maxPossibleYes = eligible.length - noCount;
    if (maxPossibleYes < requiredVotes) {
      this.endVoteKick(false, 'Vote kick ditolak (tidak mencapai suara mayoritas).');
      return { success: true };
    }

    return { success: true };
  }

  private endVoteKick(passed: boolean, reason: string): void {
    if (!this.activeVoteKick) return;

    if (this.activeVoteKick.timeout) {
      clearTimeout(this.activeVoteKick.timeout);
      this.activeVoteKick.timeout = undefined;
    }

    const targetId = this.activeVoteKick.targetPlayerId;
    const targetNick = this.activeVoteKick.targetNickname;
    this.activeVoteKick = null;

    this.io.to(this.id).emit('game:vote-kick-ended', {
      targetPlayerId: targetId,
      targetNickname: targetNick,
      kicked: passed,
      reason,
    });

    if (passed) {
      // Remove player state from game engine
      if (this.gameInstance && typeof (this.gameInstance as any).removePlayer === 'function') {
        (this.gameInstance as any).removePlayer(targetId);
        if (this.settings.gameId === 'ludo') {
          this.io.to(this.id).emit('game:ludo_state', this.gameInstance.getState());
        } else if (this.settings.gameId === 'snake-ladder') {
          this.io.to(this.id).emit('game:snake_state', this.gameInstance.getState());
        } else if (this.settings.gameId === 'monopoli') {
          this.io.to(this.id).emit('game:monopoli_state', this.gameInstance.getState());
        }
      }
      this.removePlayer(targetId);
      this.io.to(this.id).emit('room:updated', this.getInfo());
    }
  }

  public cleanup(): void {
    if (this.activeVoteKick?.timeout) {
      clearTimeout(this.activeVoteKick.timeout);
      this.activeVoteKick = null;
    }
    for (const timer of this.disconnectGraceTimers.values()) {
      clearTimeout(timer);
    }
    this.disconnectGraceTimers.clear();
    if (this.gameLoopTimer) {
      clearInterval(this.gameLoopTimer);
      this.gameLoopTimer = null;
    }
    if (this.gameInstance) {
      this.gameInstance.cleanup();
      this.gameInstance = null;
    }
    this.players.clear();
  }
}
