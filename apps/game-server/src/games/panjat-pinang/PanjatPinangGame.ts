import { 
  GameId, 
  GameMode, 
  RoomSettings, 
  Player, 
  PanjatPinangGameState, 
  ClimberPlayerState, 
  TrapObject, 
  SkillType, 
  ArenaEventType,
  GameResultData, 
  PlayerGameResult,
  ClimberInput,
  PHYSICS_CONFIG,
  SKILL_DEFINITIONS,
  getCharacterTrait
} from '@gamehouse/shared';
import { GameModule } from '../../core/GameModule';
import { Server as SocketIOServer } from 'socket.io';

export class PanjatPinangGame implements GameModule {
  public readonly id: GameId = 'panjat-pinang';
  public readonly name: string = 'Panjat Pinang Battle';
  public readonly minPlayers: number = 2;
  public readonly maxPlayers: number = 8;
  public readonly availableModes: GameMode[] = ['classic-race', 'survival-climb', 'skill-battle'];

  private roomId: string = '';
  private io!: SocketIOServer;
  private settings!: RoomSettings;
  private players: Player[] = [];
  
  private state!: PanjatPinangGameState;
  private playerInputs: Map<string, ClimberInput> = new Map();
  private finished: boolean = false;
  private gameEndedAt: number = 0;
  private windDirectionTimer: number = 0;
  private currentWindDrift: number = 0;
  private arenaEventCooldown: number = 12;

  private getPlayerTrait(playerId: string) {
    const player = this.players.find(p => p.id === playerId);
    return getCharacterTrait(player?.avatar);
  }

  public initialize(
    roomId: string, 
    players: Player[], 
    settings: RoomSettings, 
    io: SocketIOServer
  ): void {
    this.roomId = roomId;
    this.players = [...players];
    this.settings = settings;
    this.io = io;
    this.finished = false;
    this.gameEndedAt = 0;

    const climbers: Record<string, ClimberPlayerState> = {};
    const totalPlayers = players.length;

    players.forEach((player, idx) => {
      // Distribute players around the pole (lanes 0 to 7)
      const lane = idx % 8;
      const trait = getCharacterTrait(player.avatar);
      const baseEnergy = this.settings.gameMode === 'skill-battle' ? 50 : 20;
      climbers[player.id] = {
        playerId: player.id,
        lane,
        height: 0,
        targetHeight: 0,
        stamina: 100,
        balance: 0,
        grip: 100,
        climbingSpeed: PHYSICS_CONFIG.baseClimbSpeed,
        energy: Math.min(100, baseEnergy + (trait.startingEnergy || 0)),
        isClimbing: false,
        isSlipping: false,
        isStunned: false,
        stunTimer: 0,
        activeEffects: [],
        skillCooldowns: {
          iron_grip: 0,
          super_climb: 0,
          recovery: 0,
          banana_trap: 0,
          wind_boost: 0,
          legendary_climber: 0,
        },
        fallCount: 0,
        skillsUsedCount: 0,
        trapShieldCount: 0,
        traitId: trait.id,
      };
    });

    const duration = settings.durationSeconds > 0 ? settings.durationSeconds : 180;
    this.arenaEventCooldown = 12;

    this.state = {
      gameId: 'panjat-pinang',
      gameMode: settings.gameMode,
      status: 'in-game',
      countdown: 0,
      timerSecondsRemaining: duration,
      totalDurationSeconds: duration,
      climbers,
      traps: [],
      winnerId: null,
      rankings: [],
      environmentSlipperiness: 1.0,
      activeEvent: {
        type: 'none',
        label: '',
        description: '',
        remainingSeconds: 0,
      },
      windDirection: 0,
    };
  }

  public start(): void {
    this.state.status = 'in-game';
    this.io.to(this.roomId).emit('game:started', this.state);
  }

  public handleInput(playerId: string, input: ClimberInput): void {
    if (this.finished || !this.state.climbers[playerId]) return;
    this.playerInputs.set(playerId, input);
  }

