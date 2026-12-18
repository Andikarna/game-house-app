export type GameId = 'panjat-pinang' | 'ludo' | 'snake-ladder' | 'uno' | 'monopoli' | 'impostor-desa' | 'obstacle-race' | 'card-battle' | 'mini-battle-arena' | 'hidden-team' | 'carrom';

export type GameMode = 'classic-race' | 'survival-climb' | 'skill-battle' | 'classic' | 'quick' | 'snake-classic' | 'snake-quick' | 'snake-hard' | 'uno-classic' | 'uno-stack' | 'uno-chaos' | 'uno-tag-team' | 'monopoli-klasik' | 'monopoli-cepat' | 'monopoli-card-exclusive' | 'impostor-classic' | 'hidden-team-standard' | 'hidden-team-4r' | 'hidden-team-5r' | 'hidden-team-6r' | 'carrom-doubles' | 'carrom-ffa-5' | 'carrom-ffa-6';

export type RoomStatus = 'lobby' | 'countdown' | 'in-game' | 'finished';

export type AvatarId = 
  | 'budi' 
  | 'ujang' 
  | 'rara' 
  | 'koko' 
  | 'jaya' 
  | 'bayu' 
  | 'siti' 
  | 'jago'
  | 'luna'
  | 'bima'
  | 'nala'
  | 'rama'
  | 'climber-red' 
  | 'climber-blue' 
  | 'climber-green' 
  | 'climber-yellow' 
  | 'climber-purple' 
  | 'climber-orange';

export interface Player {
  id: string; // Unique session ID
  socketId: string;
  nickname: string;
  avatar: AvatarId;
  isHost: boolean;
  isReady: boolean;
  isConnected: boolean;
  joinedAt: number;
  isBot?: boolean;
  score?: number;
  /** Timestamp aktivitas terakhir (input/chat/vote). Dipakai untuk deteksi AFK. */
  lastActiveAt?: number;
  /** Timestamp terakhir terlihat (polling REST). Dipakai untuk deteksi disconnect. */
  lastSeenAt?: number;
}

export interface RoomSettings {
  name: string;
  gameId: GameId;
  gameMode: GameMode;
  maxPlayers: number;
  durationSeconds: number;
  isPrivate: boolean;
  impostorCategories?: ImpostorCategory[];
}

export interface RoomInfo {
  id: string;
  code: string;
  settings: RoomSettings;
  status: RoomStatus;
  hostId: string;
  players: Player[];
  createdAt: number;
}

export interface PublicRoomSummary {
  code: string;
  name: string;
  gameId: GameId;
  gameMode: string;
  status: RoomStatus;
  maxPlayers: number;
  playerCount: number;
  hostNickname: string | null;
  playersPreview?: Array<{
    nickname: string;
    avatar: AvatarId;
    isHost?: boolean;
    isBot?: boolean;
  }>;
  createdAt: number;
}

export type SkillType = 
  | 'iron_grip'
  | 'super_climb'
  | 'recovery'
  | 'banana_trap'
  | 'wind_boost'
  | 'legendary_climber';

export interface SkillDefinition {
  type: SkillType;
  name: string;
  description: string;
  cooldownSeconds: number;
  durationSeconds: number;
  energyCost?: number;
  isUltimate?: boolean;
  icon: string;
  keybind: string;
}

export interface ActiveEffect {
  type: SkillType;
  durationRemaining: number;
}

export type ArenaEventType = 'none' | 'angin_kencang' | 'oli_tumpah' | 'sorak_warga';

export interface ArenaEventState {
  type: ArenaEventType;
  label: string;
  description: string;
  remainingSeconds: number;
}

export interface CharacterTraitDefinition {
  id: string;
  name: string;
  badge: string;
  description: string;
  color: string;
  climbSpeedMult?: number;
  staminaRegenMult?: number;
  windResistMult?: number; // e.g., 0.75 means 25% less drift
  energyGainMult?: number;
  cooldownMult?: number;
  stunDurationMult?: number;
  startingEnergy?: number;
}

export interface ClimberInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  recovery: boolean;
  timestamp: number;
}

export interface TrapObject {
  id: string;
  placedByPlayerId: string;
  heightPercentage: number; // 0 - 100
  lane: number; // 0 - 7
  createdAt: number;
  durationSeconds: number;
}

