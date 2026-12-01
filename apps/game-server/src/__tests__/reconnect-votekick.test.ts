import test, { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../rooms/Room';
import { Player, RoomSettings } from '@gamehouse/shared';

const dummyIo: any = {
  to: () => ({
    emit: (event: string, payload: any) => {
      if (!dummyIo._emits[event]) dummyIo._emits[event] = [];
      dummyIo._emits[event].push(payload);
    },
  }),
  _emits: {} as Record<string, any[]>,
  _clear: () => {
    dummyIo._emits = {};
  },
};

const createMockPlayer = (id: string, nickname: string, isHost = false): Player => ({
  id,
  socketId: `sock_${id}`,
  nickname,
  avatar: 'budi',
  isHost,
  isReady: true,
  isConnected: true,
  score: 0,
  lastActiveAt: Date.now(),
});

const createRoom = (players: Player[]): Room => {
  const settings: RoomSettings = {
    name: 'Reconnect Test Room',
    gameId: 'ludo',
    gameMode: 'classic',
    maxPlayers: 6,
    durationSeconds: 180,
    isPrivate: false,
  };
  const [host, ...others] = players;
  const room = new Room('room_r', '54321', host, settings, dummyIo);
  others.forEach((p) => room.addPlayer(p));
  return room;
};

describe('Reconnect & Vote Kick (disconnect / AFK)', () => {
  it('should keep a disconnected player seated during the grace period (in-game)', () => {
    dummyIo._clear();
    const room = createRoom([
      createMockPlayer('p1', 'Host', true),
      createMockPlayer('p2', 'Budi'),
      createMockPlayer('p3', 'Citra'),
    ]);
    room.startGame();

    room.markPlayerDisconnected('p2');

    // Seat is still there, only flagged offline
    const seated = room.players.get('p2');
    assert.ok(seated, 'disconnected player keeps the seat');
    assert.equal(seated.isConnected, false);
    assert.equal(room.players.size, 3);

    room.cleanup();
  });

  it('should let a disconnected player rejoin mid-game with the same playerId', () => {
    dummyIo._clear();
    const room = createRoom([
      createMockPlayer('p1', 'Host', true),
      createMockPlayer('p2', 'Budi'),
      createMockPlayer('p3', 'Citra'),
    ]);
    room.startGame();

    room.markPlayerDisconnected('p2');

    // Same playerId, new socket (page refresh)
    const rejoin = room.addPlayer({
      ...createMockPlayer('p2', 'Budi'),
      socketId: 'sock_p2_new',
    });

    assert.equal(rejoin.success, true);
    assert.equal(rejoin.rejoined, true);
    const seated = room.players.get('p2');
    assert.ok(seated);
    assert.equal(seated.isConnected, true);
    assert.equal(seated.socketId, 'sock_p2_new');
    assert.equal(room.players.size, 3, 'no duplicate seat should be created');

    room.cleanup();
  });

  it('should let a disconnected player rejoin mid-game with the same (unchanged) nickname', () => {
    dummyIo._clear();
    const room = createRoom([
      createMockPlayer('p1', 'Host', true),
      createMockPlayer('p2', 'Budi'),
      createMockPlayer('p3', 'Citra'),
    ]);
    room.startGame();

    room.markPlayerDisconnected('p2');

    // New playerId (session lost), same nickname
    const rejoin = room.addPlayer({
      ...createMockPlayer('p_new_123', 'Budi'),
      socketId: 'sock_p2_refresh',
    });

    assert.equal(rejoin.success, true);
    assert.equal(rejoin.rejoined, true);
    // The old seat was reclaimed, not duplicated
    assert.equal(room.players.size, 3);
    assert.ok(!room.players.has('p_new_123'));
    const seated = room.players.get('p2');
    assert.ok(seated);
    assert.equal(seated.isConnected, true);
    assert.equal(seated.socketId, 'sock_p2_refresh');
    assert.equal(seated.nickname, 'Budi', 'nickname must not get a "(2)" suffix');

    room.cleanup();
  });

  it('should keep vote kick passing even when a voter disconnected mid-vote', () => {
    dummyIo._clear();
    const room = createRoom([
      createMockPlayer('p1', 'Host', true),
      createMockPlayer('p2', 'Budi'),
      createMockPlayer('p3', 'Citra'),
      createMockPlayer('p4', 'Dewi'),
    ]);
    room.startGame();

    const start = room.startVoteKick('p1', 'p2');
    assert.equal(start.success, true);
    assert.equal(dummyIo._emits['game:vote-kick-started'][0].requiredVotes, 2);

    // p4 drops mid-vote (page refresh)
    room.markPlayerDisconnected('p4');

    // Quorum must be recalculated from connected players: eligible = p1, p3
    const vote = room.voteVoteKick('p3', 'yes');
    assert.equal(vote.success, true);

    const ended = dummyIo._emits['game:vote-kick-ended'];
    assert.ok(ended, 'vote kick should resolve');
    assert.equal(ended[ended.length - 1].kicked, true, 'vote kick should pass without the disconnected voter');
    assert.equal(room.players.has('p2'), false, 'target is kicked');

    room.cleanup();
  });

  it('should cancel vote kick when the target disconnects', () => {
    dummyIo._clear();
    const room = createRoom([
      createMockPlayer('p1', 'Host', true),
      createMockPlayer('p2', 'Budi'),
      createMockPlayer('p3', 'Citra'),
      createMockPlayer('p4', 'Dewi'),
    ]);
    room.startGame();

    const start = room.startVoteKick('p1', 'p2');
    assert.equal(start.success, true);

    // Target drops mid-vote
    room.markPlayerDisconnected('p2');

    const ended = dummyIo._emits['game:vote-kick-ended'];
    assert.ok(ended, 'vote kick should end when the target disconnects');
    assert.equal(ended[ended.length - 1].kicked, false);

    room.cleanup();
  });

  it('should exclude AFK players from the vote kick quorum', () => {
    dummyIo._clear();
    const room = createRoom([
      createMockPlayer('p1', 'Host', true),
      createMockPlayer('p2', 'Budi'),
      createMockPlayer('p3', 'Citra'),
      createMockPlayer('p4', 'Dewi'),
      createMockPlayer('p5', 'Eka'),
    ]);
    room.startGame();

    // Eka is connected but idle for 2+ minutes (AFK)
    const eka = room.players.get('p5');
    assert.ok(eka);
    eka.lastActiveAt = Date.now() - 120_000;
    assert.equal(room.isPlayerAfk('p5'), true);

    const start = room.startVoteKick('p1', 'p2');
    assert.equal(start.success, true);
    // Eligible voters: p1, p3, p4 (Eka is AFK, p2 is target) -> required 2
    assert.equal(dummyIo._emits['game:vote-kick-started'][0].requiredVotes, 2);

    // A single yes from p3 is enough to reach the majority
    const vote = room.voteVoteKick('p3', 'yes');
    assert.equal(vote.success, true);

    const ended = dummyIo._emits['game:vote-kick-ended'];
    assert.ok(ended);
    assert.equal(ended[ended.length - 1].kicked, true, 'vote should pass without waiting for the AFK player');
    assert.equal(room.players.has('p2'), false);

    room.cleanup();
  });

  it('should treat a disconnected player as AFK and allow kicking them faster', () => {
    dummyIo._clear();
    const room = createRoom([
      createMockPlayer('p1', 'Host', true),
      createMockPlayer('p2', 'Budi'),
      createMockPlayer('p3', 'Citra'),
      createMockPlayer('p4', 'Dewi'),
    ]);
    room.startGame();

    // Dewi disconnects (kept seated during grace)
    room.markPlayerDisconnected('p4');

    // The remaining active players vote to kick the disconnected Dewi
    const start = room.startVoteKick('p1', 'p4');
    assert.equal(start.success, true);
    // Eligible: p1, p2, p3 -> required 2
    assert.equal(dummyIo._emits['game:vote-kick-started'][0].requiredVotes, 2);

    room.voteVoteKick('p2', 'yes');

    const ended = dummyIo._emits['game:vote-kick-ended'];
    assert.ok(ended);
    assert.equal(ended[ended.length - 1].kicked, true, 'disconnected player should be kickable');
    assert.equal(room.players.has('p4'), false);

    room.cleanup();
  });

  it('should reject votes from a disconnected player', () => {
    dummyIo._clear();
    const room = createRoom([
      createMockPlayer('p1', 'Host', true),
      createMockPlayer('p2', 'Budi'),
      createMockPlayer('p3', 'Citra'),
      createMockPlayer('p4', 'Dewi'),
    ]);
    room.startGame();

    room.markPlayerDisconnected('p4');

    const start = room.startVoteKick('p1', 'p2');
    assert.equal(start.success, true);

    const vote = room.voteVoteKick('p4', 'yes');
    assert.equal(vote.success, false, 'disconnected player cannot vote');

    room.cleanup();
  });
});