  public handleSkill(playerId: string, skill: SkillType): void {
    if (this.finished) return;
    const climber = this.state.climbers[playerId];
    if (!climber || climber.isStunned && skill !== 'recovery') return;

    const skillDef = SKILL_DEFINITIONS[skill];
    if (!skillDef) return;

    // Check cooldown
    if (climber.skillCooldowns[skill] > 0) return;

    // Check ultimate energy requirement
    if (skillDef.isUltimate) {
      if (climber.energy < (skillDef.energyCost || 100)) return;
      climber.energy = 0; // Consume energy
    }

    const player = this.players.find(p => p.id === playerId);
    const nickname = player ? player.nickname : 'Player';
    const trait = this.getPlayerTrait(playerId);
    const now = Date.now();

    // Helper to nudge nearby rivals' balance
    const nudgeNearbyRivals = (heightRange: number, wobbleAmount: number) => {
      Object.values(this.state.climbers).forEach(other => {
        if (other.playerId === playerId || other.isStunned) return;
        const otherHasShield = other.activeEffects.some(
          e => e.type === 'iron_grip' || e.type === 'legendary_climber'
        );
        if (otherHasShield) return;
        if (Math.abs(other.height - climber.height) <= heightRange) {
          const dir = other.lane % 2 === 0 ? 1 : -1;
          other.balance = Math.max(-100, Math.min(100, other.balance + dir * wobbleAmount));
          other.lastActionBadge = { text: 'GOYANG! 😵', color: '#FBBF24', at: now };
        }
      });
    };

    // Apply skill effects
    switch (skill) {
      case 'iron_grip': {
        const dur = skillDef.durationSeconds + (trait.id === 'ujang' ? 1.5 : 0);
        climber.activeEffects.push({ type: 'iron_grip', durationRemaining: dur });
        climber.grip = 160;
        climber.balance = 0;
        climber.trapShieldCount = 1;
        climber.lastActionBadge = { text: 'ANTI-LICIN! 🛡️', color: '#06B6D4', at: now };
        break;
      }

      case 'super_climb':
        climber.activeEffects.push({ type: 'super_climb', durationRemaining: skillDef.durationSeconds });
        nudgeNearbyRivals(5.0, 22);
        climber.lastActionBadge = { text: 'GASPOL! 🔥', color: '#F97316', at: now };
        break;

      case 'recovery': {
        const bonusStamina = trait.id === 'budi' ? 55 : 40;
        climber.stamina = Math.min(100, climber.stamina + bonusStamina);
        climber.isStunned = false;
        climber.isSlipping = false;
        climber.stunTimer = 0;
        climber.balance *= 0.35;
        climber.activeEffects.push({ type: 'recovery', durationRemaining: skillDef.durationSeconds });
        climber.lastActionBadge = { text: 'SEGER! ☕', color: '#10B981', at: now };
        this.io.to(this.roomId).emit('player:recovered', { playerId, nickname });
        break;
      }

      case 'banana_trap': {
        const trapDur = skillDef.durationSeconds * (trait.id === 'jaya' ? 1.5 : 1.0);
        this.state.traps.push({
          id: `trap_${now}_${Math.random().toString(36).substring(2, 6)}`,
          placedByPlayerId: playerId,
          heightPercentage: climber.height,
          lane: climber.lane,
          createdAt: now,
          durationSeconds: trapDur,
        });
        climber.lastActionBadge = { text: 'JEBAKAN! 🍌', color: '#FACC15', at: now };
        break;
      }

      case 'wind_boost': {
        const jumpHeight = trait.id === 'bayu' ? 17 : 14;
        climber.height = Math.min(100, climber.height + jumpHeight);
        climber.targetHeight = climber.height;
        climber.activeEffects.push({ type: 'wind_boost', durationRemaining: skillDef.durationSeconds });
        nudgeNearbyRivals(7.0, 28);
        climber.lastActionBadge = { text: 'WUSH!! 🌪️', color: '#38BDF8', at: now };
        break;
      }

      case 'legendary_climber': {
        const ultDur = skillDef.durationSeconds + (trait.id === 'jago' ? 1.5 : 0);
        climber.activeEffects.push({ type: 'legendary_climber', durationRemaining: ultDur });
        climber.stamina = 100;
        climber.balance = 0;
        climber.isStunned = false;
        climber.isSlipping = false;
        nudgeNearbyRivals(8.0, trait.id === 'jago' ? 38 : 26);
        climber.lastActionBadge = { text: 'RAJA 17-AN! 👑', color: '#F59E0B', at: now };
        break;
      }
    }

    // Set cooldown (skill battle mode has 30% cooldown reduction, Bayu trait has 15% cooldown reduction)
    const cdModifier = (this.state.gameMode === 'skill-battle' ? 0.7 : 1.0) * (trait.cooldownMult || 1.0);
    climber.skillCooldowns[skill] = skillDef.cooldownSeconds * cdModifier;
    climber.skillsUsedCount += 1;

    // Broadcast skill used event
    this.io.to(this.roomId).emit('player:skill-used', { playerId, skill, nickname });
  }

