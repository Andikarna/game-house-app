import { NextResponse } from 'next/server';
import { dbQuery, safeDbQuery, ensureAuxTables } from '../../../../../lib/db';
import { getRoomByCode, saveMemoryRoom, deleteMemoryRoom, RoomEntry } from '../../../../../lib/room-service';
import {
  createInitialGameState,
  processLudoAction,
  processPanjatAction,
  removeLudoPlayer,
  processSnakeAction,
  removeSnakePlayer,
  processUnoAction,
  removeUnoPlayer,
  sanitizeUnoForClient,
  processMonopolyAction,
  removeMonopolyPlayer,
  processCarromAction,
} from '../../../../../lib/game-runner';
import { recordUnoMatchResult } from '../../../../../lib/uno-mysql';
import {
  AvatarId,
  ChatMessage,
  VoteKickState,
  GAME_AVAILABILITY,
  GameId,
  assignUniqueAvatarInRoom,
  findAvailableRoomAvatar,
  normalizeAvatarId,
} from '../../../../../shared';

export const dynamic = 'force-dynamic';
export const preferredRegion = 'sin1';

// In-memory rate limiters to prevent chat/emote spam flooding UI and MySQL
const lastEmoteAtMap = new Map<string, number>();
const lastChatAtMap = new Map<string, number>();
const EMOTE_COOLDOWN_MS = 3000;
const CHAT_COOLDOWN_MS = 2500;

const BOT_PRESETS: Array<{ nickname: string; avatar: AvatarId }> = [
  { nickname: 'Luna (Bot)', avatar: 'luna' },
  { nickname: 'Bima (Bot)', avatar: 'bima' },
  { nickname: 'Nala (Bot)', avatar: 'nala' },
  { nickname: 'Rama (Bot)', avatar: 'rama' },
  { nickname: 'Rara (Bot)', avatar: 'rara' },
  { nickname: 'Siti (Bot)', avatar: 'siti' },
  { nickname: 'Koko (Bot)', avatar: 'koko' },
  { nickname: 'Bayu (Bot)', avatar: 'bayu' },
  { nickname: 'Jaya (Bot)', avatar: 'jaya' },
  { nickname: 'Jago (Bot)', avatar: 'jago' },
  { nickname: 'Ujang (Bot)', avatar: 'ujang' },
  { nickname: 'Budi (Bot)', avatar: 'budi' },
];

function pickBotPreset(existingPlayers: any[]): { nickname: string; avatar: AvatarId } {
  const usedNicks = new Set(existingPlayers.map((p) => p.nickname));
  const usedAvatars = new Set(existingPlayers.map((p) => normalizeAvatarId(p.avatar)));
  const exact = BOT_PRESETS.find((b) => !usedNicks.has(b.nickname) && !usedAvatars.has(normalizeAvatarId(b.avatar)));
  if (exact) return exact;
  const fallbackNick = BOT_PRESETS.find((b) => !usedNicks.has(b.nickname))?.nickname || `Bot ${existingPlayers.length + 1}`;
  return {
    nickname: fallbackNick,
    avatar: findAvailableRoomAvatar(usedAvatars),
  };
}
// A player counts as "fresh" (eligible to vote) while they keep polling the
// room. Players that stop polling (disconnect) or idle too long (AFK) are
// excluded from the vote kick quorum so the vote can still reach a majority.
const PLAYER_FRESH_MS = 30_000;
function isPlayerFresh(p: any, now: number): boolean {
  if ((p as any).isBot || String(p.id).startsWith('bot_')) return false;
  if (p.isConnected === false) return false;
  const lastSeen = Number((p as any).lastSeenAt || p.joinedAt || 0);
  return now - lastSeen <= PLAYER_FRESH_MS;
}
function countEligibleVoters(players: any[], targetId: string | undefined, now: number): number {
  return players.filter((p) => p.id !== targetId && isPlayerFresh(p, now)).length;
}

async function persistTurnGameTransition(
  code: string,
  roomData: RoomEntry,
  playerId: string,
  body: any,
  processor: (room: any, gameState: any, playerId: string, body: any) => { gameState: any; results: any | null }
): Promise<{ gameState: any; results: any | null }> {
  const { gameState: newGameState, results } = processor(
    roomData.room,
    roomData.gameState,
    playerId,
    body
  );
  const resultsJson = results ? JSON.stringify(results) : null;
  const newStatus = results ? 'finished' : 'in-game';
  const expectedUpdatedAt = roomData.dbUpdatedAt || 0;
  const nextUpdatedAt = Math.max(Date.now(), expectedUpdatedAt + 1);

  if (expectedUpdatedAt > 0) {
    const [res] = await dbQuery<any>(
      'UPDATE gh_rooms SET game_state_json = ?, game_results_json = ?, status = ?, updated_at = ? WHERE code = ? AND updated_at = ?',
      [JSON.stringify(newGameState), resultsJson, newStatus, nextUpdatedAt, code, expectedUpdatedAt]
    );
    if (res && typeof res.affectedRows === 'number' && res.affectedRows === 0) {
      // Concurrent update (e.g. timeout poll); reload fresh state and retry once
      const fresh = await getRoomByCode(code, { includeAux: false, throwOnDbError: true });
      if (fresh) {
        const retry = processor(fresh.room, fresh.gameState, playerId, body);
        const retryResultsJson = retry.results ? JSON.stringify(retry.results) : null;
        const retryStatus = retry.results ? 'finished' : 'in-game';
        const retryUpdatedAt = Math.max(Date.now(), (fresh.dbUpdatedAt || 0) + 1);
        await dbQuery(
          'UPDATE gh_rooms SET game_state_json = ?, game_results_json = ?, status = ?, updated_at = ? WHERE code = ?',
          [JSON.stringify(retry.gameState), retryResultsJson, retryStatus, retryUpdatedAt, code]
        );
        fresh.room.status = retryStatus;
        saveMemoryRoom(fresh.room, retry.gameState, retry.results, fresh.activeVoteKick, fresh.chatMessages, retryUpdatedAt);
        roomData.dbUpdatedAt = retryUpdatedAt;
        return retry;
      }
    }
  } else {
    await dbQuery(
      'UPDATE gh_rooms SET game_state_json = ?, game_results_json = ?, status = ?, updated_at = ? WHERE code = ?',
      [JSON.stringify(newGameState), resultsJson, newStatus, nextUpdatedAt, code]
    );
  }

  roomData.room.status = newStatus;
  roomData.dbUpdatedAt = nextUpdatedAt;
  saveMemoryRoom(
    roomData.room,
    newGameState,
    results,
    roomData.activeVoteKick,
    roomData.chatMessages,
    nextUpdatedAt
  );
  return { gameState: newGameState, results };
}