export interface ClimberPlayerState {
  playerId: string;
  lane: number; // Horizontal lane/offset around pole
  height: number; // 0 to 100 (% of pole)
  targetHeight: number;
  stamina: number; // 0 to 100
  balance: number; // -100 to +100 (0 is perfect center)
  grip: number; // 0 to 100
  climbingSpeed: number;
  energy: number; // 0 to 100 (charges over time / successful climbs)
  isClimbing: boolean;
  isSlipping: boolean;
  isStunned: boolean;
  stunTimer: number; // seconds remaining in stun
  activeEffects: ActiveEffect[];
  skillCooldowns: Record<SkillType, number>; // seconds remaining
  fallCount: number;
  skillsUsedCount: number;
  finishedAt?: number; // timestamp when reached 100%
  rank?: number;
  trapShieldCount?: number; // absorbs banana traps (from Iron Grip)
  traitId?: string;
  lastActionBadge?: {
    text: string;
    color: string;
    at: number;
  };
}

export interface PanjatPinangGameState {
  gameId: 'panjat-pinang';
  gameMode: GameMode;
  status: RoomStatus;
  countdown: number;
  timerSecondsRemaining: number;
  totalDurationSeconds: number;
  climbers: Record<string, ClimberPlayerState>;
  traps: TrapObject[];
  winnerId: string | null;
  rankings: PlayerGameResult[];
  environmentSlipperiness: number; // increases in survival mode
  activeEvent?: ArenaEventState;
  windDirection?: number; // -1 to +1 normalized gust direction
}

export interface PlayerGameResult {
  playerId: string;
  nickname: string;
  avatar: AvatarId;
  rank: number;
  finalHeight: number;
  completionTimeSeconds?: number;
  fallCount: number;
  skillsUsedCount: number;
  score: number;
  teamId?: 'A' | 'B';
}

export interface GameResultData {
  gameId: GameId;
  gameMode: GameMode;
  winner: PlayerGameResult | null;
  winnerTeam?: 'A' | 'B' | null;
  rankings: PlayerGameResult[];
  endedAt: number;
}

// =========================================================================
// LUDO BOARD GAME TYPES
// =========================================================================

export type LudoColor = 'red' | 'blue' | 'purple' | 'green' | 'yellow' | 'orange';

export type LudoTokenState = 'base' | 'track' | 'home-stretch' | 'finished';

export interface LudoToken {
  id: number; // 0, 1, 2, 3
  color: LudoColor;
  state: LudoTokenState;
  stepCount: number; // 0 = base; square: 1-51 track, 52-56 home stretch, 57 finished; hex: 1-77 track, 78-82 home stretch, 83 finished
  trackPosition: number; // 0..51 (square) or 0..77 (hex) on global track when state === 'track'
}

export interface LudoPlayerState {
  playerId: string;
  nickname: string;
  avatar: AvatarId;
  color: LudoColor;
  tokens: LudoToken[];
  finishedCount: number; // 0 to 4 tokens finished
  rank?: number;
  hasRolled: boolean;
  canRoll: boolean;
  consecutiveSixes: number;
  isConnected: boolean;
  isBot?: boolean;
}

export interface LudoGameState {
  gameId: 'ludo';
  gameMode: GameMode;
  stateVersion?: number;
  boardLayout?: 'square' | 'hex';
  status: RoomStatus;
  currentTurnPlayerId: string;
  currentTurnColor: LudoColor;
  diceValue: number | null; // 1 to 6
  isRolling: boolean;
  hasRolled?: boolean;
  turnTimeRemaining: number;
  turnStartedAt?: number | null;
  rolledAt?: number | null;
  passAt?: number | null;
  consecutiveSixes?: number;
  players: Record<string, LudoPlayerState>;
  playerOrder: string[]; // List of playerIds in turn order
  validMoves: number[]; // Token indices (0 to 3) that current player can move
  lastMoveNotice?: string;
  winnerId: string | null;
  rankings: PlayerGameResult[];
}

export type LudoInput = 
  | { action: 'roll-dice' }
  | { action: 'move-token'; tokenIndex: number }
  | { action: 'pass-turn' };

// =========================================================================
// SNAKES & LADDERS (ULAR TANGGA 2.5D) TYPES
// =========================================================================

