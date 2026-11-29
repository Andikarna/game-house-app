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

    // Third 6 forfeits turn and keeps position at 12
    game.executeRollForTest('p1', 6);
    state = game.getState();
    assert.strictEqual(state.players['p1'].position, 12);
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

    // 5 rounds (5x each): still stage 0
    for (let i = 0; i < 5; i++) rollPair();
    state = game.getState();
    assert.strictEqual(state.minPlayerRolls, 5);
    assert.strictEqual(state.hardModeStage, 0);

    // 6th round (>5x each): Stage 1 triggered -> ONLY 2-3 snakes change positions ONCE!
    rollPair();
    state = game.getState();
    assert.strictEqual(state.minPlayerRolls, 6);
    assert.strictEqual(state.hardModeStage, 1);
    assert.strictEqual(state.snakes?.length, SNAKE_LADDER_SNAKES.length);
    assert.strictEqual(state.ladders?.length, SNAKE_LADDER_LADDERS.length);
    const stage1Snakes = (state.snakes || []).map((s) => ({ id: s.id, from: s.from, to: s.to }));
    const stage1Moved = countChangedSnakes(initialSnakes, stage1Snakes);
    assert.ok(stage1Moved >= 2 && stage1Moved <= 3, `Expected 2-3 snakes moved in stage 1, got ${stage1Moved}`);
    const stage1Signature = stage1Snakes.map((s) => `${s.from}-${s.to}`).join(',');
    assert.notStrictEqual(stage1Signature, initialSignature);
    assertBoardInvariants(state);

    // Advance through 10x -> Stage 1 snakes MUST stay in place until >10x
    for (let i = 6; i < 10; i++) {
      rollPair();
      const mid = game.getState();
      assert.strictEqual(
        (mid.snakes || []).map((s) => `${s.from}-${s.to}`).join(','),
        stage1Signature,
        'Snakes should only move once during Stage 1'
      );
    }
    state = game.getState();
    assert.strictEqual(state.minPlayerRolls, 10);
    assert.strictEqual(state.hardModeStage, 1);

    // 11th round (>10x each): Stage 2 triggered -> 2-3 snakes move ONCE + 1 new snake added!
    rollPair();
    state = game.getState();
    assert.strictEqual(state.minPlayerRolls, 11);
    assert.strictEqual(state.hardModeStage, 2);
    assert.strictEqual(state.snakes?.length, SNAKE_LADDER_SNAKES.length + 1);
    assert.strictEqual(state.ladders?.length, SNAKE_LADDER_LADDERS.length);
    assert.strictEqual(state.roamingSnakeId, 'snake-roaming');
    const stage2Snakes = (state.snakes || []).map((s) => ({ id: s.id, from: s.from, to: s.to }));
    const stage2Moved = countChangedSnakes(stage1Snakes, stage2Snakes);
    assert.ok(stage2Moved >= 2 && stage2Moved <= 3, `Expected 2-3 existing snakes moved in stage 2, got ${stage2Moved}`);
    const stage2Signature = stage2Snakes.map((s) => `${s.from}-${s.to}`).join(',');
    assert.notStrictEqual(stage2Signature, stage1Signature);
    assertBoardInvariants(state);

    // Advance through 15x -> Stage 2 snakes stay put until >15x
    for (let i = 11; i < 15; i++) {
      rollPair();
      const mid = game.getState();
      assert.strictEqual(
        (mid.snakes || []).map((s) => `${s.from}-${s.to}`).join(','),
        stage2Signature,
        'Snakes should stay put during Stage 2 until >15x'
      );
    }
    state = game.getState();
    assert.strictEqual(state.minPlayerRolls, 15);
    assert.strictEqual(state.hardModeStage, 2);

    // 16th round (>15x each): Stage 3 triggered -> 2-3 base snakes move ONCE + roaming snake moves every roll!
    rollPair();
    state = game.getState();
    assert.strictEqual(state.minPlayerRolls, 16);
    assert.strictEqual(state.hardModeStage, 3);
    assert.strictEqual(state.snakes?.length, SNAKE_LADDER_SNAKES.length + 1);
    assert.strictEqual(state.roamingSnakeId, 'snake-roaming');
    const stage3Snakes = (state.snakes || []).map((s) => ({ id: s.id, from: s.from, to: s.to }));
    const stage3BaseMoved = countChangedSnakes(
      stage2Snakes.filter((s) => s.id !== 'snake-roaming'),
      stage3Snakes.filter((s) => s.id !== 'snake-roaming')
    );
    assert.ok(stage3BaseMoved >= 2 && stage3BaseMoved <= 3, `Expected 2-3 base snakes moved in stage 3, got ${stage3BaseMoved}`);
    const stage3BaseSignature = stage3Snakes
      .filter((s) => s.id !== 'snake-roaming')
      .map((s) => `${s.from}-${s.to}`)
      .join(',');
    assertBoardInvariants(state);

    // On subsequent rolls in Stage 3, ONLY the >10x bonus snake moves on every roll; base 8 snakes remain fixed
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
        'Base snakes should remain fixed after initial Stage 3 shuffle'
      );
      const roamNow = nextState.snakes?.find((s) => s.id === 'snake-roaming');
      seenPositions.add(`${roamNow?.from}-${roamNow?.to}`);
    }
    assert.ok(seenPositions.size >= 2, 'Bonus snake from >10x should relocate across rolls in stage 3');
  });
});
