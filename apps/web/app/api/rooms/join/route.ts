import { NextResponse } from 'next/server';
import { safeDbQuery, withConnection } from '../../../../lib/db';
import { getRoomByCode, addPlayerToMemoryRoom, saveMemoryRoom, RoomEntry } from '../../../../lib/room-service';
import { sanitizeUnoForClient } from '../../../../lib/game-runner';
import { broadcastLobbyEvent } from '../../../../lib/lobby-realtime';
import { AvatarId, Player, assignUniqueAvatarInRoom, normalizeAvatarId } from '../../../../shared';

export const dynamic = 'force-dynamic';
export const preferredRegion = 'sin1';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawCode = (body.code || body.roomCode || '')?.toString().trim().toUpperCase();
    const cleanCode = rawCode.replace(/[^A-Za-z0-9]/g, '');
    const nickname = (body.nickname || 'Player').trim();
    const avatar: AvatarId = body.avatar || 'budi';

    if (!cleanCode) {
      return NextResponse.json({ success: false, error: 'Room code is required.' }, { status: 400 });
    }

    if (!nickname || nickname.length < 2) {
      return NextResponse.json({ success: false, error: 'Nickname must be at least 2 characters.' }, { status: 400 });
    }

    // Try finding by clean code first, then raw code
    let roomData: RoomEntry | null = null;
    try {
      roomData = await getRoomByCode(cleanCode, { includeAux: false, throwOnDbError: true });
      if (!roomData && cleanCode !== rawCode) {
        roomData = await getRoomByCode(rawCode, { includeAux: false, throwOnDbError: true });
      }
    } catch (dbErr: any) {
      console.error('[API join DB error]:', dbErr?.code || dbErr?.message || dbErr);
      return NextResponse.json(
        {
          success: false,
          error: `Koneksi database sedang sibuk (${dbErr?.code || 'DB_ERROR'}). Silakan klik Join lagi.`,
        },
        { status: 503 }
      );
    }

    if (!roomData) {
      return NextResponse.json(
        { success: false, error: `Room ${cleanCode} not found. Please check the code.` },
        { status: 404 }
      );
    }

    const { room } = roomData;
    const now = Date.now();

    // 1. Check if this exact player is already in room (reconnection)
    if (body.playerId) {
      const existingPlayer = room.players.find((p) => p.id === body.playerId);
      if (existingPlayer) {
        const { assignedAvatar, reassignedBots } = assignUniqueAvatarInRoom(
          room.players,
          avatar || existingPlayer.avatar,
          existingPlayer.id
        );
        existingPlayer.avatar = assignedAvatar;
        existingPlayer.isConnected = true;
        const nextUpdatedAt = Math.max(now, (roomData.dbUpdatedAt || 0) + 1);
        saveMemoryRoom(room, roomData.gameState, roomData.gameResults, roomData.activeVoteKick, roomData.chatMessages, nextUpdatedAt);

        await Promise.all([
          safeDbQuery(
            'UPDATE gh_players SET avatar = ?, is_connected = 1, last_seen_at = ? WHERE id = ?',
            [assignedAvatar, now, existingPlayer.id]
          ),
          ...reassignedBots.map((b) =>
            safeDbQuery('UPDATE gh_players SET avatar = ? WHERE id = ? AND room_code = ?', [b.avatar, b.id, room.code])
          ),
        ]);

        return NextResponse.json({
          success: true,
          room,
          playerId: existingPlayer.id,
          assignedAvatar,
          gameState: room.settings.gameId === 'uno' ? sanitizeUnoForClient(roomData.gameState, existingPlayer.id) : undefined,
        });
      }
    }

    // 1b. Reconnect by unchanged nickname: the seat went offline (page
    // refresh / disconnect) but the game is still running. Let the player
    // take their old seat back instead of being blocked by "game started".
    const RECONNECT_STALE_MS = 30_000;
    const normalizedNickname = nickname.trim().toLowerCase();
    const staleSeat = room.players.find((p) => {
      const isBot = (p as any).isBot || String(p.id).startsWith('bot_');
      if (isBot) return false;
      if (p.nickname.trim().toLowerCase() !== normalizedNickname) return false;
      const lastSeen = Number((p as any).lastSeenAt || p.joinedAt || 0);
      return p.isConnected === false || now - lastSeen > RECONNECT_STALE_MS;
    });
    if (staleSeat) {
      const { assignedAvatar, reassignedBots } = assignUniqueAvatarInRoom(
        room.players,
        avatar || staleSeat.avatar,
        staleSeat.id
      );
      staleSeat.avatar = assignedAvatar;
      staleSeat.isConnected = true;
      const nextUpdatedAt = Math.max(now, (roomData.dbUpdatedAt || 0) + 1);
      saveMemoryRoom(room, roomData.gameState, roomData.gameResults, roomData.activeVoteKick, roomData.chatMessages, nextUpdatedAt);

      await Promise.all([
        safeDbQuery(
          'UPDATE gh_players SET avatar = ?, is_connected = 1, last_seen_at = ? WHERE id = ?',
          [assignedAvatar, now, staleSeat.id]
        ),
        ...reassignedBots.map((b) =>
          safeDbQuery('UPDATE gh_players SET avatar = ? WHERE id = ? AND room_code = ?', [b.avatar, b.id, room.code])
        ),
      ]);

      return NextResponse.json({
        success: true,
        room,
        playerId: staleSeat.id,
        assignedAvatar,
        gameState: room.settings.gameId === 'uno' ? sanitizeUnoForClient(roomData.gameState, staleSeat.id) : undefined,
      });
    }

    // 2. If new player and game is already in progress/finished, block joining
    if (room.status !== 'lobby') {
      return NextResponse.json({ success: false, error: 'Game has already started in this room.' }, { status: 400 });
    }

    // 3. Check capacity and bot replacement
    const isSixPlayerGame = room.settings.gameId === 'impostor-desa' || room.settings.gameId === 'hidden-team';
    const maxCapacity = isSixPlayerGame
      ? 6
      : room.settings.gameId === 'uno'
      ? Math.min(10, Math.max(4, room.settings.maxPlayers || 6))
      : (room.settings.maxPlayers || 4);

    const botIndex = room.players.findIndex((p) => (p as any).is_bot || p.isBot);
    if (room.players.length >= maxCapacity && botIndex < 0) {
      return NextResponse.json({
        success: false,
        error: isSixPlayerGame
          ? `Room sudah penuh (maksimal 6 pemain untuk ${room.settings.gameId === 'hidden-team' ? 'Hidden Team' : 'Impostor Desa'}).`
          : 'Room is already full.',
      }, { status: 400 });
    }

    if (room.players.length >= maxCapacity && botIndex >= 0) {
      const botPlayer = room.players[botIndex];
      room.players.splice(botIndex, 1);
      await safeDbQuery('DELETE FROM gh_players WHERE id = ?', [botPlayer.id]);
    }

    // 4. Nickname deduplication (e.g. "Player (2)")
    let finalNickname = nickname;
    let suffix = 2;
    const existingNicknames = room.players.map((p) => p.nickname.toLowerCase());
    while (existingNicknames.includes(finalNickname.toLowerCase())) {
      finalNickname = `${nickname} (${suffix})`;
      suffix++;
    }

    // 5. Generate player with strictly unique avatar and add to room
    const newPlayerId = body.playerId || `p_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const { assignedAvatar, reassignedBots } = assignUniqueAvatarInRoom(room.players, avatar, newPlayerId);
    const newPlayer: Player = {
      id: newPlayerId,
      socketId: newPlayerId,
      nickname: finalNickname,
      avatar: normalizeAvatarId(assignedAvatar),
      isHost: room.players.length === 0,
      isReady: room.players.length === 0,
      isConnected: true,
      joinedAt: now,
    };

    const nextUpdatedAt = Math.max(now, (roomData.dbUpdatedAt || 0) + 1);
    const baseUpdatedRoom: typeof room = {
      ...room,
      players: [...room.players.filter((p) => p.id !== newPlayerId), newPlayer],
      hostId: room.players.length === 0 ? newPlayerId : room.hostId,
    };
    const updatedRoom = addPlayerToMemoryRoom(room.code, newPlayer) || baseUpdatedRoom;
    saveMemoryRoom(
      updatedRoom,
      roomData.gameState,
      roomData.gameResults,
      roomData.activeVoteKick,
      roomData.chatMessages,
      nextUpdatedAt
    );

    let savedNewPlayer = false;
    try {
      await withConnection(async (conn) => {
        await conn.query(
          `INSERT INTO gh_players 
            (id, room_code, nickname, avatar, is_host, is_ready, is_connected, last_seen_at, joined_at)
           VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
           ON DUPLICATE KEY UPDATE
            room_code = VALUES(room_code),
            nickname = VALUES(nickname),
            avatar = VALUES(avatar),
            is_host = VALUES(is_host),
            is_ready = VALUES(is_ready),
            is_connected = 1,
            last_seen_at = VALUES(last_seen_at),
            joined_at = VALUES(joined_at)`,
          [newPlayerId, room.code, finalNickname, newPlayer.avatar, newPlayer.isHost ? 1 : 0, newPlayer.isReady ? 1 : 0, now, now]
        );
        for (const bot of reassignedBots) {
          await conn.query('UPDATE gh_players SET avatar = ? WHERE id = ? AND room_code = ?', [bot.avatar, bot.id, room.code]);
        }
        await conn.query(
          `UPDATE gh_rooms SET updated_at = ? WHERE code = ?`,
          [nextUpdatedAt, room.code]
        );
      });
      savedNewPlayer = true;
    } catch (dbErr: any) {
      console.error('[API join room DB error]:', dbErr?.code || dbErr?.message || dbErr);
      if (process.env.VERCEL) {
        return NextResponse.json(
          { success: false, error: `Gagal menyimpan data pemain ke database (${dbErr?.code || 'DB_ERROR'}). Silakan coba lagi.` },
          { status: 503 }
        );
      }
    }

    // Broadcast updated player count to dashboard Room List
    const hostPlayer = updatedRoom.players.find((p) => p.isHost || p.id === updatedRoom.hostId);
    void broadcastLobbyEvent('room:updated', {
      code: updatedRoom.code,
      name: updatedRoom.settings.name,
      gameId: updatedRoom.settings.gameId,
      gameMode: updatedRoom.settings.gameMode,
      maxPlayers: updatedRoom.settings.maxPlayers,
      playerCount: updatedRoom.players.length,
      hostNickname: hostPlayer?.nickname || null,
      createdAt: updatedRoom.createdAt,
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      room: updatedRoom,
      playerId: newPlayerId,
      assignedAvatar: newPlayer.avatar,
      u: nextUpdatedAt,
    });
  } catch (err: any) {
    console.error('[API /api/rooms/join error]:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to join room' },
      { status: 500 }
    );
  }
}