export type SnakeLadderColor = LudoColor;

export interface SnakeLink {
  id: string;
  from: number; // Head tile (higher number, e.g. 99)
  to: number;   // Tail tile (lower number, e.g. 61)
  name: string;
  bodyColor: string;
  accentColor: string;
  bellyColor: string;
  pattern: 'diamonds' | 'stripes' | 'spots';
}

export interface LadderLink {
  id: string;
  from: number; // Bottom tile (lower number)
  to: number;   // Top tile (higher number)
  name: string;
}

export interface SnakeLadderTrigger {
  type: 'ladder' | 'snake';
  linkId: string;
  from: number;
  to: number;
  name: string;
}

export interface SnakeLadderMoveEvent {
  seq: number;
  playerId: string;
  diceValue: number;
  fromTile: number;
  walkPath: number[];
  bouncedAt100: boolean;
  trigger?: SnakeLadderTrigger;
  toTile: number;
  bonusRoll: boolean;
  forfeitedThreeSixes?: boolean;
  boardMutation?: {
    stage: 1 | 2 | 3;
    message: string;
    roamingMoved?: boolean;
  };
  timestamp: number;
}

export interface SnakeLadderPlayerState {
  playerId: string;
  nickname: string;
  avatar: AvatarId;
  color: SnakeLadderColor;
  position: number; // 0 = start pad, 1..100 = board tile
  rank?: number;
  laddersClimbed: number;
  snakesBitten: number;
  rollsCount: number;
  consecutiveSixes: number;
  canRoll: boolean;
  isConnected: boolean;
  isBot?: boolean;
}

export interface SnakeLadderGameState {
  gameId: 'snake-ladder';
  gameMode: GameMode;
  stateVersion?: number;
  status: RoomStatus;
  currentTurnPlayerId: string;
  currentTurnColor: SnakeLadderColor;
  diceValue: number | null;
  hasRolled: boolean;
  turnTimeRemaining: number;
  turnStartedAt?: number | null;
  rolledAt?: number | null;
  moveAnimUntil?: number | null;
  consecutiveSixes?: number;
  players: Record<string, SnakeLadderPlayerState>;
  playerOrder: string[];
  lastMove: SnakeLadderMoveEvent | null;
  lastMoveNotice?: string;
  snakes?: SnakeLink[];
  ladders?: LadderLink[];
  hardModeStage?: 0 | 1 | 2 | 3;
  lastShuffleMilestone?: number;
  minPlayerRolls?: number;
  roamingSnakeId?: string | null;
  winnerId: string | null;
  rankings: PlayerGameResult[];
}

export type SnakeLadderInput =
  | { action: 'roll-dice' };

// =========================================================================
// IMPOSTOR DESA GAME TYPES
// =========================================================================

export type ImpostorCategory = 
  | 'pertanian'
  | 'hewan'
  | 'pasar-desa'
  | 'kehidupan-desa'
  | 'makanan'
  | 'perkakas-alat'
  | 'alam-geografi'
  | 'permainan-tradisional'
  | 'kesenian-budaya'
  | 'transportasi-desa';

export type ImpostorPhase = 
  | 'role-reveal'
  | 'clue'
  | 'discussion'
  | 'voting'
  | 'revote'
  | 'impostor-guess'
  | 'result';

export type ImpostorPlayerRole = 'villager' | 'impostor';

export interface ImpostorPlayerPublic {
  id: string;
  nickname: string;
  avatar: AvatarId;
  isConnected: boolean;
  isReadyForRole: boolean;
  hasGivenClue: boolean;
  hasVoted: boolean;
  isEliminated?: boolean;
  isHost?: boolean;
  isBot?: boolean;
  score?: number;
}

export interface ImpostorClueEntry {
  playerId: string;
  nickname: string;
  avatar: AvatarId;
  clue: string;
  turnNumber: number;
}

export interface ImpostorChatMessage {
  id: string;
  playerId: string;
  nickname: string;
  avatar: AvatarId;
  message: string;
  timestamp: number;
}

export interface ImpostorVoteSummary {
  candidateId: string;
  candidateNickname: string;
  candidateAvatar: AvatarId;
  voteCount: number;
  voterIds: string[];
}

