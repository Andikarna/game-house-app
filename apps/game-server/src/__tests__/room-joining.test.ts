import { describe, it } from 'node:test';
import assert from 'node:assert';
import { Server as SocketIOServer } from 'socket.io';
import http from 'http';
import { RoomManager } from '../rooms/RoomManager';

describe('Room Lifecycle & Joining Verification', () => {
  const server = http.createServer();
  const io = new SocketIOServer(server);
  const roomManager = new RoomManager(io);

  it('creates room and allows joining by exact 5-digit code', () => {
    const room = roomManager.createRoom(
      'socket_host_1',
      { nickname: 'HostPlayer', avatar: 'budi' },
      {
        name: 'Test Room',
        gameId: 'ludo',
        gameMode: 'classic',
        maxPlayers: 4,
        durationSeconds: 180,
        isPrivate: false,
      }
    );

    assert.ok(room.code, 'Room code should exist');
    assert.strictEqual(room.code.length, 5, 'Room code should be 5 digits');

    // Join by exact code
    const joinResult = roomManager.joinRoom(
      'socket_p2',
      room.code,
      { nickname: 'PlayerTwo', avatar: 'siti' }
    );

    assert.strictEqual(joinResult.success, true, 'Player 2 should join successfully');
    assert.strictEqual(room.players.size, 2, 'Room should now have 2 players');
  });

  it('allows joining room with whitespace or lowercase input', () => {
    const room = roomManager.createRoom(
      'socket_host_2',
      { nickname: 'HostTwo', avatar: 'rara' },
      {
        name: 'Test Space Room',
        gameId: 'hidden-team',
        gameMode: 'hidden-team-standard',
        maxPlayers: 6,
        durationSeconds: 600,
        isPrivate: false,
      }
    );

    // Join with spaces e.g. " 12345 "
    const joinWithSpace = roomManager.joinRoom(
      'socket_p3',
      `  ${room.code}  `,
      { nickname: 'PlayerThree', avatar: 'agus' }
    );
    assert.strictEqual(joinWithSpace.success, true, 'Should join with whitespace trimmed');

    // Join with prefix e.g. "GH12345"
    const joinWithPrefix = roomManager.joinRoom(
      'socket_p4',
      `GH${room.code}`,
      { nickname: 'PlayerFour', avatar: 'dewi' }
    );
    assert.strictEqual(joinWithPrefix.success, true, 'Should join with GH prefix stripped');
  });

  it('returns clean error when room code does not exist', () => {
    const fakeCode = '99999';
    const result = roomManager.joinRoom(
      'socket_fake',
      fakeCode,
      { nickname: 'Nobody', avatar: 'budi' }
    );

    assert.strictEqual(result.success, false);
    assert.ok(result.error?.includes('not found'), 'Error should state room not found');
  });

  it('handles rejoining if player already exists in room', () => {
    const room = roomManager.createRoom(
      'socket_host_3',
      { nickname: 'HostThree', avatar: 'budi', playerId: 'p_fixed_host' },
      {
        name: 'Test Rejoin',
        gameId: 'ludo',
        gameMode: 'classic',
        maxPlayers: 4,
        durationSeconds: 180,
        isPrivate: false,
      }
    );

    // Rejoin with same playerId
    const rejoin = roomManager.joinRoom(
      'socket_new_connection',
      room.code,
      { nickname: 'HostThree', avatar: 'budi', playerId: 'p_fixed_host' }
    );

    assert.strictEqual(rejoin.success, true);
    assert.strictEqual(rejoin.player?.id, 'p_fixed_host');
    assert.strictEqual(room.players.size, 1, 'Player count should remain 1 on rejoin');
  });

  it('enforces strictly unique character avatars for all humans and bots entering any room', () => {
    const room = roomManager.createRoom(
      'socket_uniq_1',
      { nickname: 'HostUniq', avatar: 'budi' },
      {
        name: 'Unique Char Room',
        gameId: 'monopoli',
        gameMode: 'monopoli-klasik',
        maxPlayers: 6,
        durationSeconds: 1800,
        isPrivate: false,
      }
    );

    // 3 more humans all try entering with 'budi'
    const j2 = roomManager.joinRoom('socket_uniq_2', room.code, { nickname: 'P2', avatar: 'budi' });
    const j3 = roomManager.joinRoom('socket_uniq_3', room.code, { nickname: 'P3', avatar: 'budi' });
    const j4 = roomManager.joinRoom('socket_uniq_4', room.code, { nickname: 'P4', avatar: 'climber-red' as any });
    assert.strictEqual(j2.success, true);
    assert.strictEqual(j3.success, true);
    assert.strictEqual(j4.success, true);

    // Fill remaining 2 slots with bots
    room.fillBots();
    const allAvatars = Array.from(room.players.values()).map((p) => p.avatar);
    assert.strictEqual(room.players.size, 6);
    assert.strictEqual(new Set(allAvatars).size, 6, 'Every player & bot must have a unique character avatar');

    // Switching P2's avatar to host's 'budi' must be rejected cleanly
    const badSwitch = room.updatePlayerAvatar(j2.player!.id, 'budi');
    assert.strictEqual(badSwitch.success, false);

    // Switching P2's avatar to a free character succeeds
    const goodSwitch = room.updatePlayerAvatar(j2.player!.id, 'luna');
    assert.strictEqual(goodSwitch.success, true);
    const avatarsAfterSwitch = Array.from(room.players.values()).map((p) => p.avatar);
    assert.strictEqual(new Set(avatarsAfterSwitch).size, 6);
  });

  it('clears remaining bots and hides room from listPublicRooms when last human leaves', () => {
    const room = roomManager.createRoom(
      'socket_bot_leave_host',
      { nickname: 'HumanHost', avatar: 'budi' },
      {
        name: 'Bot Cleanup Room',
        gameId: 'uno',
        gameMode: 'uno-classic',
        maxPlayers: 4,
        durationSeconds: 480,
        isPrivate: false,
      }
    );

    room.fillBots(4);
    assert.strictEqual(room.players.size, 4);
    assert.ok(roomManager.listPublicRooms().some((r) => r.code === room.code));

    const hostId = room.hostId;
    const removal = room.removePlayer(hostId);
    assert.strictEqual(removal.roomEmpty, true, 'Room must become empty when last human leaves');
    assert.strictEqual(removal.newHostId, undefined, 'A bot must never be promoted to host');
    assert.strictEqual(room.players.size, 0, 'Remaining bots must be cleared when last human leaves');
    assert.strictEqual(
      roomManager.listPublicRooms().some((r) => r.code === room.code),
      false,
      'Bot-only / empty room must never appear in listPublicRooms'
    );
    roomManager.deleteRoom(room.id);
  });

  it('migrates host only to another human player when host leaves a room with bots', () => {
    const room = roomManager.createRoom(
      'socket_human_host_1',
      { nickname: 'HostOne', avatar: 'budi', playerId: 'p_host_1' },
      {
        name: 'Host Migration Room',
        gameId: 'uno',
        gameMode: 'uno-classic',
        maxPlayers: 4,
        durationSeconds: 480,
        isPrivate: false,
      }
    );

    // Add 2 bots BEFORE the 2nd human joins so bots sit earlier in the players map
    room.addBot();
    room.addBot();
    const joinHuman2 = roomManager.joinRoom('socket_human_2', room.code, {
      nickname: 'HumanTwo',
      avatar: 'luna',
      playerId: 'p_human_2',
    });
    assert.strictEqual(joinHuman2.success, true);

    const removal = room.removePlayer('p_host_1');
    assert.strictEqual(removal.roomEmpty, false);
    assert.strictEqual(removal.newHostId, 'p_human_2', 'Host must migrate to HumanTwo, not a bot');
    assert.strictEqual(room.hostId, 'p_human_2');

    const listed = roomManager.listPublicRooms().find((r) => r.code === room.code);
    assert.ok(listed, 'Room with remaining human should still appear in public list');
    assert.strictEqual(listed!.hostNickname, 'HumanTwo');
    roomManager.deleteRoom(room.id);
  });
});