  public update(deltaTime: number): void {
    if (this.finished) return;

    // 1. Track elapsed time internally without time-out pressure (No Time Limit!)
    const maxHeight = Math.max(0, ...Object.values(this.state.climbers).map(c => c.height));
    const baseSlip = this.state.gameMode === 'survival-climb'
      ? 1.0 + (maxHeight / 100) * 1.3
      : 1.0;

    // Dynamic Arena Events ("Event Heboh 17-an")
    if (this.state.activeEvent && this.state.activeEvent.type !== 'none') {
      this.state.activeEvent.remainingSeconds -= deltaTime;
      if (this.state.activeEvent.remainingSeconds <= 0) {
        this.state.activeEvent = { type: 'none', label: '', description: '', remainingSeconds: 0 };
        this.arenaEventCooldown = 14 + Math.random() * 6;
      }
    } else {
      this.arenaEventCooldown -= deltaTime;
      if (this.arenaEventCooldown <= 0) {
        const events: { type: ArenaEventType; label: string; description: string; dur: number }[] = [
          { type: 'angin_kencang', label: '💨 ANGIN KENCANG!', description: 'Pegang erat tiang, angin bertiup kencang!', dur: 7 },
          { type: 'oli_tumpah', label: '🛢️ OLI TUMPAH!', description: 'Batang makin licin, hati-hati kepeleset!', dur: 6 },
          { type: 'sorak_warga', label: '📣 SORAK WARGA!', description: 'Warga bersorak! Regen Stamina & Energy +50%!', dur: 7 },
        ];
        const chosen = events[Math.floor(Math.random() * events.length)];
        this.state.activeEvent = {
          type: chosen.type,
          label: chosen.label,
          description: chosen.description,
          remainingSeconds: chosen.dur,
        };
      }
    }

    const eventSlipBonus = this.state.activeEvent?.type === 'oli_tumpah' ? 1.4 : 1.0;
    this.state.environmentSlipperiness = baseSlip * eventSlipBonus;

    // Update global wind drift fluctuation
    this.windDirectionTimer += deltaTime;
    if (this.windDirectionTimer > 2.8) {
      this.windDirectionTimer = 0;
      const windStrength = this.state.activeEvent?.type === 'angin_kencang' ? 52 : 35;
      this.currentWindDrift = (Math.random() - 0.5) * windStrength;
      this.state.windDirection = Math.max(-1, Math.min(1, this.currentWindDrift / 26));
    }

    // 2. Update Traps
    this.state.traps = this.state.traps.filter(trap => {
      trap.durationSeconds -= deltaTime;
      return trap.durationSeconds > 0;
    });

    // 3. Update Each Climber
    let firstWinnerId: string | null = null;

    const isCrowdCheer = this.state.activeEvent?.type === 'sorak_warga';

    Object.values(this.state.climbers).forEach(climber => {
      const trait = this.getPlayerTrait(climber.playerId);
      const input = this.playerInputs.get(climber.playerId) || {
        up: false,
        down: false,
        left: false,
        right: false,
        recovery: false,
        timestamp: Date.now(),
      };

      // Skill Recharge Rule:
      // - ONLY 'iron_grip' (Skill Lem) recharges on its own (3.5x at base, 2.0x in mode keep, 1.0x climbing).
      // - All other skills are 1x use and their cooldowns are PAUSED unless 'iron_grip' is currently active!
      const hasIronGripEarly = climber.activeEffects.some(e => e.type === 'iron_grip');
      const isAtBaseResting = climber.height <= 2 && !input.up && !climber.isStunned;
      const isModeKeep = climber.height > 2 && !input.up && !input.down && !climber.isStunned;
      const lemRate = isAtBaseResting ? 3.5 : isModeKeep ? 2.0 : 1.0;

      // Cooldown decrement
      (Object.keys(climber.skillCooldowns) as SkillType[]).forEach(sk => {
        if (climber.skillCooldowns[sk] > 0) {
          if (sk === 'iron_grip') {
            climber.skillCooldowns[sk] = Math.max(0, climber.skillCooldowns[sk] - deltaTime * lemRate);
          } else if (hasIronGripEarly) {
            // When Skill Lem is active, all other skills recharge along with it!
            climber.skillCooldowns[sk] = Math.max(0, climber.skillCooldowns[sk] - deltaTime * 3.5);
          }
        }
      });

      // Recharge Ultimate energy when resting at base or in Mode Keep
      const energyMultEarly = (trait.energyGainMult || 1.0) * (isCrowdCheer ? 1.5 : 1.0);
      if (isAtBaseResting) {
        climber.energy = Math.min(100, climber.energy + 4.5 * energyMultEarly * deltaTime);
      } else if (isModeKeep) {
        climber.energy = Math.min(100, climber.energy + 2.2 * energyMultEarly * deltaTime);
      }

      // Active effects duration decrement
      climber.activeEffects = climber.activeEffects.filter(effect => {
        effect.durationRemaining -= deltaTime;
        return effect.durationRemaining > 0;
      });

      const hasIronGrip = climber.activeEffects.some(e => e.type === 'iron_grip');
      const hasSuperClimb = climber.activeEffects.some(e => e.type === 'super_climb');
      const hasRecovery = climber.activeEffects.some(e => e.type === 'recovery');
      const hasWindBoost = climber.activeEffects.some(e => e.type === 'wind_boost');
      const hasLegendary = climber.activeEffects.some(e => e.type === 'legendary_climber');

      if (!hasIronGrip) {
        climber.trapShieldCount = 0;
      }

      // Check Stun state
      if (climber.isStunned) {
        // Space mashing accelerates recovery
        const recoveryMashing = input.recovery ? 2.5 : 1.0;
        climber.stunTimer -= deltaTime * recoveryMashing;

        if (climber.stunTimer <= 0) {
          climber.isStunned = false;
          climber.isSlipping = false;
          climber.stunTimer = 0;
          climber.balance = 0;
          const player = this.players.find(p => p.id === climber.playerId);
          this.io.to(this.roomId).emit('player:recovered', {
            playerId: climber.playerId,
            nickname: player ? player.nickname : 'Player',
          });
        }
        return; // Stunned climbers cannot climb or balance
      }

      // Balance Mechanics
      if (hasIronGrip || hasLegendary) {
        climber.balance = 0;
      } else {
        // Natural grease drift influenced by wind + height + survival mode + character wind resistance
        const heightMultiplier = 1.0 + (climber.height / 100) * 0.8;
        const windResist = (trait.windResistMult || 1.0) * (hasRecovery ? 0.5 : 1.0);
        const drift = (this.currentWindDrift + (Math.sin(Date.now() / 600 + climber.lane) * 15)) 
          * this.state.environmentSlipperiness * heightMultiplier * windResist * deltaTime;
        climber.balance += drift;

        // Player input adjustment
        if (input.left) {
          climber.balance -= PHYSICS_CONFIG.balanceRecoverySpeed * deltaTime;
        }
        if (input.right) {
          climber.balance += PHYSICS_CONFIG.balanceRecoverySpeed * deltaTime;
        }

        // Clamp balance
        climber.balance = Math.max(-100, Math.min(100, climber.balance));
      }

      // Slipping & Falling Logic
      const isBalanceTooFar = Math.abs(climber.balance) >= PHYSICS_CONFIG.slipThreshold;
      const isStaminaExhausted = climber.stamina <= 0 && input.up;

      if ((isBalanceTooFar || isStaminaExhausted) && !hasIronGrip && !hasLegendary) {
        this.triggerFall(
          climber,
          PHYSICS_CONFIG.slipDropDistance,
          isStaminaExhausted ? 'NGOS-NGOSAN! 💦' : 'OLENG! 😵'
        );
        return;
      }

      // Trap collision check (immune during Legendary Climber or Wind Boost rocket)
      if (!hasLegendary && !hasWindBoost) {
        this.state.traps = this.state.traps.filter(trap => {
          if (trap.placedByPlayerId !== climber.playerId) {
            const heightDiff = Math.abs(climber.height - trap.heightPercentage);
            if (heightDiff < 3.0) {
              if ((climber.trapShieldCount || 0) > 0) {
                climber.trapShieldCount = 0;
                climber.energy = Math.min(100, climber.energy + 15);
                climber.stamina = Math.min(100, climber.stamina + 10);
                climber.lastActionBadge = { text: 'SERAP PISANG! 🛡️', color: '#22D3EE', at: Date.now() };
                return false; // Consume trap safely
              }

              // Reward trapper with energy!
              const trapper = this.state.climbers[trap.placedByPlayerId];
              if (trapper) {
                const trapperTrait = this.getPlayerTrait(trap.placedByPlayerId);
                const bonusE = trapperTrait.id === 'jaya' ? 18 : 12;
                trapper.energy = Math.min(100, trapper.energy + bonusE);
                trapper.lastActionBadge = { text: 'KENA DEH! 😈', color: '#FACC15', at: Date.now() };
              }

              // Triggered trap!
              this.triggerFall(climber, 12.0, 'KEPELESET! 🍌');
              return false; // Consume trap
            }
          }
          return true;
        });
      }

      // Climbing Movement & Stamina
      const regenMult = (trait.staminaRegenMult || 1.0) * (hasRecovery ? 2.0 : 1.0) * (isCrowdCheer ? 1.5 : 1.0);
      const energyMult = (trait.energyGainMult || 1.0) * (isCrowdCheer ? 1.5 : 1.0);

      if (input.up && climber.height < 100) {
        climber.isClimbing = true;
        
        let speedMultiplier = trait.climbSpeedMult || 1.0;
        if (hasSuperClimb) speedMultiplier *= 2.2;
        if (hasLegendary) speedMultiplier *= 1.9;

        // Low stamina reduces speed
        const staminaFactor = Math.max(0.3, climber.stamina / 100);
        const actualSpeed = PHYSICS_CONFIG.baseClimbSpeed * speedMultiplier * staminaFactor;

        climber.height = Math.min(100, climber.height + actualSpeed * deltaTime);

        // Stamina consumption (Rara saves 20% stamina on Super Climb)
        const superCost = hasSuperClimb ? (trait.id === 'rara' ? 1.15 : 1.4) : 1.0;
        const staminaCost = PHYSICS_CONFIG.staminaDepletionClimb * superCost * deltaTime;
        climber.stamina = Math.max(0, climber.stamina - staminaCost);

        // Ultimate energy charging
        climber.energy = Math.min(100, climber.energy + PHYSICS_CONFIG.energyGainRate * energyMult * deltaTime);

        // Win check (reaching 100%)
        if (climber.height >= 100 && !climber.finishedAt) {
          climber.finishedAt = Date.now();
          climber.lastActionBadge = { text: 'JUARA!! 🏆', color: '#FDE047', at: Date.now() };
          if (!firstWinnerId) {
            firstWinnerId = climber.playerId;
          }
        }
      } else if (input.down && climber.height > 0) {
        climber.isClimbing = false;
        climber.height = Math.max(0, climber.height - PHYSICS_CONFIG.baseDescendSpeed * deltaTime);
        climber.stamina = Math.min(100, climber.stamina + PHYSICS_CONFIG.staminaRegenIdle * 0.5 * regenMult * deltaTime);
      } else {
        climber.isClimbing = false;
        // Idle stamina regen
        climber.stamina = Math.min(100, climber.stamina + PHYSICS_CONFIG.staminaRegenIdle * regenMult * deltaTime);
      }

      // Passive stamina regen bonus during Kopi Tubruk recovery
      if (hasRecovery && input.up) {
        climber.stamina = Math.min(100, climber.stamina + 4.5 * deltaTime);
      }
    });

    // Check Win / Finish conditions (Pure Race to 100%, no time limit!)
    if (firstWinnerId) {
      this.finish(firstWinnerId);
    }
  }