export interface ImpostorPrivateRoleData {
  playerId: string;
  role: ImpostorPlayerRole;
  category: string;
  categoryLabel: string;
  secretWord?: string; // Not sent to the impostor!
  allCategories?: string[];
  camouflageThemes?: string[]; // Subtle thematic traits for disguise or villager tactics
}

export interface ImpostorLeaderboardEntry {
  playerId: string;
  nickname: string;
  avatar: AvatarId;
  role: ImpostorPlayerRole;
  isWinner: boolean;
  pointsAdded: number;
  totalScore: number;
}

export interface ImpostorResultData {
  winner: 'villagers' | 'impostor';
  winReason: string;
  impostorPlayerId: string;
  impostorNickname: string;
  impostorAvatar: AvatarId;
  secretWord: string;
  category: string;
  categoryLabel: string;
  votes: Record<string, string>; // voterId -> targetId
  voteSummaries: ImpostorVoteSummary[];
  impostorGuess?: string | null;
  guessIsCorrect?: boolean;
  awardedScores?: Record<string, number>;
  leaderboard?: ImpostorLeaderboardEntry[];
}

export interface ImpostorPublicGameState {
  gameId: 'impostor-desa';
  gameMode: GameMode;
  status: RoomStatus;
  phase: ImpostorPhase;
  phaseTimeRemaining: number;
  phaseTotalTime: number;
  roundNumber: number;
  category: ImpostorCategory;
  categoryLabel: string;
  players: Record<string, ImpostorPlayerPublic>;
  playerOrder: string[]; // Clue turn order
  currentClueTurnIndex: number;
  currentTurnPlayerId: string | null;
  clues: ImpostorClueEntry[];
  eligibleCandidateIds: string[]; // For voting & revote
  votedPlayerIds: string[]; // Only list of playerIds who submitted vote (secret!)
  chatMessages?: ImpostorChatMessage[];
  caughtImpostorId: string | null;
  impostorGuess?: string | null;
  guessIsCorrect?: boolean;
  winner: 'villagers' | 'impostor' | null;
  winReason?: string;
  resultData?: ImpostorResultData | null;
}

export type ImpostorInput = 
  | { action: 'ready-role' }
  | { action: 'submit-clue'; clue: string }
  | { action: 'start-voting' }
  | { action: 'submit-vote'; targetPlayerId: string }
  | { action: 'submit-guess'; guessedWord: string }
  | { action: 'send-chat'; message: string };

// =========================================================================
// UNO PARTY (4 - 10 PLAYERS) TYPES
// =========================================================================

export type UnoColor = 'red' | 'blue' | 'green' | 'yellow';
export type UnoCardColor = UnoColor | 'wild';
export type UnoCardValue =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | 'skip'
  | 'reverse'
  | 'draw2'
  | 'wild'
  | 'wild_draw4';

export interface UnoCard {
  id: string;
  color: UnoCardColor;
  value: UnoCardValue;
}

export type UnoTeamId = 'A' | 'B';

export type UnoFxType =
  | 'start'
  | 'play'
  | 'draw'
  | 'skip'
  | 'reverse'
  | 'draw2'
  | 'wild'
  | 'wild_draw4'
  | 'reveal'
  | 'uno'
  | 'catch'
  | 'swap'
  | 'rotate'
  | 'timeout'
  | 'win';

export interface UnoActionFx {
  seq: number;
  type: UnoFxType;
  actorId: string;
  actorNickname?: string;
  targetId?: string;
  targetNickname?: string;
  card?: UnoCard;
  chosenColor?: UnoColor;
  drawCount?: number;
  direction?: 1 | -1;
  message: string;
  timestamp: number;
}

export interface UnoPendingWildReveal {
  actorId: string;
  actorNickname: string;
  targetPlayerId: string;
  targetNickname: string;
  targetTeam?: UnoTeamId;
  revealedHand: UnoCard[];
  startedAt: number;
  revealEndsAt: number;
  colorPickDeadlineAt: number;
}

export interface UnoPlayerPublic {
  playerId: string;
  nickname: string;
  avatar: AvatarId;
  seatIndex: number;
  teamId?: UnoTeamId;
  cardCount: number;
  calledUno: boolean;
  unoPreArmed?: boolean;
  lastAction?: string;
  isConnected: boolean;
  isBot?: boolean;
  score: number;
  rank?: number;
}

