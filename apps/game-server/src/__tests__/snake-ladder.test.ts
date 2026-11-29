import { describe, it } from 'node:test';
import assert from 'node:assert';
import { SnakeLadderGame } from '../games/snake-ladder/SnakeLadderGame';
import {
  Player,
  RoomSettings,
  SNAKE_LADDER_LADDERS,
  SNAKE_LADDER_SNAKES,
} from '@gamehouse/shared';

function makePlayer(id: string, idx: number, isBot = false): Player {
  return {
    id,
    socketId: `s-${id}`,
    nickname: isBot ? `Bot${idx}` : `Player${idx}`,
    avatar: 'budi',
    isHost: idx === 1,
    isReady: true,
    isConnected: true,
    joinedAt: Date.now(),
    isBot,
  };
}

describe('Ular Tangga 2.5D (Snakes & Ladders) Game Engine', () => {
  const mockIo: any = {
    to: () => ({
      emit: () => {},
    }),
  };

  const baseSettings: RoomSettings = {
    name: 'Ular Tangga Test Room',
    gameId: 'snake-ladder',
    gameMode: 'snake-classic',
    maxPlayers: 6,
    durationSeconds: 600,
    isPrivate: false,
  };

  it('should have valid non-overlapping snake and ladder endpoints', () => {
    const endpoints = new Set<number>();

    SNAKE_LADDER_LADDERS.forEach((l) => {
      assert.ok(l.from >= 2 && l.from < l.to && l.to <= 99, `Invalid ladder ${l.id}`);
      assert.strictEqual(endpoints.has(l.from), false, `Duplicate endpoint ${l.from}`);
      assert.strictEqual(endpoints.has(l.to), false, `Duplicate endpoint ${l.to}`);
      endpoints.add(l.from);
      endpoints.add(l.to);
    });

    SNAKE_LADDER_SNAKES.forEach((s) => {
      assert.ok(s.to >= 1 && s.to < s.from && s.from <= 99, `Invalid snake ${s.id}`);
      assert.strictEqual(endpoints.has(s.from), false, `Duplicate endpoint ${s.from}`);
      assert.strictEqual(endpoints.has(s.to), false, `Duplicate endpoint ${s.to}`);
      endpoints.add(s.from);
      endpoints.add(s.to);
    });
  });

  it('should initialize 2 to 6 players with unique colors at position 0', () => {
    const players = [1, 2, 3, 4, 5, 6].map((i) => makePlayer(`p${i}`, i));
    const game = new SnakeLadderGame();
    game.initialize('room-snake-6', players, baseSettings, mockIo);

    const state = game.getState();
    assert.strictEqual(state.gameId, 'snake-ladder');
    assert.strictEqual(state.playerOrder.length, 6);
    assert.strictEqual(state.currentTurnPlayerId, 'p1');
    assert.strictEqual(state.players['p1'].canRoll, true);
    assert.strictEqual(state.players['p2'].canRoll, false);

    const colors = new Set(Object.values(state.players).map((p) => p.color));
    assert.strictEqual(colors.size, 6);
    Object.values(state.players).forEach((p) => {
      assert.strictEqual(p.position, 0);
    });
  });

  it('should climb ladder when landing on ladder bottom and record trigger', () => {
    const players = [makePlayer('p1', 1), makePlayer('p2', 2)];
    const game = new SnakeLadderGame();
    game.initialize('room-ladder', players, baseSettings, mockIo);

    // Tile 4 has ladder 4 -> 25
    game.executeRollForTest('p1', 4);
    const state = game.getState();

    assert.strictEqual(state.players['p1'].position, 25);
    assert.strictEqual(state.players['p1'].laddersClimbed, 1);
    assert.strictEqual(state.lastMove?.trigger?.type, 'ladder');
    assert.strictEqual(state.lastMove?.trigger?.from, 4);
    assert.strictEqual(state.lastMove?.trigger?.to, 25);
    assert.deepStrictEqual(state.lastMove?.walkPath, [1, 2, 3, 4]);
    assert.strictEqual(state.currentTurnPlayerId, 'p2');
  });

  it('should slide down snake when landing on snake head and record trigger', () => {
    const players = [makePlayer('p1', 1), makePlayer('p2', 2)];
    const game = new SnakeLadderGame();
    game.initialize('room-snake', players, baseSettings, mockIo);

    // Place p1 at 24 and roll 3 -> lands on 27 (snake 27 -> 5)
    (game as any).players.get('p1').position = 24;
    game.executeRollForTest('p1', 3);
    const state = game.getState();

    assert.strictEqual(state.players['p1'].position, 5);
    assert.strictEqual(state.players['p1'].snakesBitten, 1);
    assert.strictEqual(state.lastMove?.trigger?.type, 'snake');
    assert.strictEqual(state.lastMove?.trigger?.from, 27);
    assert.strictEqual(state.lastMove?.trigger?.to, 5);
  });

  it('should grant bonus roll on 6 and forfeit turn on 3 consecutive 6s', () => {
    const players = [makePlayer('p1', 1), makePlayer('p2', 2)];
    const game = new SnakeLadderGame();
    game.initialize('room-sixes', players, baseSettings, mockIo);

    game.executeRollForTest('p1', 6);
    let state = game.getState();
    assert.strictEqual(state.players['p1'].position, 6);
    assert.strictEqual(state.currentTurnPlayerId, 'p1');
    assert.strictEqual(state.players['p1'].canRoll, true);
    assert.strictEqual(state.lastMove?.bonusRoll, true);

    game.executeRollForTest('p1', 6);
    state = game.getState();
    assert.strictEqual(state.players['p1'].position, 12);
    assert.strictEqual(state.currentTurnPlayerId, 'p1');

    // Third 6 forfeits turn and returns pawn back to tile 1
    game.executeRollForTest('p1', 6);
    state = game.getState();
    assert.strictEqual(state.players['p1'].position, 1);
    assert.strictEqual(state.lastMove?.fromTile, 12);
    assert.strictEqual(state.lastMove?.toTile, 1);
    assert.strictEqual(state.lastMove?.forfeitedThreeSixes, true);
    assert.strictEqual(state.currentTurnPlayerId, 'p2');
  });

  it('should bounce back from tile 100 in classic mode and trigger snake if landed on 99', () => {
    const players = [makePlayer('p1', 1), makePlayer('p2', 2)];
    const game = new SnakeLadderGame();
    game.initialize('room-bounce', players, baseSettings, mockIo);

    // 98 + 5 -> 99, 100, 99, 98, 97 (no snake at 97)
    (game as any).players.get('p1').position = 98;
    game.executeRollForTest('p1', 5);
    let state = game.getState();
    assert.strictEqual(state.players['p1'].position, 97);
    assert.strictEqual(state.lastMove?.bouncedAt100, true);
    assert.deepStrictEqual(state.lastMove?.walkPath, [99, 100, 99, 98, 97]);
    assert.strictEqual(game.isFinished(), false);

    // 98 + 3 -> 99, 100, 99 -> lands on snake 99 -> 61!
    (game as any).players.get('p2').position = 98;
    game.executeRollForTest('p2', 3);
    state = game.getState();
    assert.strictEqual(state.lastMove?.bouncedAt100, true);
    assert.strictEqual(state.lastMove?.trigger?.type, 'snake');
    assert.strictEqual(state.lastMove?.trigger?.from, 99);
    assert.strictEqual(state.players['p2'].position, 61);
  });

  it('should finish immediately when reaching or exceeding 100 in snake-quick mode', () => {
    const players = [makePlayer('p1', 1), makePlayer('p2', 2)];
    const game = new SnakeLadderGame();
    game.initialize(
      'room-quick',
      players,
      { ...baseSettings, gameMode: 'snake-quick' },
      mockIo
    );

    (game as any).players.get('p1').position = 97;
    game.executeRollForTest('p1', 5);
    const state = game.getState();

    assert.strictEqual(game.isFinished(), true);
    assert.strictEqual(state.winnerId, 'p1');
    assert.strictEqual(state.players['p1'].position, 100);
    assert.strictEqual(state.rankings[0].rank, 1);
    assert.strictEqual(state.rankings[0].playerId, 'p1');
  });

  it('should complete a full 6-bot automated simulation cleanly', () => {
    const players = [1, 2, 3, 4, 5, 6].map((i) => makePlayer(`b${i}`, i, true));
    const game = new SnakeLadderGame();
    game.initialize('room-sim', players, baseSettings, mockIo);
    game.start();

    let ticks = 0;
    while (!game.isFinished() && ticks < 5000) {
      game.update(0.5);
      ticks++;
    }

    assert.strictEqual(game.isFinished(), true);
    const results = game.getResults();
    assert.ok(results.winner !== null);
    assert.strictEqual(results.rankings.length, 6);
    assert.strictEqual(results.rankings[0].finalHeight, 100);
  });

  it('should handle removePlayer cleanly during active match', () => {
    const players = [makePlayer('p1', 1), makePlayer('p2', 2), makePlayer('p3', 3)];
    const game = new SnakeLadderGame();
    game.initialize('room-kick', players, baseSettings, mockIo);

    game.removePlayer('p1');
    const state = game.getState();
    assert.strictEqual(state.playerOrder.length, 2);
    assert.strictEqual(state.currentTurnPlayerId, 'p2');
    assert.strictEqual(state.players['p2'].canRoll, true);
  });

  it('should progress through Hard Mode stages (>5x, >10x, >15x) with dynamic non-overlapping snakes and ladders', () => {
    const players = [makePlayer('p1', 1), makePlayer('p2', 2)];
    const game = new SnakeLadderGame();
    game.initialize(
      'room-hard',
      players,
      { ...baseSettings, gameMode: 'snake-hard' },
      mockIo
    );

    const assertBoardInvariants = (state: ReturnType<typeof game.getState>) => {
      const endpoints = new Set<number>();
      (state.ladders || []).forEach((l) => {
        assert.ok(l.from >= 2 && l.from < l.to && l.to <= 99, `Invalid ladder ${l.id}: ${l.from}->${l.to}`);
        assert.strictEqual(endpoints.has(l.from), false, `Duplicate endpoint ${l.from}`);
        assert.strictEqual(endpoints.has(l.to), false, `Duplicate endpoint ${l.to}`);
        endpoints.add(l.from);
        endpoints.add(l.to);
      });
      (state.snakes || []).forEach((s) => {
        assert.ok(s.to >= 2 && s.to < s.from && s.from <= 99, `Invalid snake ${s.id}: ${s.from}->${s.to}`);
        assert.strictEqual(endpoints.has(s.from), false, `Duplicate endpoint ${s.from}`);
        assert.strictEqual(endpoints.has(s.to), false, `Duplicate endpoint ${s.to}`);
        endpoints.add(s.from);
        endpoints.add(s.to);
      });
    };

    // Helper to keep players safely around low tiles so nobody finishes before roll 16
    const rollPair = () => {
      (game as any).players.get('p1').position = 10;
      (game as any).players.get('p2').position = 10;
      const cur1 = game.getState().currentTurnPlayerId;
      game.executeRollForTest(cur1, 1);
      const cur2 = game.getState().currentTurnPlayerId;
      game.executeRollForTest(cur2, 1);
    };

    const countChangedSnakes = (
      prev: Array<{ id: string; from: number; to: number }>,
      next: Array<{ id: string; from: number; to: number }>
    ) => {
      const prevMap = new Map(prev.map((s) => [s.id, `${s.from}-${s.to}`]));
      return next.filter((s) => prevMap.has(s.id) && prevMap.get(s.id) !== `${s.from}-${s.to}`).length;
    };

    // Initial state: Stage 0
    let state = game.getState();
    assert.strictEqual(state.hardModeStage, 0);
    assert.strictEqual(state.snakes?.length, SNAKE_LADDER_SNAKES.length);
    assert.strictEqual(state.ladders?.length, SNAKE_LADDER_LADDERS.length);
    const initialSnakes = (state.snakes || []).map((s) => ({ id: s.id, from: s.from, to: s.to }));
    const initialSignature = initialSnakes.map((s) => `${s.from}-${s.to}`).join(',');

    // Rounds 1..4: Stage 0, no snakes moved
    for (let i = 0; i < 4; i++) rollPair();
    state = game.getState();
    assert.strictEqual(state.minPlayerRolls, 4);
    assert.strictEqual(state.hardModeStage, 0);
    assert.strictEqual((state.snakes || []).map((s) => `${s.from}-${s.to}`).join(','), initialSignature);

    // 5th round (kelipatan 5 ke-1): EXACTLY 3 random snakes relocate!
    rollPair();
    state = game.getState();
    assert.strictEqual(state.minPlayerRolls, 5);
    assert.strictEqual(state.lastShuffleMilestone, 5);
    assert.strictEqual(state.hardModeStage, 1);
    assert.strictEqual(state.snakes?.length, SNAKE_LADDER_SNAKES.length);
    const m5Snakes = (state.snakes || []).map((s) => ({ id: s.id, from: s.from, to: s.to }));
    assert.strictEqual(countChangedSnakes(initialSnakes, m5Snakes), 3, 'Expected exactly 3 snakes moved at round 5');
    const m5Signature = m5Snakes.map((s) => `${s.from}-${s.to}`).join(',');
    assertBoardInvariants(state);

    // Rounds 6..9: stay completely fixed until next multiple of 5 (round 10)
    for (let i = 5; i < 9; i++) {
      rollPair();
      const mid = game.getState();
      assert.strictEqual(
        (mid.snakes || []).map((s) => `${s.from}-${s.to}`).join(','),
        m5Signature,
        'Snakes must stay fixed between multiples of 5 (rounds 6-9)'
      );
    }

    // 10th round (kelipatan 5 ke-2): EXACTLY 3 snakes move + Black Shadow Snake spawns!
    rollPair();
    state = game.getState();
    assert.strictEqual(state.minPlayerRolls, 10);
    assert.strictEqual(state.lastShuffleMilestone, 10);
    assert.strictEqual(state.hardModeStage, 2);
    assert.strictEqual(state.snakes?.length, SNAKE_LADDER_SNAKES.length + 1);
    assert.strictEqual(state.roamingSnakeId, 'snake-roaming');
    const blackSnake = state.snakes?.find((s) => s.id === 'snake-roaming');
    assert.strictEqual(blackSnake?.bodyColor, '#111827', 'Shadow snake should be black');
    const m10Snakes = (state.snakes || []).map((s) => ({ id: s.id, from: s.from, to: s.to }));
    assert.strictEqual(countChangedSnakes(m5Snakes, m10Snakes), 3, 'Expected exactly 3 snakes moved at round 10');
    const m10Signature = m10Snakes.map((s) => `${s.from}-${s.to}`).join(',');
    assertBoardInvariants(state);

    // Rounds 11..14: stay completely fixed until round 15
    for (let i = 10; i < 14; i++) {
      rollPair();
      const mid = game.getState();
      assert.strictEqual(
        (mid.snakes || []).map((s) => `${s.from}-${s.to}`).join(','),
        m10Signature,
        'Snakes must stay fixed during rounds 11-14'
      );
    }

    // 15th round (kelipatan 5 ke-3): EXACTLY 3 base snakes move!
    rollPair();
    state = game.getState();
    assert.strictEqual(state.minPlayerRolls, 15);
    assert.strictEqual(state.lastShuffleMilestone, 15);
    const m15Snakes = (state.snakes || []).map((s) => ({ id: s.id, from: s.from, to: s.to }));
    assert.strictEqual(
      countChangedSnakes(
        m10Snakes.filter((s) => s.id !== 'snake-roaming'),
        m15Snakes.filter((s) => s.id !== 'snake-roaming')
      ),
      3,
      'Expected exactly 3 base snakes moved at round 15'
    );
    const stage3BaseSignature = m15Snakes
      .filter((s) => s.id !== 'snake-roaming')
      .map((s) => `${s.from}-${s.to}`)
      .join(',');
    assertBoardInvariants(state);

    // 16th round (>15x): Stage 3 active -> Black Shadow Snake moves on EVERY roll while base snakes wait until round 20!
    rollPair();
    state = game.getState();
    assert.strictEqual(state.minPlayerRolls, 16);
    assert.strictEqual(state.hardModeStage, 3);
    assert.strictEqual(
      (state.snakes || [])
        .filter((s) => s.id !== 'snake-roaming')
        .map((s) => `${s.from}-${s.to}`)
        .join(','),
      stage3BaseSignature
    );
    assertBoardInvariants(state);

    // On subsequent rolls (>15x, before round 20), Black Shadow Snake moves every roll while base snakes remain fixed
    const roamingBefore = state.snakes?.find((s) => s.id === 'snake-roaming');
    const seenPositions = new Set<string>([`${roamingBefore?.from}-${roamingBefore?.to}`]);
    for (let r = 0; r < 4; r++) {
      (game as any).players.get('p1').position = 10;
      (game as any).players.get('p2').position = 10;
      const cur = game.getState().currentTurnPlayerId;
      game.executeRollForTest(cur, 1);
      const nextState = game.getState();
      assertBoardInvariants(nextState);
      assert.strictEqual(
        (nextState.snakes || [])
          .filter((s) => s.id !== 'snake-roaming')
          .map((s) => `${s.from}-${s.to}`)
          .join(','),
        stage3BaseSignature,
        'Base snakes should remain fixed until the next multiple of 5 (round 20)'
      );
      const roamNow = nextState.snakes?.find((s) => s.id === 'snake-roaming');
      seenPositions.add(`${roamNow?.from}-${roamNow?.to}`);
    }
    assert.ok(seenPositions.size >= 2, 'Black shadow snake should relocate across rolls after round >15');

    // Finish round 20 (kelipatan 5 ke-4): 3 base snakes relocate again!
    while ((game.getState().minPlayerRolls ?? 0) < 20) rollPair();
    const m20Snakes = (game.getState().snakes || []).map((s) => ({ id: s.id, from: s.from, to: s.to }));
    assert.strictEqual(
      countChangedSnakes(
        m15Snakes.filter((s) => s.id !== 'snake-roaming'),
        m20Snakes.filter((s) => s.id !== 'snake-roaming')
      ),
      3,
      'Expected exactly 3 base snakes moved again at round 20'
    );
  });
});
