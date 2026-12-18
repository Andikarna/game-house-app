import { GameId, GameMode, RoomSettings, Player, GameResultData } from '@gamehouse/shared';
import { GameModule } from '../../core/GameModule';

type Coin = { id: string; ownerId: string | 'queen'; x: number; y: number; vx: number; vy: number; radius: number; pocketed: boolean };
type Seat = { id: string; nickname: string; avatar: Player['avatar']; isBot: boolean; color: string; team: number; score: number; remaining: number };
type ShotInput = { action: 'shoot'; shotId: string; x: number; angle: number; power: number };
const COLORS = ['#161719', '#f5f5f2', '#4b90cb', '#49a779', '#e7b64d', '#8c6bc4'];
const STEP = 1 / 120;
const R = 0.018;

export class CarromGame implements GameModule {
  readonly id: GameId = 'carrom';
  readonly name = 'Carrom Board';
  readonly minPlayers = 2;
  readonly maxPlayers = 6;
  readonly availableModes: GameMode[] = ['carrom-doubles', 'carrom-ffa-5', 'carrom-ffa-6'];
  private roomId = '';
  private settings!: RoomSettings;
  private seats: Seat[] = [];
  private coins: Coin[] = [];
  private turn = 0;
  private striker = { x: 0.5, y: 0.91, vx: 0, vy: 0, radius: 0.029, pocketed: false };
  private active = false;
  private shotId = '';
  private acceptedShotIds = new Set<string>();
  private pocketedThisShot: string[] = [];
  private queenPending: string | null = null;
  private queenPocketed = false;
  private queenCovered = false;
  private fouls = 0;
  private botTimer = 0;
  private message = 'Drag striker, pull back, then release to flick.';
  private fixedAccumulator = 0;
  private collisionSequence = 0;
  private collisionEvents: Array<{ seq: number; x: number; y: number; strength: number }> = [];
  private pocketSequence = 0;
  private pocketEvents: Array<{ seq: number; x: number; y: number }> = [];
  private finished = false;
  private startedAt = Date.now();