export interface UnoGameState {
  gameId: 'uno';
  gameMode: GameMode;
  stateVersion: number;
  status: RoomStatus;
  playerOrder: string[];
  players: Record<string, UnoPlayerPublic>;
  currentTurnPlayerId: string;
  direction: 1 | -1;
  activeColor: UnoColor;
  topCard: UnoCard;
  recentDiscards: UnoCard[];
  drawPileCount: number;
  pendingDrawCount: number;
  pendingDrawType: 'draw2' | 'wild_draw4' | null;
  drawnPlayableCardId: string | null;
  pendingWildReveal?: UnoPendingWildReveal | null;
  winnerTeam?: UnoTeamId | null;
  turnTimeRemaining: number;
  turnStartedAt: number;
  turnDurationSeconds: number;
  turnCount: number;
  startedAt: number;
  lastFx: UnoActionFx | null;
  lastMoveNotice: string;
  winnerId: string | null;
  rankings: PlayerGameResult[];
  myHand?: UnoCard[];
  playableCardIds?: string[];
  privateHands?: Record<string, UnoCard[]>;
  privateDeck?: UnoCard[];
  privateDiscardPile?: UnoCard[];
}

export type UnoInput =
  | { action: 'play-card'; cardId: string; chosenColor?: UnoColor; targetPlayerId?: string }
  | { action: 'choose-wild-color'; chosenColor: UnoColor }
  | { action: 'draw-card' }
  | { action: 'pass-turn' }
  | { action: 'call-uno' }
  | { action: 'catch-uno'; targetPlayerId: string };

export interface UnoLeaderboardEntry {
  nickname: string;
  avatar: AvatarId;
  wins: number;
  matches_played: number;
  total_score: number;
  uno_shouts: number;
  updated_at?: string;
}

export type AnyGameState = PanjatPinangGameState | LudoGameState | SnakeLadderGameState | UnoGameState | MonopolyGameState | ImpostorPublicGameState;

// =========================================================================
// MONOPOLI NUSANTARA (4 - 6 PLAYERS) TYPES
// =========================================================================

export type MonopolyColor = 'red' | 'blue' | 'purple' | 'green' | 'yellow' | 'orange';

export type MonopolyColorGroup =
  | 'brown'
  | 'lightblue'
  | 'pink'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'darkblue';

export type MonopolyTileType =
  | 'go'
  | 'property'
  | 'railroad'
  | 'utility'
  | 'tax'
  | 'chance'
  | 'community'
  | 'jail'
  | 'free-parking'
  | 'go-to-jail';

export interface MonopolyTileDef {
  index: number;
  name: string;
  shortName: string;
  cityBadge?: string;
  subtitle?: string;
  type: MonopolyTileType;
  group?: MonopolyColorGroup;
  price?: number;
  mortgageValue?: number;
  houseCost?: number;
  rent?: number[];
  taxAmount?: number;
}

export interface MonopolyPropertyState {
  tileIndex: number;
  ownerId: string | null;
  houses: number; // 0-4 houses, 5 = hotel
  isMortgaged: boolean;
}

export type MonopolyCardEffect =
  | 'move_to'
  | 'move_nearest_railroad'
  | 'move_nearest_utility'
  | 'move_back'
  | 'go_to_jail'
  | 'gain_cash'
  | 'pay_cash'
  | 'repairs'
  | 'pay_each_player'
  | 'collect_each_player'
  | 'jail_free'
  | 'fine_free';

export type MonopolyHeldCardType = 'free_fine' | 'free_jail';

export interface MonopolyCardDef {
  id: string;
  deck: 'chance' | 'community';
  title: string;
  description: string;
  effect: MonopolyCardEffect;
  amount?: number;
  targetTile?: number;
  perHouse?: number;
  perHotel?: number;
}

export interface MonopolyPlayerState {
  playerId: string;
  nickname: string;
  avatar: AvatarId;
  color: MonopolyColor;
  position: number; // 0..39
  hasPassedStart: boolean;
  cash: number;
  inJail: boolean;
  jailTurns: number;
  jailFreeCards: number;
  heldCard: MonopolyHeldCardType | null;
  skillCards: MonopolySkillId[];
  isBankrupt: boolean;
  bankruptOrder?: number;
  consecutiveDoubles: number;
  netWorth: number;
  rank?: number;
  isConnected: boolean;
  isBot?: boolean;
}