  private triggerFall(climber: ClimberPlayerState, dropDistance: number, badgeText: string = 'ADUH! 💥'): void {
    const previousHeight = climber.height;
    const trait = this.getPlayerTrait(climber.playerId);
    climber.height = Math.max(0, climber.height - dropDistance);
    climber.isSlipping = true;
    climber.isStunned = true;
    climber.stunTimer = PHYSICS_CONFIG.stunDuration * (trait.stunDurationMult || 1.0);
    climber.fallCount += 1;
    climber.balance = 0; // reset balance after falling
    climber.stamina = Math.max(25, climber.stamina); // Give minimal stamina back
    climber.lastActionBadge = { text: badgeText, color: '#FB7185', at: Date.now() };

    const player = this.players.find(p => p.id === climber.playerId);
    const nickname = player ? player.nickname : 'Player';

    this.io.to(this.roomId).emit('player:fallen', {
      playerId: climber.playerId,
      heightDropped: Math.round(previousHeight - climber.height),
      nickname,
    });
  }

  private finish(winnerId: string | null): void {
    if (this.finished) return;
    this.finished = true;
    this.gameEndedAt = Date.now();
    this.state.status = 'finished';
    this.state.winnerId = winnerId;

    const results = this.getResults();
    this.state.rankings = results.rankings;

    this.io.to(this.roomId).emit('game:finished', results);
  }