  initialize(roomId: string, players: Player[], settings: RoomSettings): void {
    this.roomId = roomId; this.settings = settings; this.finished = false;
    const ffa = settings.gameMode !== 'carrom-doubles';
    this.seats = players.slice(0, 6).map((p, i) => ({ id: p.id, nickname: p.nickname, avatar: p.avatar, isBot: Boolean(p.isBot), color: ffa ? COLORS[i] : (i % 2 === 0 ? COLORS[0] : COLORS[1]), team: ffa ? i : i % 2, score: 0, remaining: ffa ? 4 : i < 2 ? 9 : 0 }));
    this.turn = 0; this.startedAt = Date.now(); this.acceptedShotIds.clear(); this.queenPending = null; this.queenPocketed = false; this.queenCovered = false; this.fouls = 0; this.fixedAccumulator = 0; this.collisionSequence = 0; this.collisionEvents = []; this.pocketSequence = 0; this.pocketEvents = [];
    this.message = ffa ? 'FFA: mulai dengan minimal 2 pemain. Bersihkan bidak warnamu, lalu masukkan Queen untuk menang.' : 'Doubles: habiskan semua 9 bidak tim, lalu masukkan Queen untuk menang.';
    this.coins = [];
    const owners = ffa ? this.seats : this.seats.filter((_,i)=>i<2);
    let coinIndex = 0;
    owners.forEach((seat, ownerIndex) => {
      for (let i = 0; i < seat.remaining; i++) {
        const ringNumber = coinIndex < 6 ? 1 : coinIndex < 18 ? 2 : 3;
        const slots = ringNumber * 6;
        const ring = ringNumber * 0.043;
        const angle = (coinIndex % slots) * Math.PI * 2 / slots + (ownerIndex % 2) * Math.PI / 6;
        this.coins.push({ id: `${seat.id}-${i}`, ownerId: seat.id, x: 0.5 + Math.cos(angle) * ring, y: 0.5 + Math.sin(angle) * ring, vx: 0, vy: 0, radius: R, pocketed: false });
        coinIndex++;
      }
    });
    this.coins.push({ id: 'queen', ownerId: 'queen', x: 0.5, y: 0.5, vx: 0, vy: 0, radius: R, pocketed: false });
    this.placeStriker();
  }
  start(): void { this.startedAt = Date.now(); this.botTimer = this.seats[this.turn]?.isBot ? 1.1 : 0; }
  update(dt: number): void {
    if (this.finished) return;
    if (!this.active) {
      const current = this.seats[this.turn];
      if (current?.isBot) {
        this.botTimer -= Math.max(0, dt);
        if (this.botTimer <= 0) this.takeBotShot(current);
      }
      return;
    }
    this.fixedAccumulator += Math.min(Math.max(dt, 0), 0.1);
    let moved = false;
    while (this.fixedAccumulator >= STEP) { this.step(STEP); this.fixedAccumulator -= STEP; moved = true; }
    if (moved && this.active && this.allSettled()) {
      this.resolveShot();
      this.botTimer = this.seats[this.turn]?.isBot ? 0.9 : 0;
    }
  }
  handleInput(playerId: string, input: ShotInput): void {
    if (!input || input.action !== 'shoot' || this.finished || this.active || this.seats[this.turn]?.id !== playerId) return;
    if (typeof input.shotId !== 'string' || input.shotId.length > 120 || this.acceptedShotIds.has(input.shotId) || !Number.isFinite(input.x) || !Number.isFinite(input.angle) || !Number.isFinite(input.power)) return;
    if (input.power < 3 || input.power > 100 || input.x < 0.36 || input.x > 0.64) return;
    this.shotId = input.shotId; this.acceptedShotIds.add(input.shotId);
    this.pocketedThisShot = [];
    const side = this.turn % 4;
    const startY = side === 0 ? 0.845 : side === 2 ? 0.155 : input.x;
    const startX = side === 0 || side === 2 ? input.x : side === 1 ? 0.845 : 0.155;
    if (this.coins.some(c => !c.pocketed && Math.hypot(c.x-startX,c.y-startY) < c.radius+this.striker.radius)) return;
    this.striker.x = startX; this.striker.y = startY; this.striker.pocketed = false;
    this.striker.vx = Math.cos(input.angle) * (0.55 + input.power * 0.012);
    this.striker.vy = Math.sin(input.angle) * (0.55 + input.power * 0.012);
    this.active = true; this.message = `${this.seats[this.turn].nickname} flicked the striker.`;
  }
  handleSkill(): void {}
  handlePlayerDisconnect(): void {}
  handlePlayerReconnect(): void {}
  isFinished(): boolean { return this.finished; }
  shouldBroadcastTick(): boolean { return true; }
  restoreState(state: any): void {
    if (!state || state.gameId !== 'carrom') return;
    this.roomId = state.roomId || this.roomId;
    this.seats = Array.isArray(state.players) ? state.players.map((p:any)=>({...p})) : this.seats;
    this.coins = Array.isArray(state.coins) ? state.coins.map((c:any)=>({...c})) : this.coins;
    this.turn = Math.max(0, Math.min(this.seats.length-1, Number(state.currentTurnIndex)||0));
    this.striker = state.striker ? {...state.striker} : this.striker;
    this.active = Boolean(state.moving);
    this.queenPocketed = Boolean(state.queen?.pocketed);
    this.queenCovered = Boolean(state.queen?.covered);
    this.queenPending = state.queen?.pendingCoverBy || null;
    this.collisionSequence = Number(state.collisionSequence) || 0;
    this.collisionEvents = Array.isArray(state.collisionEvents) ? state.collisionEvents.slice(-16) : [];
    this.pocketSequence = Number(state.pocketSequence) || 0;
    this.pocketEvents = Array.isArray(state.pocketEvents) ? state.pocketEvents.slice(-16) : [];
    this.fouls = Number(state.fouls)||0;
    this.message = state.message || this.message;
    this.shotId = state.lastShotId || '';
    this.acceptedShotIds.clear(); if(this.shotId) this.acceptedShotIds.add(this.shotId);
    this.finished = state.status === 'finished';
    this.fixedAccumulator = 0;
    this.botTimer = this.seats[this.turn]?.isBot ? 0.9 : 0;
  }
  getState(): any {
    const players = this.seats.map(seat => {
      if (this.settings.gameMode !== 'carrom-doubles') return { ...seat };
      const teamSeats = this.seats.filter(other => other.team === seat.team);
      const owners = new Set(teamSeats.map(other => other.id));
      return { ...seat, remaining: this.coins.filter(c => !c.pocketed && owners.has(c.ownerId)).length, score: teamSeats.reduce((sum, other) => sum + other.score, 0) };
    });
    return { gameId: this.id, roomId: this.roomId, mode: this.settings.gameMode, status: this.finished ? 'finished' : 'playing', board: { width: 1, height: 1 }, players, currentTurnPlayerId: this.seats[this.turn]?.id || null, currentTurnIndex: this.turn, striker: { ...this.striker }, coins: this.coins.map(c => ({ ...c })), moving: this.active, queen: { pocketed: this.queenPocketed, covered: this.queenCovered, pendingCoverBy: this.queenPending }, collisionSequence: this.collisionSequence, collisionEvents: this.collisionEvents, pocketSequence: this.pocketSequence, pocketEvents: this.pocketEvents, fouls: this.fouls, message: this.message, lastShotId:this.shotId, turnStartedAt: this.startedAt, stateVersion: Date.now() };
  }
  getResults(): GameResultData {
    const rankings = this.seats.map(s => ({ playerId:s.id, nickname:s.nickname, avatar:s.avatar, score:this.settings.gameMode==='carrom-doubles'?this.seats.filter(member=>member.team===s.team).reduce((sum,member)=>sum+member.score,0):s.score, rank:0, finalHeight:0, fallCount:this.fouls, skillsUsedCount:0, teamId:this.settings.gameMode==='carrom-doubles'?(s.team===0?'A' as const:'B' as const):undefined })).sort((a,b)=>b.score-a.score).map((p,i)=>({...p,rank:i+1}));
    return { gameId:this.id, gameMode:this.settings.gameMode, winner:rankings[0]||null, winnerTeam:this.settings.gameMode==='carrom-doubles'&&rankings[0]?rankings[0].teamId||null:undefined, rankings, endedAt:Date.now() };
  }
  cleanup(): void { this.coins = []; this.seats = []; }
  private placeStriker(): void {
    const side = this.turn % 4;
    this.striker = { ...this.striker, x: side === 1 ? 0.845 : side === 3 ? 0.155 : 0.5, y: side === 0 ? 0.845 : side === 2 ? 0.155 : 0.5, vx: 0, vy: 0, pocketed: false };
  }
  private takeBotShot(bot: Seat): void {
    const side=this.turn%4;
    const pockets=[[0.07,0.07],[0.93,0.07],[0.07,0.93],[0.93,0.93]];
    const teamIds=new Set(this.seats.filter(s=>this.settings.gameMode==='carrom-doubles'?s.team===bot.team:s.id===bot.id).map(s=>s.id));
    const targets=this.coins.filter(c=>!c.pocketed&&c.ownerId!=='queen'&&teamIds.has(c.ownerId));
    let best:{score:number;x:number;angle:number;power:number}|null=null;
    const options=[0.38,0.44,0.5,0.56,0.62];
    for(const coin of targets) for(const [px,py] of pockets){
      const pdx=px-coin.x,pdy=py-coin.y,plen=Math.hypot(pdx,pdy)||1,ux=pdx/plen,uy=pdy/plen;
      const tx=coin.x-ux*(coin.radius+this.striker.radius+0.004),ty=coin.y-uy*(coin.radius+this.striker.radius+0.004);
      if(tx<0.1||tx>0.9||ty<0.1||ty>0.9)continue;
      for(const along of options){
        const x=side===0||side===2?along:side===1?0.845:0.155;
        const y=side===0?0.845:side===2?0.155:along;
        if(this.coins.some(c=>!c.pocketed&&Math.hypot(c.x-x,c.y-y)<c.radius+this.striker.radius))continue;
        const dx=tx-x,dy=ty-y,len=Math.hypot(dx,dy)||1,ax=dx/len,ay=dy/len;
        if(ax*ux+ay*uy<0.18)continue;
        let obstruction=0;
        for(const other of this.coins){if(other.pocketed||other.id===coin.id||other.id==='queen')continue;const t=Math.max(0,Math.min(1,((other.x-x)*dx+(other.y-y)*dy)/(len*len)));const distance=Math.hypot(other.x-(x+t*dx),other.y-(y+t*dy));if(t<0.96&&distance<other.radius+this.striker.radius)obstruction+=0.7;}
        const score=len+plen*0.45+obstruction;
        if(!best||score<best.score)best={score,x:along,angle:Math.atan2(dy,dx),power:Math.min(92,Math.max(38,48+len*38))};
      }
    }
    if(!best){
      const target=targets[0];
      const x=0.5,y=side===0?0.845:side===2?0.155:0.5;
      best={score:0,x:0.5,angle:target?Math.atan2(target.y-y,target.x-x):(side===0?-Math.PI/2:side===2?Math.PI/2:Math.PI),power:58};
    }
    this.handleInput(bot.id,{action:'shoot',shotId:`bot-${bot.id}-${Date.now()}`,x:best.x,angle:best.angle,power:best.power});
  }
  private allSettled(): boolean { return Math.abs(this.striker.vx) + Math.abs(this.striker.vy) < 0.004 && this.coins.every(c => Math.abs(c.vx) + Math.abs(c.vy) < 0.004); }
  private step(dt: number): void {
    const discs: Array<{x:number;y:number;vx:number;vy:number;radius:number;pocketed:boolean;ownerId?:string;id?:string}> = [this.striker, ...this.coins];
    for (const d of discs) {
      if (d.pocketed) continue;
      d.x += d.vx * dt; d.y += d.vy * dt;
      d.vx *= Math.pow(0.985, dt * 60); d.vy *= Math.pow(0.985, dt * 60);
      if (Math.hypot(d.vx,d.vy) < 0.003) { d.vx = 0; d.vy = 0; }
      // Keep the physics pockets aligned with the visible pocket centers on the board.
      // Capture coins on entry regardless of speed so fast shots do not bounce off the rail.
      const pocket = [[0.09,0.09],[0.91,0.09],[0.09,0.91],[0.91,0.91]]
        .some(([x,y]) => Math.hypot(d.x-x,d.y-y) < 0.07);
      if (pocket) {
        d.pocketed = true; d.vx = 0; d.vy = 0;
        if (d.id) this.pocketedThisShot.push(d.id);
        this.pocketSequence++;
        this.pocketEvents.push({ seq: this.pocketSequence, x: d.x, y: d.y });
        if (this.pocketEvents.length > 16) this.pocketEvents.shift();
        continue;
      }
      if (d.x < 0.09 + d.radius) { d.x = 0.09 + d.radius; d.vx = Math.abs(d.vx) * 0.82; }
      if (d.x > 0.91 - d.radius) { d.x = 0.91 - d.radius; d.vx = -Math.abs(d.vx) * 0.82; }
      if (d.y < 0.09 + d.radius) { d.y = 0.09 + d.radius; d.vy = Math.abs(d.vy) * 0.82; }
      if (d.y > 0.91 - d.radius) { d.y = 0.91 - d.radius; d.vy = -Math.abs(d.vy) * 0.82; }
    }
    for (let i=0;i<discs.length;i++) for(let j=i+1;j<discs.length;j++) {
      const a=discs[i],b=discs[j]; if(a.pocketed||b.pocketed) continue;
      let dx=b.x-a.x,dy=b.y-a.y,dist=Math.hypot(dx,dy),min=a.radius+b.radius;
      if(dist>=min) continue; if(dist<1e-8){dx=1;dy=0;dist=1;}
      const nx=dx/dist,ny=dy/dist,overlap=min-dist;
      a.x-=nx*overlap/2; a.y-=ny*overlap/2; b.x+=nx*overlap/2; b.y+=ny*overlap/2;
      const rel=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
      if(rel<0){
        const impact = Math.abs(rel);
        const impulse=-(1+0.88)*rel/2;
        a.vx-=impulse*nx; a.vy-=impulse*ny; b.vx+=impulse*nx; b.vy+=impulse*ny;
        if (impact > 0.035) {
          this.collisionSequence++;
          this.collisionEvents.push({ seq: this.collisionSequence, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: Math.min(1, impact / 1.5) });
          if (this.collisionEvents.length > 16) this.collisionEvents.shift();
        }
      }
    }
  }
  private resolveShot(): void {
    const shooter = this.seats[this.turn];
    const strikerFoul = this.striker.pocketed;
    const isDoubles = this.settings.gameMode === 'carrom-doubles';
    const maxScore = isDoubles ? 9 : 4;
    const shooterSeats = this.seats.filter(seat => isDoubles ? seat.team === shooter.team : seat.id === shooter.id);
    const shooterIds = new Set(shooterSeats.map(seat => seat.id));
    const ownPockets = this.coins.filter(c => this.pocketedThisShot.includes(c.id) && c.ownerId !== 'queen' && shooterIds.has(c.ownerId));
    const queen = this.coins.find(c=>c.id==='queen')!;
    const opponentPockets = this.coins.filter(c => this.pocketedThisShot.includes(c.id) && c.ownerId !== 'queen' && !shooterIds.has(c.ownerId));

    if (strikerFoul) {
      this.fouls++;
      const foulCoins = [...ownPockets, ...opponentPockets];
      for (let index = 0; index < foulCoins.length; index++) {
        const coin = foulCoins[index];
        coin.pocketed = false;
        coin.x = 0.5 + (index % 2 ? 0.045 : -0.045);
        coin.y = 0.64 + Math.floor(index / 2) * 0.04;
        coin.vx = 0;
        coin.vy = 0;
      }
      if (this.pocketedThisShot.includes('queen')) {
        queen.pocketed = false; queen.x = 0.5; queen.y = 0.5; queen.vx = 0; queen.vy = 0;
      }
      this.queenPending = null;
      this.queenPocketed = false;
      this.queenCovered = false;
    } else {
      for (const coin of [...ownPockets, ...opponentPockets]) {
        const owner = this.seats.find(seat => seat.id === coin.ownerId);
        if (owner) owner.remaining = Math.max(0, owner.remaining - 1);
      }
    }

    const remainingOwn = this.coins.filter(coin => !coin.pocketed && shooterIds.has(coin.ownerId)).length;
    const queenCapturedNow = !strikerFoul && this.pocketedThisShot.includes('queen');
    const won = queenCapturedNow && remainingOwn === 0;
    if (queenCapturedNow && !won) {
      // The queen only counts after the shooter/team has cleared all its own pieces.
      queen.pocketed = false; queen.x = 0.5; queen.y = 0.5; queen.vx = 0; queen.vy = 0;
    }

    const scoreLimit = Math.max(0, maxScore - shooterSeats.reduce((sum, seat) => sum + seat.score, 0));
    const scoreGain = ownPockets.length + opponentPockets.length + (won ? 3 : 0);
    shooter.score += Math.min(scoreGain, scoreLimit);
    this.queenPending = null;
    this.queenPocketed = won;
    this.queenCovered = won;
    const scored = !strikerFoul && ownPockets.length + opponentPockets.length > 0;
    if (!scored || strikerFoul) this.turn=(this.turn+1)%this.seats.length;
    this.placeStriker(); this.active=false;
    this.finished = won;
    const scoreMessage = opponentPockets.length ? ` +${opponentPockets.length} poin dari bidak lawan.` : '';
    this.message = this.finished
      ? (isDoubles ? `Tim ${shooter.team === 0 ? 'A' : 'B'} menang!` : `${shooter.nickname} menang!`)
      : strikerFoul ? 'Foul: striker masuk lubang. Giliran berpindah.'
      : scored ? `Bidak masuk.${scoreMessage} Giliran tetap.`
      : 'Tidak ada bidak masuk. Giliran berpindah.';
  }
}