export type MonopolySkillId = 'free_toll' | 'instant_hotel' | 'black_hole' | 'magnet' | 'wall' | 'relocate_player';
export interface MonopolySkillStructure { id: string; ownerId: string; type: 'black_hole' | 'wall'; tileIndex: number; destinationTileIndex?: number; }
export interface MonopolySkillEffectEvent { skill: MonopolySkillId; tileIndex: number; targetTileIndex?: number; triggeredAt: number; }

export type MonopolyTurnPhase =
  | 'roll'
  | 'skill_use_decision'
  | 'skill_card_decision'
  | 'skill_target_decision'
  | 'draw_card_decision'
  | 'card_swap_decision'
  | 'fine_decision'
  | 'buy_decision'
  | 'build_decision'
  | 'takeover_decision'
  | 'debt_resolution'
  | 'turn_end'
  | 'finished';

export interface MonopolyAuctionState {
  tileIndex: number;
  highestBid: number;
  highestBidderId: string | null;
  passedPlayerIds: string[];
  activeBidderIds: string[];
  expiresAt: number;
  roundCount: number;
}

export interface MonopolyTradeOffer {
  id: string;
  fromPlayerId: string;
  toPlayerId: string;
  offerCash: number;
  offerProperties: number[];
  offerJailCards: number;
  requestCash: number;
  requestProperties: number[];
  requestJailCards: number;
  createdAt: number;
  expiresAt: number;
}

export interface MonopolyDebtState {
  debtorId: string;
  creditorId: string | 'bank';
  amount: number;
  reason: string;
  doublesPendingAfterPay: boolean;
  rentTileIndex?: number | null;
  forcedSkillRent?: boolean;
}

export interface MonopolyMoveEvent {
  seq: number;
  playerId: string;
  dice: [number, number];
  total: number;
  isDouble: boolean;
  fromTile: number;
  toTile: number;
  walkPath: number[];
  passedGo: boolean;
  sentToJail: boolean;
  cardDrawn?: MonopolyCardDef | null;
  summary: string;
}

export interface MonopolyLogEntry {
  id: string;
  text: string;
  type: 'move' | 'buy' | 'rent' | 'card' | 'build' | 'jail' | 'auction' | 'trade' | 'bankrupt' | 'system';
  timestamp: number;
}

export interface MonopolyGameState {
  gameId: 'monopoli';
  gameMode: GameMode;
  stateVersion: number;
  status: RoomStatus;
  turnNumber: number;
  currentTurnPlayerId: string;
  currentTurnColor: MonopolyColor;
  phase: MonopolyTurnPhase;
  dice: [number, number] | null;
  hasRolledThisTurn: boolean;
  pendingExtraRoll: boolean;
  pendingTileIndex: number | null;
  takeoverCost?: number | null;
  buildableTileIndex?: number | null;
  builtTilesThisTurn?: number[];
  pendingCardDeck?: 'chance' | 'community' | null;
  pendingHeldCard?: MonopolyHeldCardType | null;
  pendingSkillCard?: MonopolySkillId | null;
  pendingSkillChoice?: { playerId: string; skill: MonopolySkillId; sourceTile: number } | null;
  pendingSkillLanding?: { tileIndex: number; diceSum: number; extraAnimMs: number; options?: { railroadMultiplier?: number; utilityTenX?: boolean }; skipFreeToll?: boolean } | null;
  pendingSkillRentQueue?: { playerId: string; tileIndex: number }[];
  pendingSkillRentActorId?: string | null;
  pendingFine?: {
    amount: number;
    reason: string;
    addToFreeParking: boolean;
    isJailBail?: boolean;
    creditorId?: string | 'bank';
    rentTileIndex?: number | null;
    payAllPlayersEach?: number | null;
  } | null;
  turnTimeRemaining: number;
  turnStartedAt: number;
  moveAnimUntil: number | null;
  availableHouses: number;
  availableHotels: number;
  freeParkingPot: number;
  players: Record<string, MonopolyPlayerState>;
  playerOrder: string[];
  properties: Record<number, MonopolyPropertyState>;
  skillStructures: MonopolySkillStructure[];
  lastSkillEffect?: MonopolySkillEffectEvent | null;
  auction: MonopolyAuctionState | null;
  pendingTrade: MonopolyTradeOffer | null;
  debt: MonopolyDebtState | null;
  lastCard: MonopolyCardDef | null;
  lastMove: MonopolyMoveEvent | null;
  lastMoveNotice: string;
  logs: MonopolyLogEntry[];
  winnerId: string | null;
  rankings: PlayerGameResult[];
}