async function persistLudoTransition(
  code: string,
  roomData: RoomEntry,
  playerId: string,
  body: any
): Promise<{ gameState: any; results: any | null }> {
  return persistTurnGameTransition(code, roomData, playerId, body, processLudoAction);
}

async function persistUnoTransition(
  code: string,
  roomData: RoomEntry,
  playerId: string,
  body: any
): Promise<{ gameState: any; results: any | null }> {
  const { gameState: newGameState, results } = processUnoAction(
    roomData.room,
    roomData.gameState,
    playerId,
    body
  );
  const newStatus = results ? 'finished' : 'in-game';
  const expectedUpdatedAt = roomData.dbUpdatedAt || 0;
  const nextUpdatedAt = Math.max(Date.now(), expectedUpdatedAt + 1);

  roomData.room.status = newStatus;
  roomData.gameState = newGameState;
  roomData.gameResults = results;
  roomData.dbUpdatedAt = nextUpdatedAt;

  const resultsJson = results ? JSON.stringify(results) : null;

  if (expectedUpdatedAt > 0) {
    const [res] = await dbQuery<any>(
      'UPDATE gh_rooms SET game_state_json = ?, game_results_json = ?, status = ?, updated_at = ? WHERE code = ? AND updated_at = ?',
      [JSON.stringify(newGameState), resultsJson, newStatus, nextUpdatedAt, code, expectedUpdatedAt]
    );
    if (res && typeof res.affectedRows === 'number' && res.affectedRows === 0) {
      // Concurrent update: reload and retry once
      const fresh = await getRoomByCode(code, { includeAux: false, throwOnDbError: true });
      if (fresh) {
        const retry = processUnoAction(fresh.room, fresh.gameState, playerId, body);
        const retryStatus = retry.results ? 'finished' : 'in-game';
        const retryUpdatedAt = Math.max(Date.now(), (fresh.dbUpdatedAt || 0) + 1);
        await safeDbQuery(
          'UPDATE gh_rooms SET game_state_json = ?, game_results_json = ?, status = ?, updated_at = ? WHERE code = ?',
          [JSON.stringify(retry.gameState), retry.results ? JSON.stringify(retry.results) : null, retryStatus, retryUpdatedAt, code]
        );
        fresh.room.status = retryStatus;
        saveMemoryRoom(fresh.room, retry.gameState, retry.results, fresh.activeVoteKick, fresh.chatMessages, retryUpdatedAt);
        roomData.dbUpdatedAt = retryUpdatedAt;
        if (retry.results) {
          recordUnoMatchResult({
            roomCode: code,
            gameMode: fresh.room.settings.gameMode,
            rankings: retry.results.rankings || [],
            totalTurns: retry.gameState?.turnCount || 0,
            durationMs: Math.max(0, Date.now() - (retry.gameState?.startedAt || Date.now())),
          }).catch(() => {});
        }
        return retry;
      }
    }
  } else {
    await safeDbQuery(
      'UPDATE gh_rooms SET game_state_json = ?, game_results_json = ?, status = ?, updated_at = ? WHERE code = ?',
      [JSON.stringify(newGameState), resultsJson, newStatus, nextUpdatedAt, code]
    );
  }

  saveMemoryRoom(
    roomData.room,
    newGameState,
    results,
    roomData.activeVoteKick,
    roomData.chatMessages,
    nextUpdatedAt
  );

  if (results) {
    recordUnoMatchResult({
      roomCode: code,
      gameMode: roomData.room.settings.gameMode,
      rankings: results.rankings || [],
      totalTurns: newGameState?.turnCount || 0,
      durationMs: Math.max(0, Date.now() - (newGameState?.startedAt || Date.now())),
    }).catch(() => {});
  }

  return { gameState: newGameState, results };
}

async function persistSnakeTransition(
  code: string,
  roomData: RoomEntry,
  playerId: string,
  body: any
): Promise<{ gameState: any; results: any | null }> {
  return persistTurnGameTransition(code, roomData, playerId, body, processSnakeAction);
}

async function persistMonopolyTransition(
  code: string,
  roomData: RoomEntry,
  playerId: string,
  body: any
): Promise<{ gameState: any; results: any | null }> {
  return persistTurnGameTransition(code, roomData, playerId, body, processMonopolyAction);
}

