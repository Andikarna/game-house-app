import { GameId, GameMode, RoomSettings, Player, GameResultData } from '@gamehouse/shared';
import { GameModule } from '../../core/GameModule';

export class CarromGame implements GameModule {
  readonly id: GameId = 'carrom'; readonly name = 'Carrom Board'; readonly minPlayers = 4; readonly maxPlayers = 6;
  readonly availableModes: GameMode[] = ['carrom-doubles', 'carrom-ffa-5', 'carrom-ffa-6'];
  private state: any = {};
  initialize(roomId: string, players: Player[], settings: RoomSettings): void {
    const ffa = settings.gameMode !== 'carrom-doubles';
    const palette = ['#17191f','#d9c8a5','#dd5148','#4d91ce','#50a47b','#e3b653'];
    const seats = players.map((p,i)=>({id:p.id,nickname:p.nickname,color:palette[i],team:ffa?i:i%2,score:0,remaining:ffa?4:9}));
    this.state={gameId:'carrom',roomId,mode:settings.gameMode,status:'playing',players:seats,currentTurnPlayerId:seats[0]?.id,currentTurnIndex:0,striker:{x:.5,y:.91,vx:0,vy:0,radius:.029,pocketed:false},coins:[],moving:false,queen:{pocketed:false,covered:false},message:'Connect to the GameHouse server to play.',stateVersion:1};
  }
  start():void{} update():void{} handleInput():void{} handleSkill():void{} handlePlayerDisconnect():void{} handlePlayerReconnect():void{}
  isFinished():boolean{return false;} getState():any{return this.state;} getResults():GameResultData{return {gameId:'carrom',gameMode:this.state.mode||'carrom-doubles',winner:null,rankings:[],endedAt:Date.now()};} cleanup():void{}
}