export type MonopolyInput =
  | { action: 'use-skill'; use: boolean }
  | { action: 'replace-skill-card'; replaceIndex: number }
  | { action: 'skip-skill-card' }
  | { action: 'select-skill-target'; targetTile: number }
  | { action: 'roll-dice' }
  | { action: 'draw-card' }
  | { action: 'replace-held-card'; replace: boolean }
  | { action: 'resolve-fine-card'; useCard: boolean }
  | { action: 'pay-jail-bail' }
  | { action: 'use-jail-card' }
  | { action: 'buy-property' }
  | { action: 'skip-buy' }
  | { action: 'acquire-property' }
  | { action: 'skip-takeover' }
  | { action: 'skip-build' }
  | { action: 'build-house'; tileIndex: number }
  | { action: 'upgrade-hotel'; tileIndex: number }
  | { action: 'sell-house'; tileIndex: number }
  | { action: 'sell-property'; tileIndex: number }
  | { action: 'mortgage-property'; tileIndex: number }
  | { action: 'unmortgage-property'; tileIndex: number }
  | {
      action: 'propose-trade';
      toPlayerId: string;
      offerCash: number;
      offerProperties: number[];
      offerJailCards: number;
      requestCash: number;
      requestProperties: number[];
      requestJailCards: number;
    }
  | { action: 'respond-trade'; accept: boolean }
  | { action: 'cancel-trade' }
  | { action: 'pay-debt' }
  | { action: 'declare-bankruptcy' }
  | { action: 'end-turn' };

// =========================================================================
// IN-GAME EMOTES SYSTEM
// =========================================================================

export type EmoteId = 
  | 'ggwp'
  | 'aaghh'
  | 'hahaha'
  | 'ez'
  | 'cepat'
  | 'otw'
  | 'santuy'
  | 'capekk'
  | 'trap'
  | 'sorry'
  | 'puyeng'
  | 'wush'
  | 'wow'
  | 'ampun'
  | 'jagoan'
  | 'licin'
  | 'merosot'
  | 'rip'
  | 'awas'
  | 'merdeka'
  | 'juara'
  | 'dakap'
  | 'tanya'
  | 'pelicin';

export type EmoteCategory = 'all' | 'reaction' | 'taunt' | 'gameplay' | 'festival';

export interface EmoteDefinition {
  id: EmoteId;
  label: string;
  category: 'reaction' | 'taunt' | 'gameplay' | 'festival';
  character?: string;
  image: string;
  description: string;
}

export interface ActiveEmoteEvent {
  id: string; // unique random instance ID
  playerId: string;
  nickname: string;
  avatar: AvatarId;
  emoteId: EmoteId;
  timestamp: number;
}

// ==========================================
// HIDDEN TEAM: SECRET ROLE TYPES
// ==========================================

export type HiddenTeamFaction = 'RED' | 'BLUE' | 'NEUTRAL';

export type HiddenTeamRole =
  | 'ROLE_1_SWAPPER'      // Role 1 — Role Ability Swapper
  | 'ROLE_2_ROLLER'       // Role 2 — Voting Eligibility Roller
  | 'ROLE_3_MULTIPLIER'   // Role 3 — Vote Multiplier
  | 'ROLE_4_INSPECTOR'    // Role 4 — Vote Inspector
  | 'ROLE_5_SELECTOR'     // Role 5 — Main Card Selector
  | 'ROLE_6_CARD_SWAPPER';// Role 6 — Full Vote Card Swapper

export type HiddenTeamPhase =
  | 'MATCH_WAITING'
  | 'MATCH_INITIALIZING'
  | 'ROUND_INITIALIZING'
  | 'MAIN_CARD_SELECTION'
  | 'ACTION_PHASE'
  | 'VOTING_SUBMISSION'
  | 'VOTE_MANIPULATION'
  | 'ROUND_RESOLUTION'
  | 'NEXT_ROUND'
  | 'MATCH_RESOLUTION'
  | 'MATCH_FINISHED';