export async function POST(
  req: Request,
  { params }: { params: { code: string } }
) {
  try {
    const rawCode = params.code?.toUpperCase() || '';
    const code = rawCode.replace(/[^A-Za-z0-9]/g, '');
    if (!code) {
      return NextResponse.json({ success: false, error: 'Code is required.' }, { status: 400 });
    }

    const body = await req.json();
    const { action, playerId } = body;

    if (!playerId) {
      return NextResponse.json({ success: false, error: 'Player ID is required.' }, { status: 400 });
    }

    const needsAux =
      action === 'chat' ||
      action === 'vote_kick_start' ||
      action === 'vote_kick_vote';

    const roomData = await getRoomByCode(code, { includeAux: needsAux });
    if (!roomData) {
      return NextResponse.json({ success: false, error: 'Room not found.' }, { status: 404 });
    }

    const { room, gameState } = roomData;
    const now = Date.now();
    const isUno = room.settings.gameId === 'uno';
    const isMonopoly = room.settings.gameId === 'monopoli';
    const isCarrom = room.settings.gameId === 'carrom';

    // 1. READY ACTION
    if (action === 'ready') {
      const isReady = typeof body.isReady === 'boolean' ? body.isReady : true;
      const player = room.players.find((p) => p.id === playerId);
      const nextUpdatedAt = Math.max(now, (roomData.dbUpdatedAt || 0) + 1);
      if (player) {
        player.isReady = isReady;
        saveMemoryRoom(room, gameState, roomData.gameResults, roomData.activeVoteKick, roomData.chatMessages, nextUpdatedAt);
      }
      await Promise.all([
        safeDbQuery(
          'UPDATE gh_players SET is_ready = ?, last_seen_at = ? WHERE id = ? AND room_code = ?',
          [isReady ? 1 : 0, now, playerId, code]
        ),
        safeDbQuery('UPDATE gh_rooms SET updated_at = ? WHERE code = ?', [nextUpdatedAt, code]),
      ]);
      return NextResponse.json({ success: true, room, u: nextUpdatedAt });
    }

    // 1b. UPDATE AVATAR
    if (action === 'update_avatar') {
      const requested = normalizeAvatarId(body.avatar || 'budi');
      const takenByHuman = room.players.find(
        (p) => p.id !== playerId && !p.isBot && !String(p.id).startsWith('bot_') && normalizeAvatarId(p.avatar) === requested
      );
      if (takenByHuman) {
        return NextResponse.json(
          { success: false, error: `Karakter ini sudah digunakan oleh ${takenByHuman.nickname}. Pilih karakter lain!` },
          { status: 400 }
        );
      }
      const { assignedAvatar, reassignedBots } = assignUniqueAvatarInRoom(room.players, requested, playerId);
      const player = room.players.find((p) => p.id === playerId);
      const nextUpdatedAt = Math.max(now, (roomData.dbUpdatedAt || 0) + 1);
      if (player) {
        player.avatar = assignedAvatar;
        saveMemoryRoom(room, gameState, roomData.gameResults, roomData.activeVoteKick, roomData.chatMessages, nextUpdatedAt);
      }
      await Promise.all([
        safeDbQuery(
          'UPDATE gh_players SET avatar = ?, last_seen_at = ? WHERE id = ? AND room_code = ?',
          [assignedAvatar, now, playerId, code]
        ),
        ...reassignedBots.map((b) =>
          safeDbQuery('UPDATE gh_players SET avatar = ? WHERE id = ? AND room_code = ?', [b.avatar, b.id, code])
        ),
        safeDbQuery('UPDATE gh_rooms SET updated_at = ? WHERE code = ?', [nextUpdatedAt, code]),
      ]);
      return NextResponse.json({ success: true, room, u: nextUpdatedAt });
    }

    // 1b-2. UPDATE NICKNAME (Lobby, before Ready)
    if (action === 'update_nickname') {
      if (room.status !== 'lobby') {
        return NextResponse.json({ success: false, error: 'Nama hanya bisa diubah saat di lobby.' }, { status: 400 });
      }
      const player = room.players.find((p) => p.id === playerId);
      if (!player) {
        return NextResponse.json({ success: false, error: 'Pemain tidak ditemukan.' }, { status: 404 });
      }
      if (!player.isHost && player.isReady) {
        return NextResponse.json({ success: false, error: 'Batalkan Ready terlebih dahulu untuk mengubah nama.' }, { status: 400 });
      }
      const cleanNickname = String(body.nickname || '').trim().substring(0, 18);
      if (cleanNickname.length < 2) {
        return NextResponse.json({ success: false, error: 'Nama minimal 2 karakter.' }, { status: 400 });
      }
      const duplicate = room.players.some(
        (p) => p.id !== playerId && p.nickname.toLowerCase() === cleanNickname.toLowerCase()
      );
      if (duplicate) {
        return NextResponse.json({ success: false, error: 'Nama sudah dipakai pemain lain di room ini.' }, { status: 400 });
      }

      const nextUpdatedAt = Math.max(now, (roomData.dbUpdatedAt || 0) + 1);
      player.nickname = cleanNickname;
      saveMemoryRoom(room, gameState, roomData.gameResults, roomData.activeVoteKick, roomData.chatMessages, nextUpdatedAt);

      await Promise.all([
        safeDbQuery(
          'UPDATE gh_players SET nickname = ?, last_seen_at = ? WHERE id = ? AND room_code = ?',
          [cleanNickname, now, playerId, code]
        ),
        safeDbQuery('UPDATE gh_rooms SET updated_at = ? WHERE code = ?', [nextUpdatedAt, code]),
      ]);
      return NextResponse.json({ success: true, room, u: nextUpdatedAt });
    }

    // 1c. UPDATE SETTINGS
    if (action === 'update_settings') {
      if (body.gameId) {
        const avail = GAME_AVAILABILITY[body.gameId as GameId];
        if (avail && avail.status !== 'playable') {
          return NextResponse.json({ success: false, error: avail.reason || 'Game belum dapat dimainkan.' }, { status: 400 });
        }
        room.settings.gameId = body.gameId;
      }
      if (body.gameMode) room.settings.gameMode = body.gameMode;
      if (body.durationSeconds) room.settings.durationSeconds = Number(body.durationSeconds);
      if (body.maxPlayers) room.settings.maxPlayers = Number(body.maxPlayers);
      if (room.settings.gameId === 'uno' && room.settings.gameMode === 'uno-tag-team') {
        let normalizedMax = Math.min(10, Math.max(4, Number(room.settings.maxPlayers) || 4));
        if (normalizedMax % 2 !== 0) {
          normalizedMax = normalizedMax < 10 ? normalizedMax + 1 : 10;
        }
        room.settings.maxPlayers = normalizedMax;
      }
      const nextUpdatedAt = Math.max(now, (roomData.dbUpdatedAt || 0) + 1);
      saveMemoryRoom(room, gameState, roomData.gameResults, roomData.activeVoteKick, roomData.chatMessages, nextUpdatedAt);

      await safeDbQuery(
        'UPDATE gh_rooms SET game_id = ?, game_mode = ?, duration_seconds = ?, max_players = ?, updated_at = ? WHERE code = ?',
        [room.settings.gameId, room.settings.gameMode, room.settings.durationSeconds, room.settings.maxPlayers, nextUpdatedAt, code]
      );
      return NextResponse.json({ success: true, room, u: nextUpdatedAt });
    }

    // 1d. KICK
    if (action === 'kick') {
      room.players = room.players.filter((p) => p.id !== body.targetId);
      const nextUpdatedAt = Math.max(now, (roomData.dbUpdatedAt || 0) + 1);
      saveMemoryRoom(room, gameState, roomData.gameResults, roomData.activeVoteKick, roomData.chatMessages, nextUpdatedAt);

      await Promise.all([
        safeDbQuery('DELETE FROM gh_players WHERE id = ? AND room_code = ?', [body.targetId, code]),
        safeDbQuery('UPDATE gh_rooms SET updated_at = ? WHERE code = ?', [nextUpdatedAt, code]),
      ]);
      return NextResponse.json({ success: true, room, u: nextUpdatedAt });
    }

    // BOT ACTIONS (Single player / Practice mode)
    if (action === 'add_bot' || action === 'add-bot') {
      if (room.hostId !== playerId) {
        return NextResponse.json({ success: false, error: 'Only host can add bots.' }, { status: 403 });
      }
      const isSixPlayerGame = room.settings.gameId === 'impostor-desa' || room.settings.gameId === 'hidden-team';
      let maxCap = isSixPlayerGame
        ? 6
        : isMonopoly
        ? Math.min(6, Math.max(4, room.settings.maxPlayers || 4))
        : isUno
        ? Math.min(10, Math.max(4, room.settings.maxPlayers || 6))
        : (room.settings.maxPlayers || 4);
      if (isUno && room.settings.gameMode === 'uno-tag-team' && maxCap % 2 !== 0) {
        maxCap = maxCap < 10 ? maxCap + 1 : 10;
      }
      const nextUpdatedAt = Math.max(now, (roomData.dbUpdatedAt || 0) + 1);
      if (room.players.length < maxCap) {
        const botPreset = pickBotPreset(room.players);
        const botId = `bot_${now}_${Math.random().toString(36).substring(2, 6)}`;
        room.players.push({
          id: botId,
          socketId: botId,
          nickname: botPreset.nickname,
          avatar: botPreset.avatar,
          isHost: false,
          isReady: true,
          isConnected: true,
          joinedAt: now,
          isBot: true,
        });
        saveMemoryRoom(room, gameState, roomData.gameResults, roomData.activeVoteKick, roomData.chatMessages, nextUpdatedAt);
        await Promise.all([
          safeDbQuery(
            `INSERT INTO gh_players 
              (id, room_code, nickname, avatar, is_host, is_ready, is_connected, last_seen_at, joined_at)
             VALUES (?, ?, ?, ?, 0, 1, 1, ?, ?)`,
            [botId, code, botPreset.nickname, botPreset.avatar, now, now]
          ),
          safeDbQuery('UPDATE gh_rooms SET updated_at = ? WHERE code = ?', [nextUpdatedAt, code]),
        ]);
      }
      return NextResponse.json({ success: true, room, u: nextUpdatedAt });
    }

    if (action === 'fill_bots' || action === 'fill-bots') {
      if (room.hostId !== playerId) {
        return NextResponse.json({ success: false, error: 'Only host can fill bots.' }, { status: 403 });
      }
      const isSixPlayerGame = room.settings.gameId === 'impostor-desa' || room.settings.gameId === 'hidden-team';
      let maxCap = isSixPlayerGame
        ? 6
        : isMonopoly
        ? Math.min(6, Math.max(4, room.settings.maxPlayers || 4))
        : isUno
        ? Math.min(10, Math.max(4, room.settings.maxPlayers || 6))
        : (room.settings.maxPlayers || 4);
      if (isUno && room.settings.gameMode === 'uno-tag-team' && maxCap % 2 !== 0) {
        maxCap = maxCap < 10 ? maxCap + 1 : 10;
      }
      const addedBots: Array<{ id: string; nickname: string; avatar: AvatarId; joinedAt: number }> = [];
      let offset = 0;
      while (room.players.length < maxCap) {
        const botPreset = pickBotPreset(room.players);
        const botId = `bot_${now}_${offset}_${Math.random().toString(36).substring(2, 6)}`;
        const joinedAt = now + offset;
        offset++;
        room.players.push({
          id: botId,
          socketId: botId,
          nickname: botPreset.nickname,
          avatar: botPreset.avatar,
          isHost: false,
          isReady: true,
          isConnected: true,
          joinedAt,
          isBot: true,
        });
        addedBots.push({ id: botId, nickname: botPreset.nickname, avatar: botPreset.avatar, joinedAt });
      }
      const nextUpdatedAt = Math.max(now, (roomData.dbUpdatedAt || 0) + 1);
      saveMemoryRoom(room, gameState, roomData.gameResults, roomData.activeVoteKick, roomData.chatMessages, nextUpdatedAt);
      if (addedBots.length > 0) {
        await Promise.all([
          ...addedBots.map((b) =>
            safeDbQuery(
              `INSERT INTO gh_players 
                (id, room_code, nickname, avatar, is_host, is_ready, is_connected, last_seen_at, joined_at)
               VALUES (?, ?, ?, ?, 0, 1, 1, ?, ?)`,
              [b.id, code, b.nickname, b.avatar, now, b.joinedAt]
            )
          ),
          safeDbQuery('UPDATE gh_rooms SET updated_at = ? WHERE code = ?', [nextUpdatedAt, code]),
        ]);
      }
      return NextResponse.json({ success: true, room, u: nextUpdatedAt });
    }

    if (action === 'remove_bot' || action === 'remove-bot') {
      if (room.hostId !== playerId) {
        return NextResponse.json({ success: false, error: 'Only host can remove bots.' }, { status: 403 });
      }
      const targetBotIndex = body.botId
        ? room.players.findIndex((p) => p.id === body.botId && p.isBot)
        : room.players.map((p) => Boolean(p.isBot)).lastIndexOf(true);
      const nextUpdatedAt = Math.max(now, (roomData.dbUpdatedAt || 0) + 1);
      if (targetBotIndex >= 0) {
        const [removedBot] = room.players.splice(targetBotIndex, 1);
        saveMemoryRoom(room, gameState, roomData.gameResults, roomData.activeVoteKick, roomData.chatMessages, nextUpdatedAt);
        if (removedBot) {
          await Promise.all([
            safeDbQuery('DELETE FROM gh_players WHERE id = ? AND room_code = ?', [removedBot.id, code]),
            safeDbQuery('UPDATE gh_rooms SET updated_at = ? WHERE code = ?', [nextUpdatedAt, code]),
          ]);
        }
      }
      return NextResponse.json({ success: true, room, u: nextUpdatedAt });
    }

    if (action === 'clear_bots' || action === 'clear-bots') {
      if (room.hostId !== playerId) {
        return NextResponse.json({ success: false, error: 'Only host can clear bots.' }, { status: 403 });
      }
      room.players = room.players.filter((p) => !p.isBot);
      const nextUpdatedAt = Math.max(now, (roomData.dbUpdatedAt || 0) + 1);
      saveMemoryRoom(room, gameState, roomData.gameResults, roomData.activeVoteKick, roomData.chatMessages, nextUpdatedAt);
      await Promise.all([
        safeDbQuery('DELETE FROM gh_players WHERE id LIKE "bot_%" AND room_code = ?', [code]),
        safeDbQuery('UPDATE gh_rooms SET updated_at = ? WHERE code = ?', [nextUpdatedAt, code]),
      ]);
      return NextResponse.json({ success: true, room, u: nextUpdatedAt });
    }

    // 2. START ACTION
    if (action === 'start') {
      if (room.hostId !== playerId) {
        return NextResponse.json({ success: false, error: 'Only the host can start the game.' }, { status: 403 });
      }

      const startAvail = GAME_AVAILABILITY[room.settings.gameId];
      if (startAvail && startAvail.status !== 'playable') {
        return NextResponse.json({ success: false, error: startAvail.reason || 'Game belum dapat dimainkan.' }, { status: 400 });
      }

      if (isUno && (room.players.length < 4 || room.players.length > 10)) {
        return NextResponse.json({ success: false, error: 'UNO Party membutuhkan 4 hingga 10 pemain untuk memulai.' }, { status: 400 });
      }
      if (isUno && room.settings.gameMode === 'uno-tag-team' && room.players.length % 2 !== 0) {
        return NextResponse.json(
          { success: false, error: 'UNO Tag Tim membutuhkan jumlah pemain genap (4, 6, 8, atau 10 pemain) agar kedua tim seimbang.' },
          { status: 400 }
        );
      }
      if (isMonopoly && (room.players.length < 4 || room.players.length > 6)) {
        return NextResponse.json({ success: false, error: 'Monopoli Nusantara membutuhkan 4 hingga 6 pemain untuk memulai.' }, { status: 400 });
      }
      if (isCarrom) {
        const isDoubles = room.settings.gameMode === 'carrom-doubles';
        const modeMatchesCapacity = room.settings.maxPlayers === 4
          ? isDoubles
          : room.settings.maxPlayers === 5
          ? room.settings.gameMode === 'carrom-ffa-5'
          : room.settings.maxPlayers === 6 && room.settings.gameMode === 'carrom-ffa-6';
        const minPlayers = isDoubles ? 4 : 2;
        if (!modeMatchesCapacity || room.players.length < minPlayers || room.players.length > room.settings.maxPlayers) {
          return NextResponse.json({ success: false, error: isDoubles
            ? `Carrom Doubles membutuhkan 4 pemain (${room.players.length}/4).`
            : `Carrom FFA membutuhkan minimal 2 pemain dan maksimal ${room.settings.maxPlayers} (${room.players.length}/${room.settings.maxPlayers}).` }, { status: 400 });
        }
      }

      const initialGameState = createInitialGameState(room);
      const nextUpdatedAt = Math.max(now, (roomData.dbUpdatedAt || 0) + 1);
      room.status = 'in-game';
      roomData.gameState = initialGameState;
      roomData.gameResults = null;
      roomData.activeVoteKick = null;

      saveMemoryRoom(room, initialGameState, null, null, roomData.chatMessages, nextUpdatedAt);

      await Promise.all([
        safeDbQuery(
          'UPDATE gh_rooms SET status = "in-game", game_state_json = ?, game_results_json = NULL, updated_at = ? WHERE code = ?',
          [JSON.stringify(initialGameState), nextUpdatedAt, code]
        ),
        safeDbQuery('DELETE FROM gh_vote_kicks WHERE room_code = ?', [code]),
      ]);

      return NextResponse.json({
        success: true,
        room,
        gameState: isUno ? sanitizeUnoForClient(initialGameState, playerId) : initialGameState,
        u: nextUpdatedAt,
      });
    }

    // 3. LUDO ACTION (or roll-dice / move-token / pass-turn)
    if (
      action === 'ludo_action' ||
      (room.settings.gameId === 'ludo' &&
        (body.action === 'roll-dice' || body.action === 'move-token' || body.action === 'pass-turn'))
    ) {
      const { gameState: newGameState, results } = await persistLudoTransition(code, roomData, playerId, body);
      return NextResponse.json({ success: true, gameState: newGameState, results, u: roomData.dbUpdatedAt });
    }

    // 3b. SNAKE LADDER ACTION
    if (
      action === 'snake_action' ||
      (room.settings.gameId === 'snake-ladder' && body.action === 'roll-dice')
    ) {
      const { gameState: newGameState, results } = await persistSnakeTransition(code, roomData, playerId, body);
      return NextResponse.json({ success: true, gameState: newGameState, results, u: roomData.dbUpdatedAt });
    }

    // 3c. UNO ACTION
    if (
      action === 'uno_action' ||
      (isUno &&
        (action === 'input' ||
          action === 'play-card' ||
          action === 'draw-card' ||
          action === 'pass-turn' ||
          action === 'call-uno' ||
          action === 'catch-uno' ||
          action === 'choose-wild-color'))
    ) {
      const { gameState: newGameState, results } = await persistUnoTransition(code, roomData, playerId, body);
      return NextResponse.json({
        success: true,
        gameState: sanitizeUnoForClient(newGameState, playerId),
        results,
        u: roomData.dbUpdatedAt,
      });
    }

    // 4. PANJAT PINANG INPUT ACTION
    if (action === 'input' || (isCarrom && action === 'shoot')) {
      if (room.settings.gameId === 'ludo') {
        const { gameState: newGameState, results } = await persistLudoTransition(code, roomData, playerId, body);
        return NextResponse.json({ success: true, gameState: newGameState, results, u: roomData.dbUpdatedAt });
      }
      if (room.settings.gameId === 'snake-ladder') {
        const { gameState: newGameState, results } = await persistSnakeTransition(code, roomData, playerId, body);
        return NextResponse.json({ success: true, gameState: newGameState, results, u: roomData.dbUpdatedAt });
      }
      if (isMonopoly) {
        const { gameState: newGameState, results } = await persistMonopolyTransition(code, roomData, playerId, body);
        return NextResponse.json({ success: true, gameState: newGameState, results, u: roomData.dbUpdatedAt });
      }
      if (isCarrom) {
        const { gameState: newGameState, results } = processCarromAction(room, gameState, playerId, body);
        const nextUpdatedAt = Math.max(now, (roomData.dbUpdatedAt || 0) + 1);
        const newStatus = results ? 'finished' : 'in-game';
        room.status = newStatus;
        saveMemoryRoom(room, newGameState, results, roomData.activeVoteKick, roomData.chatMessages, nextUpdatedAt);
        await safeDbQuery('UPDATE gh_rooms SET game_state_json = ?, game_results_json = ?, status = ?, updated_at = ? WHERE code = ?', [JSON.stringify(newGameState), results ? JSON.stringify(results) : null, newStatus, nextUpdatedAt, code]);
        return NextResponse.json({ success: true, gameState: newGameState, results, u: nextUpdatedAt });
      }

      const { gameState: newGameState, results } = processPanjatAction(room, gameState, playerId, body);
      const resultsJson = results ? JSON.stringify(results) : null;
      const newStatus = results ? 'finished' : 'in-game';
      const nextUpdatedAt = Math.max(now, (roomData.dbUpdatedAt || 0) + 1);
      room.status = newStatus;
      saveMemoryRoom(room, newGameState, results, roomData.activeVoteKick, roomData.chatMessages, nextUpdatedAt);

      await safeDbQuery(
        'UPDATE gh_rooms SET game_state_json = ?, game_results_json = ?, status = ?, updated_at = ? WHERE code = ?',
        [JSON.stringify(newGameState), resultsJson, newStatus, nextUpdatedAt, code]
      );

      return NextResponse.json({ success: true, gameState: newGameState, results });
    }

    // 4b. SKILL ACTION
    if (action === 'skill') {
      const { gameState: newGameState, results } = processPanjatAction(room, gameState, playerId, {
        type: 'skill',
        skill: body.skill,
      });
      const resultsJson = results ? JSON.stringify(results) : null;
      const newStatus = results ? 'finished' : 'in-game';
      const nextUpdatedAt = Math.max(now, (roomData.dbUpdatedAt || 0) + 1);
      room.status = newStatus;
      saveMemoryRoom(room, newGameState, results, roomData.activeVoteKick, roomData.chatMessages, nextUpdatedAt);

      await safeDbQuery(
        'UPDATE gh_rooms SET game_state_json = ?, game_results_json = ?, status = ?, updated_at = ? WHERE code = ?',
        [JSON.stringify(newGameState), resultsJson, newStatus, nextUpdatedAt, code]
      );

      return NextResponse.json({ success: true, gameState: newGameState, results });
    }

    // 4c. RESTART ACTION
    if (action === 'restart') {
      room.status = 'lobby';
      room.players.forEach((p) => {
        p.isReady = p.isHost || Boolean(p.isBot);
      });
      const nextUpdatedAt = Math.max(now, (roomData.dbUpdatedAt || 0) + 1);
      roomData.gameState = null;
      roomData.gameResults = null;
      roomData.activeVoteKick = null;
      roomData.chatMessages = [];
      saveMemoryRoom(room, null, null, null, [], nextUpdatedAt);

      await Promise.all([
        safeDbQuery(
          'UPDATE gh_rooms SET status = "lobby", game_state_json = NULL, game_results_json = NULL, updated_at = ? WHERE code = ?',
          [nextUpdatedAt, code]
        ),
        safeDbQuery('UPDATE gh_players SET is_ready = (is_host OR id LIKE "bot_%") WHERE room_code = ?', [code]),
        safeDbQuery('DELETE FROM gh_vote_kicks WHERE room_code = ?', [code]),
        safeDbQuery('DELETE FROM gh_chats WHERE room_code = ?', [code]),
      ]);
      return NextResponse.json({ success: true, room });
    }

    // 5. EMOTE ACTION
    if (action === 'emote') {
      const rateKey = `${code}:${playerId}`;
      const lastEmoteAt = lastEmoteAtMap.get(rateKey) || 0;
      if (now - lastEmoteAt < EMOTE_COOLDOWN_MS) {
        return NextResponse.json(
          { success: false, error: 'Tunggu sebentar sebelum mengirim emot lagi.' },
          { status: 429 }
        );
      }
      lastEmoteAtMap.set(rateKey, now);

      const emoteId = body.emoteId;
      const player = room.players.find((p) => p.id === playerId);
      const id = `emote_${now}_${Math.random().toString(36).substring(2, 6)}`;

      if (isUno) {
        const recentEmotes = (roomData.emotes || []).filter((e: any) => now - Number(e.timestamp || 0) < 10000);
        recentEmotes.push({ id, playerId, nickname: player?.nickname || 'Player', emoteId, timestamp: now });
        roomData.emotes = recentEmotes;
        // For UNO emotes, just save to MySQL via gh_emotes
      }

      await safeDbQuery(
        'INSERT INTO gh_emotes (id, room_code, player_id, nickname, emote_id, timestamp) VALUES (?, ?, ?, ?, ?, ?)',
        [id, code, playerId, player?.nickname || 'Player', emoteId, now]
      );

      return NextResponse.json({ success: true });
    }

    // 5b. CHAT ACTION
    if (action === 'chat') {
      const rateKey = `${code}:${playerId}`;
      const lastChatAt = lastChatAtMap.get(rateKey) || 0;
      if (now - lastChatAt < CHAT_COOLDOWN_MS) {
        return NextResponse.json(
          { success: false, error: 'Jangan spam chat! Tunggu 2.5 detik.' },
          { status: 429 }
        );
      }
      lastChatAtMap.set(rateKey, now);

      const player = room.players.find((p) => p.id === playerId);
      if (!player) {
        return NextResponse.json({ success: false, error: 'Player not found.' }, { status: 404 });
      }
      const rawMessage = (body.message || '').trim();
      if (!rawMessage || rawMessage.length > 60) {
        return NextResponse.json({ success: false, error: 'Pesan chat harus antara 1-60 karakter.' }, { status: 400 });
      }

      let color = body.color;
      if (!color && gameState && gameState.players && gameState.players[playerId]) {
        color = gameState.players[playerId].color;
      }

      const chatMessage: ChatMessage = {
        id: `chat_${now}_${Math.random().toString(36).substring(2, 7)}`,
        playerId,
        nickname: player.nickname,
        color,
        avatar: player.avatar,
        message: rawMessage,
        timestamp: now,
      };

      const existingChats = (roomData.chatMessages || []).filter((c) => now - c.timestamp < 15000);
      existingChats.push(chatMessage);
      roomData.chatMessages = existingChats;
      if (isUno) {
        saveMemoryRoom(room, gameState, roomData.gameResults, roomData.activeVoteKick, existingChats);
        // fall through to MySQL insert below
      } else {
        saveMemoryRoom(room, gameState, roomData.gameResults, roomData.activeVoteKick, existingChats);
      }

      await ensureAuxTables();
      await safeDbQuery(
        'INSERT INTO gh_chats (id, room_code, player_id, nickname, color, avatar, message, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [chatMessage.id, code, playerId, player.nickname, color || null, player.avatar, rawMessage, now]
      );

      return NextResponse.json({ success: true, chatMessage });
    }

    // 5c. VOTE KICK START ACTION
    if (action === 'vote_kick_start') {
      if (room.status !== 'in-game') {
        return NextResponse.json({ success: false, error: 'Vote kick hanya bisa dilakukan saat game berjalan.' }, { status: 400 });
      }
      // Only fresh (connected & not AFK) players count towards the quorum
      const freshPlayers = room.players.filter((p) => isPlayerFresh(p, now));
      if (freshPlayers.length < 3) {
        return NextResponse.json({ success: false, error: 'Vote kick membutuhkan lebih dari 2 pemain aktif.' }, { status: 400 });
      }
      if (roomData.activeVoteKick && Date.now() < roomData.activeVoteKick.expiresAt) {
        return NextResponse.json({ success: false, error: 'Vote kick sedang berlangsung.' }, { status: 400 });
      }

      const initiator = room.players.find((p) => p.id === playerId);
      const targetId = body.targetPlayerId;
      const target = room.players.find((p) => p.id === targetId);

      if (!initiator || !target) {
        return NextResponse.json({ success: false, error: 'Pemain tidak ditemukan.' }, { status: 404 });
      }
      if (initiator.id === target.id) {
        return NextResponse.json({ success: false, error: 'Tidak bisa vote kick diri sendiri.' }, { status: 400 });
      }

      const eligibleCount = countEligibleVoters(room.players, targetId, now);
      if (eligibleCount < 1) {
        return NextResponse.json({ success: false, error: 'Tidak ada pemain aktif yang bisa memberikan vote.' }, { status: 400 });
      }
      const requiredVotes = Math.floor(eligibleCount / 2) + 1;
      let targetColor: string | undefined;
      if (gameState && gameState.players && gameState.players[targetId]) {
        targetColor = gameState.players[targetId].color;
      }

      const voteState: VoteKickState = {
        targetPlayerId: target.id,
        targetNickname: target.nickname,
        targetColor,
        initiatedByPlayerId: initiator.id,
        initiatedByNickname: initiator.nickname,
        votes: { [initiator.id]: 'yes' },
        yesCount: 1,
        noCount: 0,
        requiredVotes,
        expiresAt: now + 25000,
      };

      await ensureAuxTables();

      if (voteState.yesCount >= requiredVotes) {
        const updatedState = room.settings.gameId === 'ludo' && gameState
          ? removeLudoPlayer(room, gameState, target.id)
          : room.settings.gameId === 'snake-ladder' && gameState
          ? removeSnakePlayer(room, gameState, target.id)
          : isUno && gameState
          ? removeUnoPlayer(room, gameState, target.id)
          : isMonopoly && gameState
          ? removeMonopolyPlayer(room, gameState, target.id)
          : gameState;
        room.players = room.players.filter((p) => p.id !== target.id);
        const nextUpdatedAt = Math.max(now, (roomData.dbUpdatedAt || 0) + 1);
        roomData.gameState = updatedState;
        roomData.activeVoteKick = null;
        saveMemoryRoom(room, updatedState, roomData.gameResults, null, roomData.chatMessages, nextUpdatedAt);
        await Promise.all([
          safeDbQuery('DELETE FROM gh_players WHERE id = ? AND room_code = ?', [target.id, code]),
          safeDbQuery('DELETE FROM gh_vote_kicks WHERE room_code = ?', [code]),
          updatedState
            ? safeDbQuery('UPDATE gh_rooms SET game_state_json = ?, updated_at = ? WHERE code = ?', [JSON.stringify(updatedState), nextUpdatedAt, code])
            : safeDbQuery('UPDATE gh_rooms SET updated_at = ? WHERE code = ?', [nextUpdatedAt, code]),
        ]);
        return NextResponse.json({
          success: true,
          kicked: true,
          room,
          gameState: isUno ? sanitizeUnoForClient(updatedState, playerId) : updatedState,
        });
      }

      roomData.activeVoteKick = voteState;
      if (isUno) {
        saveMemoryRoom(room, gameState, roomData.gameResults, voteState);
        // fall through to MySQL persist
      } else {
        saveMemoryRoom(room, gameState, roomData.gameResults, voteState);
      }
      await safeDbQuery(
        `INSERT INTO gh_vote_kicks (room_code, data_json, updated_at) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE data_json = VALUES(data_json), updated_at = VALUES(updated_at)`,
        [code, JSON.stringify(voteState), now]
      );
      return NextResponse.json({ success: true, voteKick: voteState });
    }

    // 5d. VOTE KICK VOTE ACTION
    if (action === 'vote_kick_vote') {
      const activeVote = roomData.activeVoteKick;
      if (!activeVote || Date.now() > activeVote.expiresAt) {
        return NextResponse.json({ success: false, error: 'Tidak ada vote kick aktif.' }, { status: 400 });
      }
      if (playerId === activeVote.targetPlayerId) {
        return NextResponse.json({ success: false, error: 'Target tidak bisa memberi vote.' }, { status: 400 });
      }
      const targetId = activeVote.targetPlayerId;

      // Target left the room: cancel the vote
      if (!room.players.some((p) => p.id === targetId)) {
        roomData.activeVoteKick = null;
        saveMemoryRoom(room, gameState, roomData.gameResults, null);
        await safeDbQuery('DELETE FROM gh_vote_kicks WHERE room_code = ?', [code]);
        return NextResponse.json({ success: true, kicked: false, voteKick: null });
      }

      const vote = body.vote === 'no' ? 'no' : 'yes';
      activeVote.votes[playerId] = vote;

      // Recompute the quorum from players that are still fresh (connected /
      // not AFK) and drop votes from players that went offline mid-vote.
      const eligibleCount = countEligibleVoters(room.players, targetId, now);
      activeVote.requiredVotes = Math.floor(eligibleCount / 2) + 1;
      const freshIds = new Set(
        room.players.filter((p) => isPlayerFresh(p, now)).map((p) => p.id)
      );
      for (const voterId of Object.keys(activeVote.votes)) {
        if (!freshIds.has(voterId) || voterId === targetId) {
          delete activeVote.votes[voterId];
        }
      }

      let yesCount = 0;
      let noCount = 0;
      Object.values(activeVote.votes).forEach((v) => {
        if (v === 'yes') yesCount++;
        if (v === 'no') noCount++;
      });
      activeVote.yesCount = yesCount;
      activeVote.noCount = noCount;

      await ensureAuxTables();

      if (yesCount >= activeVote.requiredVotes) {
        const updatedState = room.settings.gameId === 'ludo' && gameState
          ? removeLudoPlayer(room, gameState, targetId)
          : room.settings.gameId === 'snake-ladder' && gameState
          ? removeSnakePlayer(room, gameState, targetId)
          : isUno && gameState
          ? removeUnoPlayer(room, gameState, targetId)
          : isMonopoly && gameState
          ? removeMonopolyPlayer(room, gameState, targetId)
          : gameState;
        room.players = room.players.filter((p) => p.id !== targetId);
        const remainingHumansAfterKick = room.players.filter(
          (p) => !p.isBot && !String(p.id).startsWith('bot_')
        );

        if (remainingHumansAfterKick.length === 0) {
          room.players = [];
          deleteMemoryRoom(code, room.id);
          await Promise.all([
            safeDbQuery('DELETE FROM gh_rooms WHERE code = ?', [code]),
            safeDbQuery('DELETE FROM gh_players WHERE room_code = ?', [code]),
            safeDbQuery('DELETE FROM gh_emotes WHERE room_code = ?', [code]),
            safeDbQuery('DELETE FROM gh_chats WHERE room_code = ?', [code]),
            safeDbQuery('DELETE FROM gh_vote_kicks WHERE room_code = ?', [code]),
          ]);
          return NextResponse.json({
            success: true,
            kicked: true,
            room,
            deleted: true,
            gameState: isUno ? sanitizeUnoForClient(updatedState, playerId) : updatedState,
          });
        }

        if (room.hostId === targetId) {
          const nextHumanHost = remainingHumansAfterKick[0];
          room.players.forEach((p) => {
            p.isHost = p.id === nextHumanHost.id;
          });
          room.hostId = nextHumanHost.id;
          nextHumanHost.isReady = true;
        }

        const nextUpdatedAt = Math.max(now, (roomData.dbUpdatedAt || 0) + 1);
        roomData.gameState = updatedState;
        roomData.activeVoteKick = null;
        saveMemoryRoom(room, updatedState, roomData.gameResults, null, roomData.chatMessages, nextUpdatedAt);
        await Promise.all([
          safeDbQuery('DELETE FROM gh_players WHERE id = ? AND room_code = ?', [targetId, code]),
          safeDbQuery('UPDATE gh_players SET is_host = 1, is_ready = 1 WHERE id = ? AND room_code = ?', [room.hostId, code]),
          safeDbQuery('DELETE FROM gh_vote_kicks WHERE room_code = ?', [code]),
          updatedState
            ? safeDbQuery('UPDATE gh_rooms SET host_id = ?, game_state_json = ?, updated_at = ? WHERE code = ?', [room.hostId, JSON.stringify(updatedState), nextUpdatedAt, code])
            : safeDbQuery('UPDATE gh_rooms SET host_id = ?, updated_at = ? WHERE code = ?', [room.hostId, nextUpdatedAt, code]),
        ]);
        return NextResponse.json({
          success: true,
          kicked: true,
          room,
          gameState: isUno ? sanitizeUnoForClient(updatedState, playerId) : updatedState,
        });
      }

      const maxPossibleYes = eligibleCount - noCount;
      if (maxPossibleYes < activeVote.requiredVotes) {
        roomData.activeVoteKick = null;
        if (isUno) {
          saveMemoryRoom(room, gameState, roomData.gameResults, null);
        } else {
          saveMemoryRoom(room, gameState, roomData.gameResults, null);
        }
        await safeDbQuery('DELETE FROM gh_vote_kicks WHERE room_code = ?', [code]);
        return NextResponse.json({ success: true, kicked: false, voteKick: null });
      }

      roomData.activeVoteKick = activeVote;
      saveMemoryRoom(room, gameState, roomData.gameResults, activeVote);
      await safeDbQuery(
        `INSERT INTO gh_vote_kicks (room_code, data_json, updated_at) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE data_json = VALUES(data_json), updated_at = VALUES(updated_at)`,
        [code, JSON.stringify(activeVote), now]
      );
      return NextResponse.json({ success: true, voteKick: activeVote });
    }

    // 6. LEAVE ACTION
    if (action === 'leave') {
      room.players = room.players.filter((p) => p.id !== playerId);
      const remainingHumans = room.players.filter(
        (p) => !p.isBot && !String(p.id).startsWith('bot_')
      );

      // Delete the room completely if empty or if only AI bots remain
      if (room.players.length === 0 || remainingHumans.length === 0) {
        room.players = [];
        deleteMemoryRoom(code, room.id);
        await Promise.all([
          safeDbQuery('DELETE FROM gh_rooms WHERE code = ?', [code]),
          safeDbQuery('DELETE FROM gh_players WHERE room_code = ?', [code]),
          safeDbQuery('DELETE FROM gh_emotes WHERE room_code = ?', [code]),
          safeDbQuery('DELETE FROM gh_chats WHERE room_code = ?', [code]),
          safeDbQuery('DELETE FROM gh_vote_kicks WHERE room_code = ?', [code]),
        ]);
      } else {
        if (room.hostId === playerId || !remainingHumans.some((p) => p.id === room.hostId)) {
          const nextHuman = remainingHumans[0];
          room.players.forEach((p) => {
            p.isHost = p.id === nextHuman.id;
          });
          room.hostId = nextHuman.id;
          nextHuman.isHost = true;
          nextHuman.isReady = true;
        }
        const nextUpdatedAt = Math.max(now, (roomData.dbUpdatedAt || 0) + 1);
        const nextGameState = isUno && gameState ? removeUnoPlayer(room, gameState, playerId) : gameState;
        roomData.gameState = nextGameState;
        saveMemoryRoom(room, nextGameState, roomData.gameResults, roomData.activeVoteKick, roomData.chatMessages, nextUpdatedAt);
        await Promise.all([
          safeDbQuery('DELETE FROM gh_players WHERE id = ? AND room_code = ?', [playerId, code]),
          safeDbQuery('UPDATE gh_players SET is_host = (id = ?), is_ready = IF(id = ?, 1, is_ready) WHERE room_code = ?', [room.hostId, room.hostId, code]),
          nextGameState
            ? safeDbQuery('UPDATE gh_rooms SET host_id = ?, game_state_json = ?, updated_at = ? WHERE code = ?', [room.hostId, JSON.stringify(nextGameState), nextUpdatedAt, code])
            : safeDbQuery('UPDATE gh_rooms SET host_id = ?, updated_at = ? WHERE code = ?', [room.hostId, nextUpdatedAt, code]),
        ]);
      }

      return NextResponse.json({ success: true, room });
    }

    return NextResponse.json({ success: false, error: 'Unknown action.' }, { status: 400 });
  } catch (error: any) {
    console.error('[API action error]:', error);
    return NextResponse.json({ success: false, error: error.message || 'Action failed.' }, { status: 500 });
  }
}
