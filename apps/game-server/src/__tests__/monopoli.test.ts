import { describe, it } from 'node:test';
import assert from 'node:assert';
import { MonopolyGame } from '../games/monopoli/MonopolyGame';
import { Room } from '../rooms/Room';
import {
  Player,
  RoomSettings,
  MONOPOLY_BOARD_TILES,
  MONOPOLY_CHANCE_CARDS,
  MONOPOLY_COMMUNITY_CARDS,
  MONOPOLY_PLAYER_LIMITS,
  formatRupiah,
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

describe('Monopoli Nusantara (4-6 Players) Game Engine', () => {
  const mockIo: any = {
    to: () => ({
      emit: () => {},
    }),
  };

  const baseSettings: RoomSettings = {
    name: 'Monopoli Test Room',
    gameId: 'monopoli',
    gameMode: 'monopoli-klasik',
    maxPlayers: 6,
    durationSeconds: 1800,
    isPrivate: false,
  };

  it('should have 40 board tiles, 16 Chance cards, and 16 Community Chest cards', () => {
    assert.strictEqual(MONOPOLY_BOARD_TILES.length, 40);
    assert.strictEqual(MONOPOLY_CHANCE_CARDS.length, 16);
    assert.strictEqual(MONOPOLY_COMMUNITY_CARDS.length, 16);
    MONOPOLY_BOARD_TILES.forEach((tile, idx) => {
      assert.strictEqual(tile.index, idx);
    });
    assert.strictEqual(formatRupiah(1_500_000, true), 'Rp 1,5jt');
    assert.strictEqual(formatRupiah(60_000, true), 'Rp 60rb');
    assert.strictEqual(formatRupiah(200_000), 'Rp 200.000');
  });

  it('should enforce 4-6 players in Room.canStartGame and fillBots', () => {
    const host = makePlayer('p1', 1);
    const room = new Room('r1', '12345', host, { ...baseSettings, maxPlayers: 5 }, mockIo);

    // 1 player cannot start
    let check = room.canStartGame('p1');
    assert.strictEqual(check.canStart, false);

    // Add 2 more (total 3) -> still cannot start
    room.addPlayer(makePlayer('p2', 2));
    room.addPlayer(makePlayer('p3', 3));
    room.getInfo().players.forEach((p) => { p.isReady = true; });
    check = room.canStartGame('p1');
    assert.strictEqual(check.canStart, false);

    // Fill bots up to maxPlayers (5) -> now valid 5 players
    room.fillBots();
    assert.strictEqual(room.getInfo().players.length, 5);
    check = room.canStartGame('p1');
    assert.strictEqual(check.canStart, true);
    room.cleanup();
  });

  it('should initialize 4 and 6 players with unique colors and starting cash', () => {
    const players4 = [1, 2, 3, 4].map((i) => makePlayer(`p${i}`, i));
    const g4 = new MonopolyGame();
    g4.initialize('r4', players4, { ...baseSettings, maxPlayers: 4 }, mockIo);
    const s4 = g4.getState();
    assert.strictEqual(s4.playerOrder.length, 4);
    assert.strictEqual(new Set(Object.values(s4.players).map((p) => p.color)).size, 4);
    assert.strictEqual(s4.players['p1'].cash, MONOPOLY_PLAYER_LIMITS.startingCashClassic);

    const players6 = [1, 2, 3, 4, 5, 6].map((i) => makePlayer(`p${i}`, i));
    const g6 = new MonopolyGame();
    g6.initialize('r6', players6, { ...baseSettings, gameMode: 'monopoli-cepat', maxPlayers: 6 }, mockIo);
    const s6 = g6.getState();
    assert.strictEqual(s6.playerOrder.length, 6);
    assert.strictEqual(new Set(Object.values(s6.players).map((p) => p.color)).size, 6);
    assert.strictEqual(s6.players['p1'].cash, MONOPOLY_PLAYER_LIMITS.startingCashFast);
  });

  it('should enforce passing START once and standing on owned tile to build houses (4 houses before Hotel)', () => {
    const players = [1, 2, 3, 4].map((i) => makePlayer(`p${i}`, i));
    const game = new MonopolyGame();
    game.initialize('r-build', players, baseSettings, mockIo);

    const st = game.getState();
    st.properties[1].ownerId = 'p1'; // Blok M
    st.properties[3].ownerId = 'p1'; // Pasar Baru
    st.properties[5].ownerId = 'p1'; // Stasiun Gambir
    st.players['p1'].position = 1;
    st.players['p1'].hasPassedStart = false;
    st.phase = 'turn_end';
    game.restoreState(st);

    // 1. Before passing START once, cannot build house even on owned landed tile
    game.handleInput('p1', { action: 'build-house', tileIndex: 1 });
    assert.strictEqual(game.getState().properties[1].houses, 0);

    // 2. After passing START, can ONLY build on tile p1 is currently standing on (tile 1), NOT remote tile 3
    const st2 = game.getState();
    st2.players['p1'].hasPassedStart = true;
    st2.players['p1'].position = 1;
    st2.phase = 'build_decision';
    st2.buildableTileIndex = 1;
    game.restoreState(st2);

    game.handleInput('p1', { action: 'build-house', tileIndex: 3 });
    assert.strictEqual(game.getState().properties[3].houses, 0); // remote tile blocked!

    // 2.5 Attempting upgrade-hotel BEFORE having 4 houses must fail
    game.handleInput('p1', { action: 'upgrade-hotel', tileIndex: 1 });
    assert.strictEqual(game.getState().properties[1].houses, 0);

    for (let h = 1; h <= 4; h++) {
      game.handleInput('p1', { action: 'build-house', tileIndex: 1 });
      assert.strictEqual(game.getState().properties[1].houses, h);
    }

    // 3. Adding more houses via build-house is strictly capped at 4 (cannot directly become Hotel!)
    game.handleInput('p1', { action: 'build-house', tileIndex: 1 });
    assert.strictEqual(game.getState().properties[1].houses, 4);

    // Building house #4 exits build_decision and blocks immediate upgrade-hotel on the same visit
    assert.strictEqual(game.getState().phase, 'turn_end');
    game.handleInput('p1', { action: 'upgrade-hotel', tileIndex: 1 });
    assert.strictEqual(game.getState().properties[1].houses, 4);

    // On a subsequent visit (builtTilesThisTurn cleared), upgrading to Hotel with 4 houses succeeds via upgrade-hotel
    const stRevisit = game.getState();
    stRevisit.builtTilesThisTurn = [];
    stRevisit.phase = 'build_decision';
    stRevisit.buildableTileIndex = 1;
    game.restoreState(stRevisit);
    game.handleInput('p1', { action: 'upgrade-hotel', tileIndex: 1 });
    assert.strictEqual(game.getState().properties[1].houses, 5);

    // 4. Mortgage & Unmortgage on unbuilt tile 3
    const cashBeforeMortgage = game.getState().players['p1'].cash;
    game.handleInput('p1', { action: 'mortgage-property', tileIndex: 3 });
    assert.strictEqual(game.getState().properties[3].isMortgaged, true);
    assert.strictEqual(game.getState().players['p1'].cash, cashBeforeMortgage + 30_000);

    game.handleInput('p1', { action: 'unmortgage-property', tileIndex: 3 });
    assert.strictEqual(game.getState().properties[3].isMortgaged, false);
    assert.strictEqual(game.getState().players['p1'].cash, cashBeforeMortgage - 3_000);
  });

  it('should block building houses on non-city tiles (Stations & Utilities PLN/PDAM)', () => {
    const players = [1, 2, 3, 4].map((i) => makePlayer(`p${i}`, i));
    const game = new MonopolyGame();
    game.initialize('r-station', players, baseSettings, mockIo);

    const st = game.getState();
    st.properties[5].ownerId = 'p1'; // Stasiun Gambir
    st.properties[12].ownerId = 'p1'; // PLN Listrik
    st.players['p1'].hasPassedStart = true;
    st.players['p1'].position = 5;
    st.phase = 'turn_end';
    game.restoreState(st);

    const cashBefore = game.getState().players['p1'].cash;
    game.handleInput('p1', { action: 'build-house', tileIndex: 5 });
    assert.strictEqual(game.getState().properties[5].houses, 0);
    assert.strictEqual(game.getState().players['p1'].cash, cashBefore);

    const stUtil = game.getState();
    stUtil.players['p1'].position = 12;
    game.restoreState(stUtil);
    game.handleInput('p1', { action: 'build-house', tileIndex: 12 });
    assert.strictEqual(game.getState().properties[12].houses, 0);
    assert.strictEqual(game.getState().players['p1'].cash, cashBefore);
  });

  it('should skip buy cleanly (no auction), and allow selling owned property for cash', () => {
    const players = [1, 2, 3, 4].map((i) => makePlayer(`p${i}`, i));
    const game = new MonopolyGame();
    game.initialize('r-sell', players, baseSettings, mockIo);

    const st = game.getState();
    assert.strictEqual(st.players['p1'].heldCard, 'free_fine'); // Rule #2: starts with Free Fine Card
    st.phase = 'buy_decision';
    st.pendingTileIndex = 6; // Kemang (Rp 100.000)
    game.restoreState(st);

    game.handleInput('p1', { action: 'skip-buy' });
    assert.strictEqual(game.getState().phase, 'turn_end');
    assert.strictEqual(game.getState().properties[6].ownerId, null);

    // Give p1 Kemang with 2 houses and sell whole property during debt_resolution
    const stSell = game.getState();
    stSell.properties[6].ownerId = 'p1';
    stSell.properties[6].houses = 2;
    stSell.phase = 'debt_resolution';
    stSell.players['p1'].cash = 10_000;
    stSell.debt = {
      debtorId: 'p1',
      creditorId: 'p2',
      amount: 100_000,
      reason: 'Sewa',
      doublesPendingAfterPay: false,
    };
    game.restoreState(stSell);

    game.handleInput('p1', { action: 'sell-property', tileIndex: 6 });
    const afterSell = game.getState();
    // 75% of 100rb = 75rb + 2 * 25rb = 125rb + 10rb = 135rb
    assert.strictEqual(afterSell.properties[6].ownerId, null);
    assert.strictEqual(afterSell.properties[6].houses, 0);
    assert.strictEqual(afterSell.players['p1'].cash, 135_000);
  });

  it('should require clicking deck on Chance/Community, waive fine 1x, and prompt swap when already holding a card', () => {
    const players = [1, 2, 3, 4].map((i) => makePlayer(`p${i}`, i));
    const game = new MonopolyGame();
    game.initialize('r-cards', players, baseSettings, mockIo);

    // Landing on Chance puts player into draw_card_decision (must click deck!)
    (game as any).resolveLandingTile((game as any).players.get('p1'), 7, 7, 0);
    assert.strictEqual(game.getState().phase, 'draw_card_decision');
    assert.strictEqual(game.getState().pendingCardDeck, 'chance');

    // Draw jail_free deterministically -> player already holds free_fine, so enters card_swap_decision
    (game as any).chanceDeck = ['ch-8']; // Kartu Bebas Penjara
    game.handleInput('p1', { action: 'draw-card' });
    const swapState = game.getState();
    assert.strictEqual(swapState.phase, 'card_swap_decision');
    assert.strictEqual(swapState.pendingHeldCard, 'free_jail');
    assert.strictEqual(swapState.players['p1'].heldCard, 'free_fine');

    // Keep old card (reject swap), then use Free Fine Card 1x on Tax!
    game.handleInput('p1', { action: 'replace-held-card', replace: false });
    assert.strictEqual(game.getState().players['p1'].heldCard, 'free_fine');

    (game as any).resolveLandingTile((game as any).players.get('p1'), 4, 4, 0); // Pajak Penghasilan Rp 200rb
    assert.strictEqual(game.getState().phase, 'fine_decision');
    game.handleInput('p1', { action: 'resolve-fine-card', useCard: true });
    const afterWaive = game.getState();
    assert.strictEqual(afterWaive.players['p1'].cash, 1_500_000);
    assert.strictEqual(afterWaive.players['p1'].heldCard, null); // single-use consumed!
  });

  it('should allow hostile property acquisition after paying rent, but block takeover if Hotel (5)', () => {
    const players = [1, 2, 3, 4].map((i) => makePlayer(`p${i}`, i));
    const game = new MonopolyGame();
    game.initialize('r-takeover', players, baseSettings, mockIo);

    // 1. Setup p2 owning Kemang (tile 6, price 100rb, houseCost 50rb) with 2 houses (rent 90rb)
    // Enable hasPassedStart so p1 gets immediate build modal right after acquiring p2's property!
    const st = game.getState();
    st.properties[6].ownerId = 'p2';
    st.properties[6].houses = 2;
    st.players['p1'].hasPassedStart = true;
    st.players['p1'].position = 6;
    st.players['p1'].heldCard = 'free_fine';
    game.restoreState(st);

    // Resolve landing on opponent tile 6 -> p1 has Free Fine Card so gets fine_decision for rent!
    (game as any).resolveLandingTile(
      (game as any).players.get('p1'),
      6,
      5,
      0
    );
    assert.strictEqual(game.getState().phase, 'fine_decision');

    // Decline using Free Fine Card so p1 pays 90rb rent to p2 and enters takeover_decision
    game.handleInput('p1', { action: 'resolve-fine-card', useCard: false });

    const afterRent = game.getState();
    // p1 paid 90rb rent to p2 and now enters takeover_decision for 100rb + 2*50rb = 200rb
    assert.strictEqual(afterRent.players['p1'].cash, 1_500_000 - 90_000);
    assert.strictEqual(afterRent.players['p2'].cash, 1_500_000 + 90_000);
    assert.strictEqual(afterRent.phase, 'takeover_decision');
    assert.strictEqual(afterRent.takeoverCost, 200_000);

    // Execute hostile acquisition -> enters build_decision right away without opening Asset modal!
    game.handleInput('p1', { action: 'acquire-property' });
    const afterAcquire = game.getState();
    assert.strictEqual(afterAcquire.properties[6].ownerId, 'p1');
    assert.strictEqual(afterAcquire.properties[6].houses, 2);
    assert.strictEqual(afterAcquire.phase, 'build_decision');
    assert.strictEqual(afterAcquire.buildableTileIndex, 6);
    assert.strictEqual(afterAcquire.players['p1'].cash, 1_500_000 - 90_000 - 200_000);
    assert.strictEqual(afterAcquire.players['p2'].cash, 1_500_000 + 90_000 + 200_000);

    // Skip build and test waiving opponent rent completely with Free Fine Card!
    game.handleInput('p1', { action: 'skip-build' });
    const stRentWaive = game.getState();
    stRentWaive.properties[9].ownerId = 'p2';
    stRentWaive.properties[9].houses = 5; // rent 600rb
    stRentWaive.players['p1'].position = 9;
    stRentWaive.players['p1'].heldCard = 'free_fine';
    stRentWaive.phase = 'roll';
    game.restoreState(stRentWaive);

    const p1CashPre = game.getState().players['p1'].cash;
    const p2CashPre = game.getState().players['p2'].cash;
    (game as any).resolveLandingTile((game as any).players.get('p1'), 9, 5, 0);
    assert.strictEqual(game.getState().phase, 'fine_decision');
    game.handleInput('p1', { action: 'resolve-fine-card', useCard: true });
    assert.strictEqual(game.getState().players['p1'].cash, p1CashPre);
    assert.strictEqual(game.getState().players['p2'].cash, p2CashPre);
    assert.strictEqual(game.getState().players['p1'].heldCard, null);

    // 2. If property is a Hotel (houses = 5), hostile takeover MUST NOT be offered!
    const stHotel = game.getState();
    stHotel.properties[8].ownerId = 'p2'; // Menteng
    stHotel.properties[8].houses = 5; // Hotel!
    stHotel.players['p1'].position = 8;
    stHotel.players['p1'].heldCard = null;
    stHotel.phase = 'roll';
    game.restoreState(stHotel);

    (game as any).resolveLandingTile(
      (game as any).players.get('p1'),
      8,
      5,
      0
    );
    assert.strictEqual(game.getState().phase, 'turn_end');
    assert.strictEqual(game.getState().properties[8].ownerId, 'p2');

    // 3. Stations (tile 5) and Utilities (tile 12) CANNOT be taken over by opponents!
    const stInfra = game.getState();
    stInfra.properties[5].ownerId = 'p2'; // Stasiun Gambir
    stInfra.properties[5].houses = 0;
    stInfra.properties[12].ownerId = 'p2'; // PLN
    stInfra.properties[12].houses = 0;
    stInfra.players['p1'].heldCard = null;
    stInfra.phase = 'roll';
    game.restoreState(stInfra);

    (game as any).resolveLandingTile((game as any).players.get('p1'), 5, 6, 0);
    assert.strictEqual(game.getState().phase, 'turn_end');
    assert.strictEqual(game.getState().properties[5].ownerId, 'p2');

    (game as any).resolveLandingTile((game as any).players.get('p1'), 12, 6, 0);
    assert.strictEqual(game.getState().phase, 'turn_end');
    assert.strictEqual(game.getState().properties[12].ownerId, 'p2');
  });

  it('should auto-offer house building after buying land post-START and allow immediate Hotel after taking over 4-house property', () => {
    const players = [1, 2, 3, 4].map((i) => makePlayer(`p${i}`, i));
    const game = new MonopolyGame();
    game.initialize('r-auto-build', players, baseSettings, mockIo);

    // 1. Before passing START: buying land goes straight to turn_end
    const st1 = game.getState();
    st1.players['p1'].hasPassedStart = false;
    st1.players['p1'].position = 1;
    st1.pendingTileIndex = 1;
    st1.phase = 'buy_decision';
    game.restoreState(st1);

    game.handleInput('p1', { action: 'buy-property' });
    assert.strictEqual(game.getState().properties[1].ownerId, 'p1');
    assert.strictEqual(game.getState().phase, 'turn_end');

    // 2. After passing START with enough cash: buying land auto-offers build_decision!
    const st2 = game.getState();
    st2.players['p1'].hasPassedStart = true;
    st2.players['p1'].position = 3; // Pasar Baru (price 60rb, houseCost 50rb)
    st2.pendingTileIndex = 3;
    st2.phase = 'buy_decision';
    game.restoreState(st2);

    game.handleInput('p1', { action: 'buy-property' });
    const afterAutoOffer = game.getState();
    assert.strictEqual(afterAutoOffer.properties[3].ownerId, 'p1');
    assert.strictEqual(afterAutoOffer.phase, 'build_decision');
    assert.strictEqual(afterAutoOffer.buildableTileIndex, 3);

    // Building up to 4 houses exits build_decision and blocks immediate Hotel on same visit
    for (let h = 1; h <= 4; h++) {
      game.handleInput('p1', { action: 'build-house', tileIndex: 3 });
    }
    assert.strictEqual(game.getState().properties[3].houses, 4);
    assert.strictEqual(game.getState().phase, 'turn_end');

    // 3. Taking over opponent's property that ALREADY has 4 houses allows immediate Hotel upgrade!
    const st3 = game.getState();
    st3.properties[6].ownerId = 'p2';
    st3.properties[6].houses = 4;
    st3.players['p1'].position = 6;
    st3.players['p1'].cash = 1_000_000;
    st3.builtTilesThisTurn = [];
    st3.pendingTileIndex = 6;
    st3.takeoverCost = 300_000;
    st3.phase = 'takeover_decision';
    game.restoreState(st3);

    game.handleInput('p1', { action: 'acquire-property' });
    assert.strictEqual(game.getState().properties[6].ownerId, 'p1');
    assert.strictEqual(game.getState().phase, 'build_decision');
    game.handleInput('p1', { action: 'upgrade-hotel', tileIndex: 6 });
    assert.strictEqual(game.getState().properties[6].houses, 5);
  });

  it('should handle jail bail, jail card, debt resolution, and bankruptcy to win', () => {
    const players = [1, 2, 3, 4].map((i) => makePlayer(`p${i}`, i));
    const game = new MonopolyGame();
    game.initialize('r-jail', players, baseSettings, mockIo);

    const st = game.getState();
    st.players['p1'].inJail = true;
    st.players['p1'].position = 10;
    st.players['p1'].jailFreeCards = 1;
    st.players['p3'].isBankrupt = true;
    st.players['p3'].bankruptOrder = 1;
    st.players['p4'].isBankrupt = true;
    st.players['p4'].bankruptOrder = 2;
    game.restoreState(st);

    game.handleInput('p1', { action: 'use-jail-card' });
    assert.strictEqual(game.getState().players['p1'].inJail, false);
    assert.strictEqual(game.getState().players['p1'].jailFreeCards, 0);

    // Put p1 in debt to p2 with a built property and declare bankruptcy -> p2 gets full debt & p1 buildings reset to empty land!
    const st2 = game.getState();
    const p2CashBefore = st2.players['p2'].cash;
    st2.phase = 'debt_resolution';
    st2.properties[1].ownerId = 'p1';
    st2.properties[1].houses = 3;
    st2.debt = {
      debtorId: 'p1',
      creditorId: 'p2',
      amount: 2_000_000,
      reason: 'Sewa Bundaran HI',
      doublesPendingAfterPay: false,
    };
    game.restoreState(st2);

    game.handleInput('p1', { action: 'declare-bankruptcy' });
    const finalState = game.getState();
    assert.strictEqual(game.isFinished(), true);
    assert.strictEqual(finalState.winnerId, 'p2');
    assert.strictEqual(finalState.players['p2'].cash, p2CashBefore + 2_000_000);
    assert.strictEqual(finalState.properties[1].ownerId, null);
    assert.strictEqual(finalState.properties[1].houses, 0);
    assert.strictEqual(finalState.rankings[0].playerId, 'p2');
  });

  it('should allow building houses after passing START, leaving jail, and acquiring property even with sibling mortgage or doubles roll', () => {
    const players = [1, 2, 3, 4].map((i) => makePlayer(`p${i}`, i));
    const game = new MonopolyGame();
    game.initialize('r-jail-takeover', players, baseSettings, mockIo);

    // Case 1: p1 has passed START, owns mortgaged Blok M (1), left jail, took over Pasar Baru (3, same group) -> can still build house on Pasar Baru!
    const st = game.getState();
    st.players['p1'].hasPassedStart = true;
    st.players['p1'].inJail = false;
    st.players['p1'].position = 3;
    st.players['p1'].cash = 500_000;
    st.properties[1].ownerId = 'p1';
    st.properties[1].isMortgaged = true; // sibling in same brown group is mortgaged!
    st.properties[3].ownerId = 'p2';
    st.properties[3].houses = 0;
    st.phase = 'takeover_decision';
    st.pendingTileIndex = 3;
    st.takeoverCost = 60_000;
    game.restoreState(st);

    game.handleInput('p1', { action: 'acquire-property' });
    assert.strictEqual(game.getState().properties[3].ownerId, 'p1');
    assert.strictEqual(game.getState().phase, 'build_decision');

    game.handleInput('p1', { action: 'build-house', tileIndex: 3 });
    assert.strictEqual(game.getState().properties[3].houses, 1);

    // Case 2: p1 rolled doubles (pendingExtraRoll = true), took over Kemang (6), skipped build -> phase returns to 'roll', still can build on landed tile 6!
    const st2 = game.getState();
    st2.players['p1'].hasPassedStart = true;
    st2.players['p1'].inJail = false;
    st2.players['p1'].position = 6;
    st2.players['p1'].cash = 200_000;
    st2.properties[6].ownerId = 'p2';
    st2.properties[6].houses = 0;
    st2.phase = 'takeover_decision';
    st2.pendingTileIndex = 6;
    st2.takeoverCost = 100_000;
    st2.pendingExtraRoll = true;
    st2.lastMove = {
      seq: 5,
      playerId: 'p1',
      dice: [3, 3],
      total: 6,
      isDouble: true,
      fromTile: 0,
      toTile: 6,
      walkPath: [1, 2, 3, 4, 5, 6],
      passedGo: false,
      sentToJail: false,
      summary: 'test doubles',
    };
    game.restoreState(st2);

    game.handleInput('p1', { action: 'acquire-property' });
    assert.strictEqual(game.getState().phase, 'build_decision');
    game.handleInput('p1', { action: 'skip-build' });
    assert.strictEqual(game.getState().phase, 'roll');

    game.handleInput('p1', { action: 'build-house', tileIndex: 6 });
    assert.strictEqual(game.getState().properties[6].houses, 1);

    // Case 3: Paying rent debt in debt_resolution preserves rentTileIndex so player can still acquire & build if cash allows
    const st3 = game.getState();
    st3.players['p1'].hasPassedStart = true;
    st3.players['p1'].position = 9;
    st3.players['p1'].cash = 200_000;
    st3.properties[9].ownerId = 'p2';
    st3.properties[9].houses = 0;
    st3.phase = 'debt_resolution';
    st3.pendingExtraRoll = false;
    st3.debt = {
      debtorId: 'p1',
      creditorId: 'p2',
      amount: 10_000,
      reason: 'Sewa Menteng',
      doublesPendingAfterPay: false,
      rentTileIndex: 9,
    };
    game.restoreState(st3);

    game.handleInput('p1', { action: 'pay-debt' });
    assert.strictEqual(game.getState().phase, 'takeover_decision');
    game.handleInput('p1', { action: 'acquire-property' });
    assert.strictEqual(game.getState().properties[9].ownerId, 'p1');
    assert.strictEqual(game.getState().phase, 'build_decision');
    game.handleInput('p1', { action: 'build-house', tileIndex: 9 });
    assert.strictEqual(game.getState().properties[9].houses, 1);
  });

  it('should handle BOT skill_card_decision and skill_target_decision (wall, black_hole, relocate_player) automatically in Card Exclusive mode', () => {
    const bot1 = makePlayer('bot1', 1, true);
    const human2 = makePlayer('p2', 2, false);
    const bot3 = makePlayer('bot3', 3, true);
    const bot4 = makePlayer('bot4', 4, true);
    const game = new MonopolyGame();
    game.initialize(
      'r-bot-skills',
      [bot1, human2, bot3, bot4],
      { ...baseSettings, gameMode: 'monopoli-card-exclusive', maxPlayers: 4 },
      mockIo
    );

    // 1. BOT in skill_target_decision for 'wall' -> places wall ahead of opponent and resumes turn cleanly
    const st1 = game.getState();
    st1.players['bot1'].position = 6;
    st1.players['bot1'].hasPassedStart = true;
    st1.players['p2'].position = 11; // opponent at tile 11 -> bot should target ahead of p2 (e.g. 14/15/13/etc.)
    st1.properties[6].ownerId = 'bot1';
    st1.phase = 'skill_target_decision';
    st1.pendingSkillChoice = { playerId: 'bot1', skill: 'wall', sourceTile: 6 };
    st1.pendingSkillLanding = { tileIndex: 6, diceSum: 6, extraAnimMs: 0 };
    game.restoreState(st1);
    (game as any).moveAnimUntil = 0;
    (game as any).botTimer = 0.1;

    game.update(0.5);
    const afterWall = game.getState();
    assert.notStrictEqual(afterWall.phase, 'skill_target_decision');
    assert.strictEqual(afterWall.skillStructures?.length, 1);
    assert.strictEqual(afterWall.skillStructures?.[0].type, 'wall');
    assert.ok(afterWall.skillStructures![0].tileIndex > 11 && afterWall.skillStructures![0].tileIndex <= 17);

    // 2. BOT in skill_target_decision for 'black_hole' -> targets bot's highest-rent owned property (tile 39)
    const st2 = game.getState();
    st2.players['bot1'].position = 6;
    st2.properties[39].ownerId = 'bot1';
    st2.properties[39].houses = 4;
    st2.phase = 'skill_target_decision';
    st2.pendingSkillChoice = { playerId: 'bot1', skill: 'black_hole', sourceTile: 6 };
    st2.pendingSkillLanding = { tileIndex: 6, diceSum: 6, extraAnimMs: 0 };
    game.restoreState(st2);
    (game as any).moveAnimUntil = 0;
    (game as any).botTimer = 0.1;

    game.update(0.5);
    const afterBH = game.getState();
    assert.notStrictEqual(afterBH.phase, 'skill_target_decision');
    const bhStruct = afterBH.skillStructures?.find((s) => s.type === 'black_hole');
    assert.ok(bhStruct, 'Black Hole structure must be created by BOT');
    assert.strictEqual(bhStruct!.destinationTileIndex, 39);

    // 3. BOT in skill_target_decision for 'relocate_player' -> moves opponent on tile 6 onto bot's hotel/property (tile 39)
    const st3 = game.getState();
    st3.players['bot1'].position = 6;
    st3.players['p2'].position = 6;
    st3.properties[39].ownerId = 'bot1';
    st3.properties[39].houses = 5;
    st3.phase = 'skill_target_decision';
    st3.pendingSkillChoice = { playerId: 'bot1', skill: 'relocate_player', sourceTile: 6 };
    st3.pendingSkillLanding = { tileIndex: 6, diceSum: 6, extraAnimMs: 0 };
    game.restoreState(st3);
    (game as any).moveAnimUntil = 0;
    (game as any).botTimer = 0.1;

    game.update(0.5);
    const afterRelocate = game.getState();
    assert.notStrictEqual(afterRelocate.phase, 'skill_target_decision');
    assert.strictEqual(afterRelocate.players['p2'].position, 39);

    // 4. BOT in skill_card_decision -> automatically swaps stronger incoming skill card ('instant_hotel') or skips cleanly
    const st4 = game.getState();
    st4.players['bot1'].skillCards = ['relocate_player', 'wall'];
    st4.players['bot1'].position = 1;
    st4.phase = 'skill_card_decision';
    st4.pendingSkillCard = 'instant_hotel';
    st4.pendingSkillLanding = { tileIndex: 1, diceSum: 5, extraAnimMs: 0 };
    game.restoreState(st4);
    (game as any).moveAnimUntil = 0;
    (game as any).botTimer = 0.1;

    game.update(0.5);
    const afterCard = game.getState();
    assert.notStrictEqual(afterCard.phase, 'skill_card_decision');
    assert.ok(afterCard.players['bot1'].skillCards.includes('instant_hotel'));
  });

  it('should complete a full 6-bot automated Monopoly simulation until winner is crowned', () => {
    const bots = [1, 2, 3, 4, 5, 6].map((i) => makePlayer(`bot${i}`, i, true));
    const game = new MonopolyGame();
    game.initialize('r-sim-6', bots, { ...baseSettings, gameMode: 'monopoli-klasik', maxPlayers: 6 }, mockIo);
    game.start();

    let ticks = 0;
    const maxTicks = 60000;
    while (!game.isFinished() && ticks < maxTicks) {
      // Clear move animation lock in simulation so bots proceed immediately
      const st = game.getState();
      if (st.moveAnimUntil) {
        (game as any).moveAnimUntil = 0;
      }
      if (st.auction) {
        (game as any).auction.expiresAt = 0;
      }
      game.update(1.5);
      ticks++;
    }

    assert.strictEqual(game.isFinished(), true, `Simulation did not finish within ${maxTicks} ticks`);
    const results = game.getResults();
    assert.ok(results.winner, 'Winner must exist');
    assert.strictEqual(results.rankings.length, 6);
    assert.strictEqual(results.rankings[0].rank, 1);
  });

  it('should complete a full 4-bot Fast Mode Monopoly simulation until winner is crowned', () => {
    const bots = [1, 2, 3, 4].map((i) => makePlayer(`bot${i}`, i, true));
    const game = new MonopolyGame();
    game.initialize('r-sim-4', bots, { ...baseSettings, gameMode: 'monopoli-cepat', maxPlayers: 4 }, mockIo);
    game.start();

    let ticks = 0;
    const maxTicks = 40000;
    while (!game.isFinished() && ticks < maxTicks) {
      const st = game.getState();
      if (st.moveAnimUntil) {
        (game as any).moveAnimUntil = 0;
      }
      if (st.auction) {
        (game as any).auction.expiresAt = 0;
      }
      game.update(1.5);
      ticks++;
    }

    assert.strictEqual(game.isFinished(), true, `Fast simulation did not finish within ${maxTicks} ticks`);
    const results = game.getResults();
    assert.ok(results.winner, 'Winner must exist');
    assert.strictEqual(results.rankings.length, 4);
  });

  it('should complete a full 4-bot Card Exclusive Monopoly simulation without stalling on skills', () => {
    const bots = [1, 2, 3, 4].map((i) => makePlayer(`bot${i}`, i, true));
    const game = new MonopolyGame();
    game.initialize('r-sim-exc', bots, { ...baseSettings, gameMode: 'monopoli-card-exclusive', maxPlayers: 4 }, mockIo);
    game.start();

    let ticks = 0;
    const maxTicks = 50000;
    while (!game.isFinished() && ticks < maxTicks) {
      const st = game.getState();
      if (st.moveAnimUntil) {
        (game as any).moveAnimUntil = 0;
      }
      if (st.auction) {
        (game as any).auction.expiresAt = 0;
      }
      game.update(1.5);
      ticks++;
    }

    assert.strictEqual(game.isFinished(), true, `Card Exclusive simulation did not finish within ${maxTicks} ticks`);
    const results = game.getResults();
    assert.ok(results.winner, 'Winner must exist');
    assert.strictEqual(results.rankings.length, 4);
  });
});
