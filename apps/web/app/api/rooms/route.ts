import { NextResponse } from 'next/server';
import { ensureTables, safeDbQuery } from '../../../lib/db';
import { listMemoryLobbyRooms } from '../../../lib/room-service';
import { AvatarId, GameId, PublicRoomSummary, RoomStatus, getEffectiveMaxPlayers, normalizeAvatarId } from '../../../shared';

export const dynamic = 'force-dynamic';
export const preferredRegion = 'sin1';

/**
 * GET /api/rooms
 * Lists active, joinable (public, lobby-status, non-empty) rooms across:
 *   1) MySQL database
 *   2) Standalone Node.js Socket.IO game-server (if configured)
 *   3) In-memory Next.js room store (fallback for local dev without MySQL)
 */
export async function GET() {
  const rooms: PublicRoomSummary[] = [];
  const seenCodes = new Set<string>();

  const STALE_MS = 10 * 60 * 1000; // 10 minutes
  const now = Date.now();
  const staleCutoff = now - STALE_MS;
  const heartbeatCutoff = now - STALE_MS;

  // 1. MySQL list of public lobby rooms + player avatar previews
  try {
    await ensureTables();
    const [rows] = await safeDbQuery<any[]>(
      `SELECT
         r.code,
         r.name,
         r.game_id    AS gameId,
         r.game_mode  AS gameMode,
         r.status     AS status,
         r.max_players AS maxPlayers,
         r.created_at AS createdAt,
         r.updated_at AS updatedAt,
         (SELECT COUNT(*) FROM gh_players p
            WHERE p.room_code = r.code) AS playerCount,
         COALESCE(
           (SELECT p2.nickname FROM gh_players p2
              WHERE p2.room_code = r.code AND p2.is_host = 1 AND p2.id NOT LIKE 'bot\\_%' LIMIT 1),
           (SELECT p2b.nickname FROM gh_players p2b
              WHERE p2b.room_code = r.code AND p2b.id NOT LIKE 'bot\\_%' ORDER BY p2b.joined_at ASC LIMIT 1)
         ) AS hostNickname
       FROM gh_rooms r
       WHERE r.status = 'lobby'
         AND r.is_private = 0
         AND EXISTS (
           SELECT 1 FROM gh_players p3
           WHERE p3.room_code = r.code
             AND p3.id NOT LIKE 'bot\\_%'
         )
         AND (
               r.updated_at > ?
               OR EXISTS (
                 SELECT 1 FROM gh_players p4
                 WHERE p4.room_code = r.code
                   AND p4.id NOT LIKE 'bot\\_%'
                   AND p4.last_seen_at > ?
               )
             )
       ORDER BY r.created_at DESC
       LIMIT 30`,
      [staleCutoff, heartbeatCutoff]
    );

    if (Array.isArray(rows) && rows.length > 0) {
      const codes = rows.map((r) => String(r.code));
      const placeholders = codes.map(() => '?').join(',');
      const [playerRows] = await safeDbQuery<any[]>(
        `SELECT id, room_code, nickname, avatar, is_host
         FROM gh_players
         WHERE room_code IN (${placeholders})
         ORDER BY joined_at ASC`,
        codes
      );

      const playersByRoom = new Map<string, PublicRoomSummary['playersPreview']>();
      const humanCountByRoom = new Map<string, number>();
      if (Array.isArray(playerRows)) {
        for (const p of playerRows) {
          const rCode = String(p.room_code);
          const isBotPlayer = String(p.id || '').startsWith('bot_');
          if (!isBotPlayer) {
            humanCountByRoom.set(rCode, (humanCountByRoom.get(rCode) || 0) + 1);
          }
          const list = playersByRoom.get(rCode) || [];
          if (list.length < 5) {
            list.push({
              nickname: String(p.nickname || 'Player'),
              avatar: normalizeAvatarId(p.avatar) as AvatarId,
              isHost: Boolean(p.is_host),
              isBot: isBotPlayer,
            });
            playersByRoom.set(rCode, list);
          }
        }
      }

      for (const r of rows) {
        const playerCount = Number(r.playerCount || 0);
        const code = String(r.code);
        const humanCount = humanCountByRoom.get(code) ?? 0;
        if (playerCount <= 0 || humanCount <= 0) continue;
        seenCodes.add(code);
        rooms.push({
          code,
          name: String(r.name || `Room ${code}`),
          gameId: r.gameId as GameId,
          gameMode: String(r.gameMode || 'classic'),
          status: (r.status || 'lobby') as RoomStatus,
          maxPlayers: getEffectiveMaxPlayers(r.gameId, Number(r.maxPlayers)),
          playerCount,
          hostNickname: r.hostNickname ? String(r.hostNickname) : null,
          playersPreview: playersByRoom.get(code) || [],
          createdAt: Number(r.createdAt || 0),
        });
      }
    }
  } catch (err: any) {
    console.warn('[API /api/rooms] DB listing failed:', err?.code || err?.message || err);
  }

  // 2. Standalone game-server (if configured explicitly)
  const configuredGameServerUrl =
    process.env.GAME_SERVER_URL || process.env.NEXT_PUBLIC_GAME_SERVER_URL;
  if (configuredGameServerUrl) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1200);
      const resp = await fetch(`${configuredGameServerUrl}/api/rooms`, {
        signal: controller.signal,
        cache: 'no-store',
      });
      clearTimeout(timeoutId);
      if (resp.ok) {
        const data = await resp.json();
        if (data?.success && Array.isArray(data.rooms)) {
          for (const r of data.rooms as PublicRoomSummary[]) {
            if (!r?.code || seenCodes.has(r.code)) continue;
            if (
              Array.isArray(r.playersPreview) &&
              r.playersPreview.length > 0 &&
              r.playersPreview.every((p) => Boolean(p.isBot))
            ) {
              continue;
            }
            seenCodes.add(r.code);
            rooms.push(r);
          }
        }
      }
    } catch {
      // Standalone server unreachable
    }
  }

  // 3. Merge in-memory lobby rooms (fallback when DB wasn't written or offline dev)
  const PLAYER_ACTIVE_MS = 2 * 60 * 1000;
  const activeCutoff = now - PLAYER_ACTIVE_MS;

  for (const room of listMemoryLobbyRooms()) {
    if (seenCodes.has(room.code)) continue;

    const activePlayers = room.players.filter((p) => {
      if (p.isBot || String(p.id).startsWith('bot_')) return false;
      return Number((p as any).lastSeenAt || p.joinedAt || 0) > activeCutoff;
    });
    if (activePlayers.length === 0) continue;

    seenCodes.add(room.code);
    const maxPlayers = getEffectiveMaxPlayers(
      room.settings.gameId,
      room.settings.maxPlayers
    );
    rooms.push({
      code: room.code,
      name: room.settings.name || `Room ${room.code}`,
      gameId: room.settings.gameId,
      gameMode: room.settings.gameMode,
      status: room.status,
      maxPlayers,
      playerCount: room.players.length,
      hostNickname:
        activePlayers.find((p) => p.isHost)?.nickname ||
        room.players.find((p) => p.isHost)?.nickname ||
        null,
      playersPreview: room.players.slice(0, 5).map((p) => ({
        nickname: p.nickname,
        avatar: normalizeAvatarId(p.avatar) as AvatarId,
        isHost: p.isHost,
        isBot: p.isBot,
      })),
      createdAt: room.createdAt,
    });
  }

  // Fire-and-forget cleanup of abandoned or bot-only lobby rooms
  safeDbQuery(
    `DELETE r FROM gh_rooms r
     WHERE r.status = 'lobby'
       AND (
         NOT EXISTS (
           SELECT 1 FROM gh_players p
           WHERE p.room_code = r.code
             AND p.id NOT LIKE 'bot\\_%'
         )
         OR (
           r.updated_at < ?
           AND NOT EXISTS (
             SELECT 1 FROM gh_players p
             WHERE p.room_code = r.code
               AND p.id NOT LIKE 'bot\\_%'
               AND p.last_seen_at > ?
           )
         )
       )`,
    [staleCutoff, heartbeatCutoff]
  )
    .then(() =>
      safeDbQuery(
        `DELETE p FROM gh_players p
         LEFT JOIN gh_rooms r ON r.code = p.room_code
         WHERE r.code IS NULL`
      )
    )
    .catch(() => {});

  rooms.sort((a, b) => b.createdAt - a.createdAt);

  return NextResponse.json({
    success: true,
    rooms: rooms.slice(0, 30),
    totalRooms: rooms.length,
    updatedAt: Date.now(),
  });
}