export interface VoteCard {
  id: string;
  faction: HiddenTeamFaction;
  title: string;
  description: string;
}

export interface MainCard {
  id: string;
  title: string;
  scenario: string;
  teamFlag: HiddenTeamFaction;
  description: string;
  illustration: string;
  roundObjective: string;
}

export interface HiddenTeamPlayerPublic {
  id: string;
  nickname: string;
  avatar: AvatarId;
  slotNumber: number; // Fixed turn slot 1-6
  isConnected: boolean;
  isBot: boolean;
  hasActedThisSlot: boolean;
  hasSubmittedVotes: boolean;
}

export interface HiddenTeamPlayerPrivate {
  playerId: string;
  team: HiddenTeamFaction;
  slotNumber: number;
  currentRole: HiddenTeamRole;
  originalRole: HiddenTeamRole;
  voteCards: VoteCard[];
  role2CanVote: boolean | null;
  role4InspectedCard: VoteCard | null;
  role5CandidateCards: MainCard[] | null;
  hasActed: boolean;
  hasSubmittedVotes: boolean;
}

export type HiddenTeamActionPayload =
  | { action: 'pass' }
  | { action: 'role_1_swap'; targetPlayerIdA: string; targetPlayerIdB: string }
  | { action: 'role_2_roll' }
  | { action: 'role_3_multiply'; targetPlayerId: string }
  | { action: 'role_4_inspect'; decision: 'KEEP' | 'DISCARD' }
  | { action: 'role_5_select'; selectedCardId: string }
  | { action: 'role_6_swap_cards'; targetPlayerIdA: string; targetPlayerIdB: string };

export interface HiddenTeamRoundResult {
  roundNumber: number;
  activeMainCard: MainCard; // Team flag revealed at round resolution
  originalVotes: { RED: number; BLUE: number; NEUTRAL: number };
  bonusVotes: { RED: number; BLUE: number; NEUTRAL: number };
  discardedVotes: { RED: number; BLUE: number; NEUTRAL: number };
  finalVotes: { RED: number; BLUE: number; NEUTRAL: number };
  winningTeam: HiddenTeamFaction | null;
  isTieOrNoWin: boolean;
  reason: string;
  roundWinsSoFar: { RED: number; BLUE: number; NEUTRAL: number };
}

export interface HiddenTeamPlayerIdentityReveal {
  playerId: string;
  nickname: string;
  avatar: AvatarId;
  slotNumber: number;
  team: HiddenTeamFaction;
  originalRole: HiddenTeamRole;
  finalRole: HiddenTeamRole;
}

export interface HiddenTeamMatchResult {
  winner: HiddenTeamFaction | 'DRAW';
  finalRoundWins: { RED: number; BLUE: number; NEUTRAL: number };
  totalRounds: number;
  playerIdentities: HiddenTeamPlayerIdentityReveal[];
  roundHistory: HiddenTeamRoundResult[];
}

export interface HiddenTeamPublicGameState {
  gameId: 'hidden-team';
  matchId: string;
  roundNumber: number;
  totalRounds: number;
  phase: HiddenTeamPhase;
  phaseTimer: number;
  phaseTotalTime: number;
  currentTurnSlot: number; // 1-6
  activeMainCard: (Omit<MainCard, 'teamFlag'> & { teamFlag?: HiddenTeamFaction }) | null;
  players: Record<string, HiddenTeamPlayerPublic>;
  playerSlots: string[]; // [slot1PlayerId, slot2PlayerId, ..., slot6PlayerId]
  roundWins: { RED: number; BLUE: number; NEUTRAL: number };
  currentRoundResult: HiddenTeamRoundResult | null;
  matchResult: HiddenTeamMatchResult | null;
  recentLogs: string[];
}

export interface ChatMessage {
  id: string;
  playerId: string;
  nickname: string;
  color?: LudoColor | string;
  avatar: AvatarId;
  message: string;
  timestamp: number;
}

export interface VoteKickState {
  targetPlayerId: string;
  targetNickname: string;
  targetColor?: string;
  initiatedByPlayerId: string;
  initiatedByNickname: string;
  votes: Record<string, 'yes' | 'no'>;
  yesCount: number;
  noCount: number;
  requiredVotes: number;
  expiresAt: number;
}