  public getResults(): GameResultData {
    const playerResults: PlayerGameResult[] = Object.values(this.state.climbers).map(climber => {
      const player = this.players.find(p => p.id === climber.playerId);
      const score = Math.round(climber.height * 100 - climber.fallCount * 150 + climber.skillsUsedCount * 50);

      return {
        playerId: climber.playerId,
        nickname: player ? player.nickname : 'Player',
        avatar: player ? player.avatar : 'climber-red',
        rank: 0,
        finalHeight: Math.round(climber.height * 10) / 10,
        completionTimeSeconds: climber.finishedAt ? Math.round((climber.finishedAt - (this.gameEndedAt - (this.state.totalDurationSeconds - this.state.timerSecondsRemaining) * 1000)) / 1000) : undefined,
        fallCount: climber.fallCount,
        skillsUsedCount: climber.skillsUsedCount,
        score: Math.max(0, score),
      };
    });

    // Sort: 100% completed players sorted by time, then sorted by height desc, then score desc
    playerResults.sort((a, b) => {
      if (a.finalHeight >= 100 && b.finalHeight >= 100) {
        return (a.completionTimeSeconds || 999) - (b.completionTimeSeconds || 999);
      }
      if (b.finalHeight !== a.finalHeight) {
        return b.finalHeight - a.finalHeight;
      }
      return b.score - a.score;
    });

    playerResults.forEach((res, idx) => {
      res.rank = idx + 1;
    });

    const winner = playerResults.length > 0 ? playerResults[0] : null;

    return {
      gameId: this.id,
      gameMode: this.state.gameMode,
      winner,
      rankings: playerResults,
      endedAt: this.gameEndedAt || Date.now(),
    };
  }

  public handlePlayerDisconnect(playerId: string): void {
    const climber = this.state.climbers[playerId];
    if (climber) {
      climber.isClimbing = false;
    }
  }

  public handlePlayerReconnect(player: Player): void {
    // Player state retained
  }

  public isFinished(): boolean {
    return this.finished;
  }

  public getState(): PanjatPinangGameState {
    return this.state;
  }

  public cleanup(): void {
    this.playerInputs.clear();
  }
}
